<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->timestamp('stock_reserved_until')->nullable()->index();
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('gateway_request_sent_at')->nullable();
            $table->timestamp('gateway_accepted_at')->nullable();
            $table->timestamp('initiation_rejected_at')->nullable();
            $table->timestamp('last_reconciled_at')->nullable();
            $table->timestamp('next_reconciliation_at')->nullable()->index();
            $table->integer('last_reconciliation_code')->nullable();
            $table->unsignedInteger('reconciliation_attempts')->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn([
                'expires_at',
                'gateway_request_sent_at',
                'gateway_accepted_at',
                'initiation_rejected_at',
                'last_reconciled_at',
                'next_reconciliation_at',
                'last_reconciliation_code',
                'reconciliation_attempts',
            ]);
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('stock_reserved_until');
        });
    }
};
