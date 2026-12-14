<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class OtpVerificationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $otp,
        public readonly string $purposeLabel,
        public readonly int $expiresInMinutes = 5,
    ) {}

    public function build(): static
    {
        return $this->subject("Mã OTP xác nhận {$this->purposeLabel} - Shop Nhạc Cụ")
            ->html(
                "<p>Mã OTP để <strong>{$this->purposeLabel}</strong> của bạn là: "
                . "<strong>{$this->otp}</strong> (hiệu lực {$this->expiresInMinutes} phút).</p>"
            );
    }
}