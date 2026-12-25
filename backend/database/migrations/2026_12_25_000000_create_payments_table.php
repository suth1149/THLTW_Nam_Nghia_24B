<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->string('provider', 20)->default('momo');
            $table->string('request_id', 100)->unique();
            $table->string('gateway_order_id', 120)->unique();
            $table->string('transaction_id', 100)->nullable();
            $table->decimal('amount', 15, 2);
            $table->integer('result_code')->nullable();
            $table->string('status', 20)->default('pending');
            $table->text('pay_url')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();

            $table->unique(['provider', 'transaction_id']);
            $table->index(['order_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
