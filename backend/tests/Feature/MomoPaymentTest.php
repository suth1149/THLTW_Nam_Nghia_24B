<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class MomoPaymentTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET_KEY = 'test-secret-key';

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.momo.partner_code' => 'TESTPARTNER',
            'services.momo.access_key' => 'test-access-key',
            'services.momo.secret_key' => self::SECRET_KEY,
            'services.momo.endpoint' => 'https://test-payment.momo.vn/v2/gateway/api/create',
            'services.momo.redirect_url' => 'http://localhost:3000/payment/result',
            'services.momo.ipn_url' => 'http://localhost:8000/api/payments/momo/ipn',
            'services.momo.request_type' => 'captureWallet',
        ]);
    }

    public function test_order_creation_uses_variant_price_and_ignores_client_amounts(): void
    {
        $user = User::factory()->create();
        $variant = $this->createVariant('1250.25');

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/orders', [
                'payment_method' => 'momo',
                'amount' => 1,
                'items' => [[
                    'product_variant_id' => $variant->id,
                    'quantity' => 2,
                    'price' => 1,
                ]],
                'shipping_address' => [
                    'receiver_name' => 'Test Buyer',
                    'receiver_phone' => '0123456789',
                    'address' => '1 Test Street',
                ],
            ])
            ->assertCreated()
            ->assertJsonPath('data.payment_method', 'momo')
            ->assertJsonPath('data.final_amount', 2500.5);

        $this->assertDatabaseHas('order_details', [
            'product_variant_id' => $variant->id,
            'price' => '1250.25',
            'quantity' => 2,
            'total_price' => '2500.50',
        ]);
    }

    public function test_momo_order_records_a_separate_stock_hold_deadline(): void
    {
        $this->travelTo(now()->startOfSecond());
        $user = User::factory()->create();
        $variant = $this->createVariant('170000.00');

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/orders', [
                'payment_method' => 'momo',
                'items' => [[
                    'product_variant_id' => $variant->id,
                    'quantity' => 1,
                ]],
                'shipping_address' => [
                    'receiver_name' => 'Test Buyer',
                    'receiver_phone' => '0123456789',
                    'address' => '1 Test Street',
                ],
            ])
            ->assertCreated();

        $this->assertDatabaseHas('orders', [
            'user_id' => $user->id,
            'payment_method' => Order::PAYMENT_MOMO,
            'stock_reserved_until' => now()->addMinutes(30)->toDateTimeString(),
        ]);
    }

    public function test_momo_initialization_uses_saved_order_amount_and_reuses_active_payment(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);

        Http::fake(function ($request) use ($order) {
            $this->assertSame(170000, $request['amount']);
            $this->assertSame('TESTPARTNER', $request['partnerCode']);
            $this->assertSame('170000', (string) $request['amount']);

            return Http::response($this->signedPayload([
                'partnerCode' => 'TESTPARTNER',
                'requestId' => $request['requestId'],
                'orderId' => $request['orderId'],
                'amount' => $request['amount'],
                'responseTime' => 1798200000000,
                'message' => 'Successful.',
                'resultCode' => 0,
                'payUrl' => 'https://test-payment.momo.vn/v2/gateway/pay?token=test',
                'orderInfo' => 'Payment for '.$order->order_code,
                'orderType' => 'momo_wallet',
                'payType' => 'qr',
                'extraData' => '',
                'transId' => 0,
            ]), 200);
        });

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/payments/momo', ['order_id' => $order->id, 'amount' => 1])
            ->assertOk()
            ->assertJsonPath('data.amount', 170000)
            ->assertJsonPath('data.payment_status', 'PENDING')
            ->assertJsonPath('data.pay_url', 'https://test-payment.momo.vn/v2/gateway/pay?token=test');

        $initializedPayment = Payment::where('order_id', $order->id)->firstOrFail();
        $this->assertNotNull($initializedPayment->gateway_request_sent_at);
        $this->assertNotNull($initializedPayment->gateway_accepted_at);
        $this->assertEquals(
            $initializedPayment->created_at->copy()->addMinutes(15),
            $initializedPayment->expires_at
        );

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/payments/momo', ['order_id' => $order->id])
            ->assertOk();

        Http::assertSentCount(1);
        $this->assertDatabaseCount('payments', 1);
    }

    public function test_ipn_verifies_signature_and_marks_payment_once(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $payment = $this->createPayment($order);
        $ipn = $this->signedPayload([
            'amount' => 170000,
            'extraData' => '',
            'message' => 'Successful.',
            'orderId' => $payment->gateway_order_id,
            'orderInfo' => 'Payment for '.$order->order_code,
            'orderType' => 'momo_wallet',
            'partnerCode' => 'TESTPARTNER',
            'payType' => 'qr',
            'requestId' => $payment->request_id,
            'responseTime' => 1798200000000,
            'resultCode' => 0,
            'transId' => 987654321,
        ]);

        $this->postJson('/api/payments/momo/ipn', $ipn)
            ->assertOk()
            ->assertJsonPath('resultCode', 0);

        $this->assertDatabaseHas('payments', [
            'id' => $payment->id,
            'status' => Payment::STATUS_SUCCESS,
            'transaction_id' => '987654321',
        ]);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'payment_status' => Order::PAYMENT_PAID,
        ]);

        $this->actingAs($user, 'sanctum')
            ->getJson("/api/payments/{$payment->id}/status")
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'SUCCESS')
            ->assertJsonPath('data.order_status', 'PENDING')
            ->assertJsonPath('data.order_payment_status', 'PAID');

        $this->actingAs($user, 'sanctum')
            ->getJson("/api/orders/{$order->id}/payments")
            ->assertOk()
            ->assertJsonPath('data.0.payment_id', $payment->id);

        $ipn['resultCode'] = 9;
        $ipn = $this->signedPayload($ipn);
        $this->postJson('/api/payments/momo/ipn', $ipn)->assertOk();

        $this->assertDatabaseHas('payments', [
            'id' => $payment->id,
            'status' => Payment::STATUS_SUCCESS,
            'result_code' => 0,
        ]);
    }

    public function test_ipn_rejects_invalid_signature_and_amount_mismatch(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $payment = $this->createPayment($order);
        $payload = [
            'amount' => 170001,
            'extraData' => '',
            'message' => 'Successful.',
            'orderId' => $payment->gateway_order_id,
            'orderInfo' => 'Payment for '.$order->order_code,
            'orderType' => 'momo_wallet',
            'partnerCode' => 'TESTPARTNER',
            'payType' => 'qr',
            'requestId' => $payment->request_id,
            'responseTime' => 1798200000000,
            'resultCode' => 0,
            'transId' => 987654321,
        ];

        $this->postJson('/api/payments/momo/ipn', $payload + ['signature' => 'invalid'])
            ->assertStatus(400);

        $this->postJson('/api/payments/momo/ipn', [])
            ->assertStatus(400);

        $this->postJson('/api/payments/momo/ipn', $this->signedPayload($payload))
            ->assertStatus(400);

        $this->assertDatabaseHas('payments', [
            'id' => $payment->id,
            'status' => Payment::STATUS_PENDING,
        ]);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'payment_status' => Order::PAYMENT_UNPAID,
        ]);
    }

    public function test_gateway_timeout_remains_processing_instead_of_failed(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        Http::fake(function () {
            throw new ConnectionException('Gateway timeout.');
        });

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/payments/momo', ['order_id' => $order->id])
            ->assertStatus(202)
            ->assertJsonPath('data.payment_status', 'PROCESSING');

        $this->assertDatabaseHas('payments', [
            'order_id' => $order->id,
            'status' => Payment::STATUS_PROCESSING,
            'pay_url' => null,
        ]);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'payment_status' => Order::PAYMENT_UNPAID,
        ]);
    }

    public function test_momo_rejects_fractional_vnd_amount_before_gateway_request(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $order->update(['final_amount' => '170000.50']);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/payments/momo', ['order_id' => $order->id])
            ->assertUnprocessable();

        Http::assertNothingSent();
        $this->assertDatabaseCount('payments', 0);
    }

    public function test_user_cannot_cancel_an_order_with_an_active_momo_payment(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $this->createPayment($order);

        $this->actingAs($user, 'sanctum')
            ->postJson("/api/orders/{$order->id}/cancel")
            ->assertUnprocessable();

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => Order::STATUS_PENDING,
        ]);
    }

    public function test_uncertain_failed_ipn_attempt_cannot_be_cancelled_or_release_stock(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $payment = $this->createPayment($order);
        $variant = $this->createVariant('170000.00');
        $this->attachReservedStock($order, $variant);
        $payment->update([
            'status' => Payment::STATUS_FAILED,
            'result_code' => 1006,
            'initiation_rejected_at' => null,
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson("/api/orders/{$order->id}/cancel")
            ->assertUnprocessable();

        $this->assertSame(9, $variant->fresh()->stock);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => Order::STATUS_PENDING,
        ]);
    }

    public function test_valid_failed_ipn_does_not_mark_order_paid(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $payment = $this->createPayment($order);
        $ipn = $this->signedPayload([
            'amount' => 170000,
            'extraData' => '',
            'message' => 'Transaction failed.',
            'orderId' => $payment->gateway_order_id,
            'orderInfo' => 'Payment for '.$order->order_code,
            'orderType' => 'momo_wallet',
            'partnerCode' => 'TESTPARTNER',
            'payType' => 'qr',
            'requestId' => $payment->request_id,
            'responseTime' => 1798200000000,
            'resultCode' => 1006,
            'transId' => 987654321,
        ]);

        $this->postJson('/api/payments/momo/ipn', $ipn)
            ->assertOk()
            ->assertJsonPath('resultCode', 0);

        $this->assertDatabaseHas('payments', [
            'id' => $payment->id,
            'status' => Payment::STATUS_FAILED,
            'result_code' => 1006,
        ]);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'payment_status' => Order::PAYMENT_UNPAID,
        ]);
    }

    public function test_reconciliation_confirms_payment_from_signed_momo_query_response(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $payment = $this->createPayment($order);
        $variant = $this->createVariant('170000.00');
        $this->attachReservedStock($order, $variant);
        $payment->update([
            'status' => Payment::STATUS_PROCESSING,
            'expires_at' => now()->subMinute(),
            'next_reconciliation_at' => now()->subSecond(),
        ]);

        Http::fake(function ($request) use ($payment) {
            $this->assertStringEndsWith('/v2/gateway/api/query', $request->url());
            $this->assertSame($payment->gateway_order_id, $request['orderId']);
            $rawSignature = 'accessKey=test-access-key'
                .'&orderId='.$payment->gateway_order_id
                .'&partnerCode=TESTPARTNER'
                .'&requestId='.$request['requestId'];
            $this->assertSame(
                hash_hmac('sha256', $rawSignature, self::SECRET_KEY),
                $request['signature']
            );

            return Http::response($this->signedQueryPayload([
                'partnerCode' => 'TESTPARTNER',
                'requestId' => $request['requestId'],
                'orderId' => $payment->gateway_order_id,
                'resultCode' => 0,
                'transId' => 987654321,
                'amount' => 170000,
                'message' => 'Successful.',
                'responseTime' => 1798200000000,
                'payType' => 'qr',
                'extraData' => '',
            ]), 200);
        });

        $this->artisan('momo:reconcile-payments')->assertExitCode(0);

        $this->assertDatabaseHas('payments', [
            'id' => $payment->id,
            'status' => Payment::STATUS_SUCCESS,
            'transaction_id' => '987654321',
            'last_reconciliation_code' => 0,
        ]);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'payment_status' => Order::PAYMENT_PAID,
        ]);
        $this->assertSame(9, $variant->fresh()->stock);
    }

    public function test_unresolved_query_result_keeps_payment_and_stock_reserved_and_blocks_retry(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $payment = $this->createPayment($order);
        $variant = $this->createVariant('170000.00');
        $this->attachReservedStock($order, $variant);
        $payment->update([
            'status' => Payment::STATUS_PROCESSING,
            'expires_at' => now()->subMinute(),
            'next_reconciliation_at' => now()->subSecond(),
        ]);

        Http::fake(function ($request) use ($payment) {
            return Http::response($this->signedQueryPayload([
                'partnerCode' => 'TESTPARTNER',
                'requestId' => $request['requestId'],
                'orderId' => $payment->gateway_order_id,
                'resultCode' => 1000,
                'transId' => 0,
                'amount' => 170000,
                'message' => 'Transaction is being processed.',
                'responseTime' => 1798200000000,
                'payType' => '',
                'extraData' => '',
            ]), 200);
        });

        $this->artisan('momo:reconcile-payments')->assertExitCode(0);

        $payment->refresh();
        $this->assertSame(Payment::STATUS_PROCESSING, $payment->status);
        $this->assertSame(1000, $payment->last_reconciliation_code);
        $this->assertSame(1, $payment->reconciliation_attempts);
        $this->assertTrue($payment->next_reconciliation_at->isFuture());
        $this->assertSame(9, $variant->fresh()->stock);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/payments/momo', ['order_id' => $order->id])
            ->assertStatus(202)
            ->assertJsonPath('data.payment_status', 'PROCESSING');

        $order->update(['stock_reserved_until' => now()->subSecond()]);
        $this->artisan('momo:reconcile-payments')->assertExitCode(0);

        $this->assertDatabaseCount('payments', 1);
        $this->assertSame(9, $variant->fresh()->stock);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => Order::STATUS_PENDING,
        ]);
        Http::assertSentCount(1);
    }

    public function test_expired_momo_order_without_a_gateway_request_releases_stock_once(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $variant = $this->createVariant('170000.00');
        $this->attachReservedStock($order, $variant);
        $order->update(['stock_reserved_until' => now()->subSecond()]);

        $this->artisan('momo:reconcile-payments')->assertExitCode(0);
        $this->artisan('momo:reconcile-payments')->assertExitCode(0);

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => Order::STATUS_CANCELLED,
        ]);
        $this->assertSame(10, $variant->fresh()->stock);
    }

    public function test_users_cannot_initialize_or_read_another_users_payment(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $order = $this->createOrder($owner);
        $payment = $this->createPayment($order);

        $this->actingAs($otherUser, 'sanctum')
            ->postJson('/api/payments/momo', ['order_id' => $order->id])
            ->assertForbidden();

        $this->actingAs($otherUser, 'sanctum')
            ->getJson("/api/payments/{$payment->id}/status")
            ->assertForbidden();

        $this->actingAs($otherUser, 'sanctum')
            ->getJson("/api/orders/{$order->id}/payments")
            ->assertForbidden();
    }

    private function createVariant(string $price): ProductVariant
    {
        $category = Category::create(['name' => 'Test', 'slug' => uniqid('test-')]);
        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Test product',
            'slug' => uniqid('product-'),
            'status' => 'approved',
        ]);

        return ProductVariant::create([
            'product_id' => $product->id,
            'price' => $price,
            'stock' => 10,
        ]);
    }

    private function createOrder(User $user): Order
    {
        return Order::create([
            'order_code' => uniqid('ORD-'),
            'user_id' => $user->id,
            'total_amount' => '170000.00',
            'shipping_fee_total' => '0.00',
            'discount_amount' => '0.00',
            'final_amount' => '170000.00',
            'status' => Order::STATUS_PENDING,
            'payment_method' => Order::PAYMENT_MOMO,
            'payment_status' => Order::PAYMENT_UNPAID,
            'stock_reserved_until' => now()->addMinutes(30),
            'shipping_address_json' => [
                'receiver_name' => 'Test Buyer',
                'receiver_phone' => '0123456789',
                'address' => '1 Test Street',
            ],
        ]);
    }

    private function createPayment(Order $order): Payment
    {
        return $order->payments()->create([
            'provider' => 'momo',
            'request_id' => (string) fake()->uuid(),
            'gateway_order_id' => 'PAY-'.(string) fake()->uuid(),
            'amount' => '170000.00',
            'status' => Payment::STATUS_PENDING,
            'expires_at' => now()->addMinutes(15),
            'gateway_request_sent_at' => now(),
            'gateway_accepted_at' => now(),
            'next_reconciliation_at' => now()->addMinutes(15),
        ]);
    }

    private function attachReservedStock(Order $order, ProductVariant $variant): void
    {
        $variant->decrement('stock', 1);
        $order->details()->create([
            'product_id' => $variant->product_id,
            'product_variant_id' => $variant->id,
            'product_name' => $variant->product->name,
            'price' => '170000.00',
            'quantity' => 1,
            'total_price' => '170000.00',
        ]);
    }

    private function signedPayload(array $payload): array
    {
        $fields = [
            'accessKey',
            'amount',
            'extraData',
            'message',
            'orderId',
            'orderInfo',
            'orderType',
            'partnerCode',
            'payType',
            'requestId',
            'responseTime',
            'resultCode',
            'transId',
        ];
        $parts = [];

        foreach ($fields as $field) {
            $value = $field === 'accessKey' ? 'test-access-key' : $payload[$field];
            $parts[] = $field.'='.$value;
        }

        $payload['signature'] = hash_hmac('sha256', implode('&', $parts), self::SECRET_KEY);

        return $payload;
    }

    public function test_result_code_9000_depends_on_auto_capture_setting(): void
    {
        config(['services.momo.query_endpoint' => 'https://test-payment.momo.vn/v2/gateway/api/query']);
        $user = User::factory()->create();

        // auto_capture = true => SUCCESS
        config(['services.momo.auto_capture' => true]);
        $order1 = $this->createOrder($user);
        $payment1 = $this->createPayment($order1);
        $payment1->update(['status' => Payment::STATUS_PROCESSING, 'expires_at' => now()->subMinute(), 'next_reconciliation_at' => now()->subSecond()]);

        Http::fake(fn ($request) => Http::response($this->signedQueryPayload([
            'partnerCode' => 'TESTPARTNER',
            'requestId' => $request['requestId'],
            'orderId' => $payment1->gateway_order_id,
            'resultCode' => 9000,
            'transId' => 900000001,
            'amount' => 170000,
            'message' => 'Authorized.',
            'responseTime' => 1798200000000,
            'payType' => 'qr',
            'extraData' => '',
        ]), 200));

        $this->artisan('momo:reconcile-payments')->assertExitCode(0);
        $this->assertSame(Payment::STATUS_SUCCESS, $payment1->fresh()->status);
        $this->assertSame(Order::PAYMENT_PAID, $order1->fresh()->payment_status);

        // auto_capture = false => PROCESSING
        config(['services.momo.auto_capture' => false]);
        $order2 = $this->createOrder($user);
        $payment2 = $this->createPayment($order2);
        $payment2->update(['status' => Payment::STATUS_PROCESSING, 'expires_at' => now()->subMinute(), 'next_reconciliation_at' => now()->subSecond()]);

        Http::fake(fn ($request) => Http::response($this->signedQueryPayload([
            'partnerCode' => 'TESTPARTNER',
            'requestId' => $request['requestId'],
            'orderId' => $payment2->gateway_order_id,
            'resultCode' => 9000,
            'transId' => 900000002,
            'amount' => 170000,
            'message' => 'Authorized.',
            'responseTime' => 1798200000000,
            'payType' => 'qr',
            'extraData' => '',
        ]), 200));

        $this->artisan('momo:reconcile-payments')->assertExitCode(0);
        $this->assertSame(Payment::STATUS_PROCESSING, $payment2->fresh()->status);
        $this->assertSame(Order::PAYMENT_UNPAID, $order2->fresh()->payment_status);
    }

    public function test_processing_and_unknown_query_codes_keep_stock_reserved(): void
    {
        config(['services.momo.query_endpoint' => 'https://test-payment.momo.vn/v2/gateway/api/query']);
        $user = User::factory()->create();

        $currentCode = 7000;
        Http::fake(function ($request) use (&$currentCode) {
            return Http::response($this->signedQueryPayload([
                'partnerCode' => 'TESTPARTNER',
                'requestId' => $request['requestId'],
                'orderId' => $request['orderId'],
                'resultCode' => $currentCode,
                'transId' => 0,
                'amount' => 170000,
                'message' => 'Unresolved.',
                'responseTime' => 1798200000000,
                'payType' => '',
                'extraData' => '',
            ]), 200);
        });

        foreach ([7000, 7002, 9999] as $code) {
            $currentCode = $code;
            $order = $this->createOrder($user);
            $payment = $this->createPayment($order);
            $variant = $this->createVariant('170000.00');
            $this->attachReservedStock($order, $variant);
            $payment->update([
                'status' => Payment::STATUS_PROCESSING,
                'expires_at' => now()->subMinute(),
                'next_reconciliation_at' => now()->subSecond(),
            ]);

            $this->artisan('momo:reconcile-payments')->assertExitCode(0);

            $this->assertSame(Payment::STATUS_PROCESSING, $payment->fresh()->status);
            $this->assertSame($code, $payment->fresh()->last_reconciliation_code);
            $this->assertSame(9, $variant->fresh()->stock);
        }
    }

    public function test_final_failed_query_result_marks_failed_and_releases_stock(): void
    {
        config(['services.momo.query_endpoint' => 'https://test-payment.momo.vn/v2/gateway/api/query']);
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $payment = $this->createPayment($order);
        $variant = $this->createVariant('170000.00');
        $this->attachReservedStock($order, $variant);
        $payment->update([
            'status' => Payment::STATUS_PROCESSING,
            'expires_at' => now()->subMinute(),
            'next_reconciliation_at' => now()->subSecond(),
        ]);

        Http::fake(fn ($request) => Http::response($this->signedQueryPayload([
            'partnerCode' => 'TESTPARTNER',
            'requestId' => $request['requestId'],
            'orderId' => $payment->gateway_order_id,
            'resultCode' => 1003,
            'transId' => 0,
            'amount' => 170000,
            'message' => 'Cancelled.',
            'responseTime' => 1798200000000,
            'payType' => '',
            'extraData' => '',
        ]), 200));

        $this->artisan('momo:reconcile-payments')->assertExitCode(0);

        $this->assertSame(Payment::STATUS_FAILED, $payment->fresh()->status);
        $this->assertSame(Order::STATUS_CANCELLED, $order->fresh()->status);
        $this->assertSame(10, $variant->fresh()->stock);
    }

    public function test_invalid_query_signature_keeps_processing_and_stock_reserved(): void
    {
        config(['services.momo.query_endpoint' => 'https://test-payment.momo.vn/v2/gateway/api/query']);
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $payment = $this->createPayment($order);
        $variant = $this->createVariant('170000.00');
        $this->attachReservedStock($order, $variant);
        $payment->update([
            'status' => Payment::STATUS_PROCESSING,
            'expires_at' => now()->subMinute(),
            'next_reconciliation_at' => now()->subSecond(),
        ]);

        Http::fake(fn ($request) => Http::response([
            'partnerCode' => 'TESTPARTNER',
            'requestId' => $request['requestId'],
            'orderId' => $payment->gateway_order_id,
            'resultCode' => 1003,
            'transId' => 0,
            'amount' => 170000,
            'message' => 'Cancelled.',
            'responseTime' => 1798200000000,
            'payType' => '',
            'extraData' => '',
            'signature' => 'invalid-signature',
        ], 200));

        $this->artisan('momo:reconcile-payments')->assertExitCode(0);

        $this->assertSame(Payment::STATUS_PROCESSING, $payment->fresh()->status);
        $this->assertSame(Order::STATUS_PENDING, $order->fresh()->status);
        $this->assertSame(9, $variant->fresh()->stock);
    }

    public function test_exceeding_max_reconciliation_attempts_moves_payment_to_needs_review(): void
    {
        config([
            'services.momo.query_endpoint' => 'https://test-payment.momo.vn/v2/gateway/api/query',
            'services.momo.reconciliation_max_attempts' => 12,
        ]);
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $payment = $this->createPayment($order);
        $variant = $this->createVariant('170000.00');
        $this->attachReservedStock($order, $variant);
        $payment->update([
            'status' => Payment::STATUS_PROCESSING,
            'expires_at' => now()->subMinute(),
            'next_reconciliation_at' => now()->subSecond(),
            'reconciliation_attempts' => 11,
        ]);

        Http::fake(fn ($request) => Http::response($this->signedQueryPayload([
            'partnerCode' => 'TESTPARTNER',
            'requestId' => $request['requestId'],
            'orderId' => $payment->gateway_order_id,
            'resultCode' => 7000,
            'transId' => 0,
            'amount' => 170000,
            'message' => 'Processing.',
            'responseTime' => 1798200000000,
            'payType' => '',
            'extraData' => '',
        ]), 200));

        $this->artisan('momo:reconcile-payments')->assertExitCode(0);

        $payment->refresh();
        $this->assertSame(Payment::STATUS_NEEDS_REVIEW, $payment->status);
        $this->assertNull($payment->next_reconciliation_at);
        $this->assertSame(12, $payment->reconciliation_attempts);
        $this->assertSame(9, $variant->fresh()->stock);
        $this->assertSame(Order::STATUS_PENDING, $order->fresh()->status);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/payments/momo', ['order_id' => $order->id])
            ->assertStatus(202);
    }

    public function test_ipn_rejects_wrong_partner_code(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $payment = $this->createPayment($order);

        $ipn = $this->signedPayload([
            'partnerCode' => 'WRONGPARTNER',
            'orderId' => $payment->gateway_order_id,
            'requestId' => $payment->request_id,
            'amount' => 170000,
            'orderInfo' => 'Payment for '.$order->order_code,
            'orderType' => 'momo_wallet',
            'transId' => 111222333,
            'resultCode' => 0,
            'message' => 'Successful.',
            'payType' => 'qr',
            'responseTime' => 1798200000000,
            'extraData' => '',
        ]);

        $this->postJson('/api/payments/momo/ipn', $ipn)->assertStatus(400);
        $this->assertSame(Payment::STATUS_PENDING, $payment->fresh()->status);
        $this->assertSame(Order::PAYMENT_UNPAID, $order->fresh()->payment_status);
    }

    public function test_ipn_processing_keeps_payment_unresolved_and_stock_reserved(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $payment = $this->createPayment($order);
        $variant = $this->createVariant('170000.00');
        $this->attachReservedStock($order, $variant);

        $ipn = $this->signedPayload([
            'partnerCode' => 'TESTPARTNER',
            'orderId' => $payment->gateway_order_id,
            'requestId' => $payment->request_id,
            'amount' => 170000,
            'orderInfo' => 'Payment for '.$order->order_code,
            'orderType' => 'momo_wallet',
            'transId' => 0,
            'resultCode' => 7000,
            'message' => 'Processing.',
            'payType' => 'qr',
            'responseTime' => 1798200000000,
            'extraData' => '',
        ]);

        $this->postJson('/api/payments/momo/ipn', $ipn)->assertOk();
        $this->assertSame(Payment::STATUS_PROCESSING, $payment->fresh()->status);
        $this->assertSame(Order::PAYMENT_UNPAID, $order->fresh()->payment_status);
        $this->assertSame(9, $variant->fresh()->stock);
    }

    public function test_two_successful_ipn_payments_on_same_order_sends_second_to_needs_review(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $variant = $this->createVariant('170000.00');
        $this->attachReservedStock($order, $variant);

        $payment1 = $this->createPayment($order);
        $payment2 = $this->createPayment($order);

        $ipn1 = $this->signedPayload([
            'partnerCode' => 'TESTPARTNER',
            'orderId' => $payment1->gateway_order_id,
            'requestId' => $payment1->request_id,
            'amount' => 170000,
            'orderInfo' => 'Payment for '.$order->order_code,
            'orderType' => 'momo_wallet',
            'transId' => 100000001,
            'resultCode' => 0,
            'message' => 'Successful.',
            'payType' => 'qr',
            'responseTime' => 1798200000000,
            'extraData' => '',
        ]);

        $ipn2 = $this->signedPayload([
            'partnerCode' => 'TESTPARTNER',
            'orderId' => $payment2->gateway_order_id,
            'requestId' => $payment2->request_id,
            'amount' => 170000,
            'orderInfo' => 'Payment for '.$order->order_code,
            'orderType' => 'momo_wallet',
            'transId' => 200000002,
            'resultCode' => 0,
            'message' => 'Successful.',
            'payType' => 'qr',
            'responseTime' => 1798200000001,
            'extraData' => '',
        ]);

        $this->postJson('/api/payments/momo/ipn', $ipn1)->assertOk();
        $this->postJson('/api/payments/momo/ipn', $ipn2)->assertOk();

        $this->assertSame(Payment::STATUS_SUCCESS, $payment1->fresh()->status);
        $this->assertSame('100000001', $payment1->fresh()->transaction_id);

        $payment2->refresh();
        $this->assertSame(Payment::STATUS_NEEDS_REVIEW, $payment2->status);
        $this->assertSame('200000002', $payment2->transaction_id);
        $this->assertNotNull($payment2->paid_at);
        $this->assertNull($payment2->next_reconciliation_at);

        $this->assertSame(Order::PAYMENT_PAID, $order->fresh()->payment_status);
        $this->assertSame(9, $variant->fresh()->stock);
    }

    public function test_late_success_ipn_after_failed_moves_payment_to_needs_review(): void
    {
        $user = User::factory()->create();
        $order = $this->createOrder($user);
        $payment = $this->createPayment($order);
        $payment->update(['status' => Payment::STATUS_FAILED, 'result_code' => 1003]);

        $ipn = $this->signedPayload([
            'partnerCode' => 'TESTPARTNER',
            'orderId' => $payment->gateway_order_id,
            'requestId' => $payment->request_id,
            'amount' => 170000,
            'orderInfo' => 'Payment for '.$order->order_code,
            'orderType' => 'momo_wallet',
            'transId' => 300000003,
            'resultCode' => 0,
            'message' => 'Successful.',
            'payType' => 'qr',
            'responseTime' => 1798200000000,
            'extraData' => '',
        ]);

        $this->postJson('/api/payments/momo/ipn', $ipn)->assertOk();

        $payment->refresh();
        $this->assertSame(Payment::STATUS_NEEDS_REVIEW, $payment->status);
        $this->assertSame('300000003', $payment->transaction_id);
        $this->assertNotNull($payment->paid_at);
    }

    private function signedQueryPayload(array $payload): array
    {
        $fields = [
            'accessKey',
            'amount',
            'extraData',
            'message',
            'orderId',
            'partnerCode',
            'payType',
            'requestId',
            'responseTime',
            'resultCode',
            'transId',
        ];
        $parts = [];

        foreach ($fields as $field) {
            $value = $field === 'accessKey' ? 'test-access-key' : $payload[$field];
            $parts[] = $field.'='.$value;
        }

        $payload['signature'] = hash_hmac('sha256', implode('&', $parts), self::SECRET_KEY);

        return $payload;
    }
}
