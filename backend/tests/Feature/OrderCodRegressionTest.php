<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderCodRegressionTest extends TestCase
{
    use RefreshDatabase;

    public function test_cod_order_creation_keeps_order_and_payment_status_separate(): void
    {
        $user = User::factory()->create();
        $variant = $this->createVariant('150000.00');

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/orders', [
                'payment_method' => 'cod',
                'items' => [[
                    'product_variant_id' => $variant->id,
                    'quantity' => 2,
                ]],
                'shipping_address' => [
                    'receiver_name' => 'COD Buyer',
                    'receiver_phone' => '0987654321',
                    'address' => '2 COD Street',
                ],
            ])
            ->assertCreated();

        $orderId = $response->json('data.id');
        $this->assertDatabaseHas('orders', [
            'id' => $orderId,
            'payment_method' => Order::PAYMENT_COD,
            'status' => Order::STATUS_PENDING,
            'payment_status' => Order::PAYMENT_UNPAID,
            'stock_reserved_until' => null,
        ]);
        $this->assertSame(8, $variant->fresh()->stock);
    }

    public function test_cod_order_cancellation_restores_stock_once(): void
    {
        $user = User::factory()->create();
        $variant = $this->createVariant('150000.00');

        $orderId = $this->actingAs($user, 'sanctum')
            ->postJson('/api/orders', [
                'payment_method' => 'cod',
                'items' => [[
                    'product_variant_id' => $variant->id,
                    'quantity' => 2,
                ]],
                'shipping_address' => [
                    'receiver_name' => 'COD Buyer',
                    'receiver_phone' => '0987654321',
                    'address' => '2 COD Street',
                ],
            ])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($user, 'sanctum')
            ->postJson("/api/orders/{$orderId}/cancel")
            ->assertOk();

        $this->assertDatabaseHas('orders', [
            'id' => $orderId,
            'status' => Order::STATUS_CANCELLED,
            'payment_status' => Order::PAYMENT_UNPAID,
        ]);
        $this->assertSame(10, $variant->fresh()->stock);
    }

    public function test_reconcile_command_ignores_cod_orders(): void
    {
        $user = User::factory()->create();
        $variant = $this->createVariant('150000.00');
        $order = Order::create([
            'order_code' => uniqid('COD-'),
            'user_id' => $user->id,
            'total_amount' => '150000.00',
            'shipping_fee_total' => '0.00',
            'discount_amount' => '0.00',
            'final_amount' => '150000.00',
            'status' => Order::STATUS_PENDING,
            'payment_method' => Order::PAYMENT_COD,
            'payment_status' => Order::PAYMENT_UNPAID,
            'stock_reserved_until' => now()->subHour(),
            'shipping_address_json' => [
                'receiver_name' => 'COD Buyer',
                'receiver_phone' => '0987654321',
                'address' => '2 COD Street',
            ],
        ]);
        $variant->decrement('stock', 1);
        $order->details()->create([
            'product_id' => $variant->product_id,
            'product_variant_id' => $variant->id,
            'product_name' => $variant->product->name,
            'price' => '150000.00',
            'quantity' => 1,
            'total_price' => '150000.00',
        ]);

        $this->artisan('momo:reconcile-payments')->assertExitCode(0);

        $this->assertSame(Order::STATUS_PENDING, $order->fresh()->status);
        $this->assertSame(9, $variant->fresh()->stock);
    }

    public function test_momo_payment_status_endpoint_separates_order_and_payment_status(): void
    {
        $user = User::factory()->create();
        $order = Order::create([
            'order_code' => uniqid('ORD-'),
            'user_id' => $user->id,
            'total_amount' => '170000.00',
            'shipping_fee_total' => '0.00',
            'discount_amount' => '0.00',
            'final_amount' => '170000.00',
            'status' => Order::STATUS_PENDING,
            'payment_method' => Order::PAYMENT_MOMO,
            'payment_status' => Order::PAYMENT_PAID,
            'shipping_address_json' => [
                'receiver_name' => 'MoMo Buyer',
                'receiver_phone' => '0123456789',
                'address' => '1 MoMo Street',
            ],
        ]);
        $payment = $order->payments()->create([
            'provider' => 'momo',
            'request_id' => (string) fake()->uuid(),
            'gateway_order_id' => 'PAY-'.(string) fake()->uuid(),
            'amount' => '170000.00',
            'status' => Payment::STATUS_SUCCESS,
            'transaction_id' => '123456789',
            'paid_at' => now(),
        ]);

        $this->actingAs($user, 'sanctum')
            ->getJson("/api/payments/{$payment->id}/status")
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'SUCCESS')
            ->assertJsonPath('data.order_status', 'PENDING')
            ->assertJsonPath('data.order_payment_status', 'PAID');
    }

    private function createVariant(string $price): ProductVariant
    {
        $category = Category::create(['name' => 'COD Test', 'slug' => uniqid('cod-test-')]);
        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'COD product',
            'slug' => uniqid('cod-product-'),
            'status' => 'approved',
        ]);

        return ProductVariant::create([
            'product_id' => $product->id,
            'price' => $price,
            'stock' => 10,
        ]);
    }
}
