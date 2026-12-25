<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    use HasFactory;

    public const STATUS_PENDING = 'pending';

    public const STATUS_PROCESSING = 'processing';

    public const STATUS_SUCCESS = 'success';

    public const STATUS_FAILED = 'failed';

    public const STATUS_EXPIRED = 'expired';

    public const STATUS_NEEDS_REVIEW = 'needs_review';

    protected $fillable = [
        'order_id',
        'provider',
        'request_id',
        'gateway_order_id',
        'transaction_id',
        'amount',
        'result_code',
        'status',
        'pay_url',
        'paid_at',
        'expires_at',
        'gateway_request_sent_at',
        'gateway_accepted_at',
        'initiation_rejected_at',
        'last_reconciled_at',
        'next_reconciliation_at',
        'last_reconciliation_code',
        'reconciliation_attempts',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'result_code' => 'integer',
            'paid_at' => 'datetime',
            'expires_at' => 'datetime',
            'gateway_request_sent_at' => 'datetime',
            'gateway_accepted_at' => 'datetime',
            'initiation_rejected_at' => 'datetime',
            'last_reconciled_at' => 'datetime',
            'next_reconciliation_at' => 'datetime',
            'last_reconciliation_code' => 'integer',
            'reconciliation_attempts' => 'integer',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
