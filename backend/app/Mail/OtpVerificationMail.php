<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\HtmlString;

class OtpVerificationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $otp,
        public readonly string $purposeLabel,
        public readonly int $expiresInMinutes = 5,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Mã OTP xác nhận {$this->purposeLabel} - Shop Nhạc Cụ",
        );
    }

    public function content(): Content
    {
        return new Content(
            html: "<p>Mã OTP để <strong>{$this->purposeLabel}</strong> của bạn là: "
                . "<strong>{$this->otp}</strong> (hiệu lực {$this->expiresInMinutes} phút).</p>",
        );
    }
}