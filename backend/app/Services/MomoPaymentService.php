<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Payment;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class MomoPaymentService
{
    private const CREATE_SIGNATURE_FIELDS = [
        'accessKey',
        'amount',
        'extraData',
        'ipnUrl',
        'orderId',
        'orderInfo',
        'partnerCode',
        'redirectUrl',
        'requestId',
        'requestType',
    ];

    private const RESPONSE_SIGNATURE_FIELDS = [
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

    private const QUERY_REQUEST_SIGNATURE_FIELDS = [
        'accessKey',
        'orderId',
        'partnerCode',
        'requestId',
    ];

    private const QUERY_RESPONSE_SIGNATURE_FIELDS = [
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

    public const RESULT_SUCCESS = 'success';

    public const RESULT_PROCESSING = 'processing';

    public const RESULT_FAILED = 'failed';

    public const RESULT_UNKNOWN = 'unknown';

    private const PROCESSING_RESULT_CODES = [
        1000,
        7000,
        7002,
    ];

    private const FINAL_FAILED_RESULT_CODES = [
        1001,
        1002,
        1003,
        1004,
        1005,
        1006,
        1007,
        1017,
        1026,
        1080,
        1081,
        1088,
    ];

    public function isConfigured(): bool
    {
        foreach (['partner_code', 'access_key', 'secret_key', 'endpoint', 'redirect_url', 'ipn_url'] as $key) {
            if (! is_string(config("services.momo.{$key}")) || config("services.momo.{$key}") === '') {
                return false;
            }
        }

        return true;
    }

    public function isQueryConfigured(): bool
    {
        return $this->isConfigured()
            && is_string(config('services.momo.query_endpoint'))
            && config('services.momo.query_endpoint') !== '';
    }

    public function amountInVnd(string $amount): ?int
    {
        if (! preg_match('/^(\d+)(?:\.(\d{1,2}))?$/', $amount, $matches)) {
            return null;
        }

        if (isset($matches[2]) && trim($matches[2], '0') !== '') {
            return null;
        }

        $wholeAmount = ltrim($matches[1], '0') ?: '0';
        if (strlen($wholeAmount) > strlen((string) PHP_INT_MAX)) {
            return null;
        }

        $amountInVnd = filter_var($wholeAmount, FILTER_VALIDATE_INT);

        return $amountInVnd === false && $wholeAmount !== '0' ? null : (int) $amountInVnd;
    }

    public function createPaymentRequest(Order $order, Payment $payment): Response
    {
        $payload = [
            'partnerCode' => config('services.momo.partner_code'),
            'requestId' => $payment->request_id,
            'amount' => $this->amountInVnd((string) $payment->amount),
            'orderId' => $payment->gateway_order_id,
            'orderInfo' => 'Payment for '.$order->order_code,
            'redirectUrl' => config('services.momo.redirect_url'),
            'ipnUrl' => config('services.momo.ipn_url'),
            'requestType' => config('services.momo.request_type', 'captureWallet'),
            'extraData' => '',
            'lang' => 'vi',
        ];
        $payload['signature'] = $this->sign($payload, self::CREATE_SIGNATURE_FIELDS);

        return Http::asJson()
            ->connectTimeout(5)
            ->timeout(15)
            ->post(config('services.momo.endpoint'), $payload);
    }

    /**
     * @return array{response: Response, request_id: string}
     */
    public function queryPayment(Payment $payment): array
    {
        $requestId = (string) Str::uuid();
        $payload = [
            'partnerCode' => config('services.momo.partner_code'),
            'requestId' => $requestId,
            'orderId' => $payment->gateway_order_id,
            'lang' => 'vi',
        ];
        $payload['signature'] = $this->sign($payload, self::QUERY_REQUEST_SIGNATURE_FIELDS);

        return [
            'response' => Http::asJson()
                ->connectTimeout(5)
                ->timeout(15)
                ->post(config('services.momo.query_endpoint'), $payload),
            'request_id' => $requestId,
        ];
    }

    public function hasValidGatewaySignature(array $payload): bool
    {
        return $this->hasValidSignature($payload, self::RESPONSE_SIGNATURE_FIELDS);
    }

    public function matchesPaymentResponse(array $payload, Payment $payment): bool
    {
        return ($payload['partnerCode'] ?? null) === config('services.momo.partner_code')
            && ($payload['requestId'] ?? null) === $payment->request_id
            && ($payload['orderId'] ?? null) === $payment->gateway_order_id
            && $this->amountInVnd((string) ($payload['amount'] ?? '')) === $this->amountInVnd((string) $payment->amount);
    }

    public function hasTrustedPayUrl(mixed $payUrl): bool
    {
        if (! is_string($payUrl)) {
            return false;
        }

        $payUrlParts = parse_url($payUrl);
        $endpointParts = parse_url((string) config('services.momo.endpoint'));

        return ($payUrlParts['scheme'] ?? null) === 'https'
            && isset($payUrlParts['host'], $endpointParts['host'])
            && $payUrlParts['host'] === $endpointParts['host'];
    }

    public function isValidIpnSignature(array $payload): bool
    {
        return $this->hasValidSignature($payload, self::RESPONSE_SIGNATURE_FIELDS);
    }

    public function classifyResultCode(int $resultCode): string
    {
        if ($resultCode === 0) {
            return self::RESULT_SUCCESS;
        }

        if ($resultCode === 9000) {
            return config('services.momo.auto_capture', true)
                ? self::RESULT_SUCCESS
                : self::RESULT_PROCESSING;
        }

        if (in_array($resultCode, self::PROCESSING_RESULT_CODES, true)) {
            return self::RESULT_PROCESSING;
        }

        if (in_array($resultCode, self::FINAL_FAILED_RESULT_CODES, true)) {
            return self::RESULT_FAILED;
        }

        return self::RESULT_UNKNOWN;
    }

    public function hasValidQuerySignature(array $payload): bool
    {
        if (array_key_exists('accessKey', $payload)
            && $payload['accessKey'] !== config('services.momo.access_key')) {
            return false;
        }

        return $this->hasValidSignature($payload, self::QUERY_RESPONSE_SIGNATURE_FIELDS);
    }

    public function matchesQueryResponse(array $payload, Payment $payment, string $requestId): bool
    {
        if (array_key_exists('accessKey', $payload)
            && $payload['accessKey'] !== config('services.momo.access_key')) {
            return false;
        }

        return ($payload['partnerCode'] ?? null) === config('services.momo.partner_code')
            && ($payload['requestId'] ?? null) === $requestId
            && ($payload['orderId'] ?? null) === $payment->gateway_order_id
            && $this->amountInVnd((string) ($payload['amount'] ?? '')) === $this->amountInVnd((string) $payment->amount);
    }

    private function hasValidSignature(array $payload, array $fields): bool
    {
        $signature = $payload['signature'] ?? null;
        if (! is_string($signature) || $signature === '') {
            return false;
        }

        foreach ($fields as $field) {
            if ($field !== 'accessKey'
                && (! array_key_exists($field, $payload)
                    || (! is_scalar($payload[$field]) && $payload[$field] !== null))) {
                return false;
            }
        }

        return hash_equals($this->sign($payload, $fields), strtolower($signature));
    }

    private function sign(array $payload, array $fields): string
    {
        $parts = [];

        foreach ($fields as $field) {
            if ($field === 'accessKey') {
                $value = config('services.momo.access_key');
            } elseif (array_key_exists($field, $payload) && (is_scalar($payload[$field]) || $payload[$field] === null)) {
                $value = $payload[$field] ?? '';
            } else {
                throw new \InvalidArgumentException("Missing or invalid MoMo signature field: {$field}");
            }

            $parts[] = $field.'='.$value;
        }

        return hash_hmac(
            'sha256',
            implode('&', $parts),
            (string) config('services.momo.secret_key')
        );
    }
}
