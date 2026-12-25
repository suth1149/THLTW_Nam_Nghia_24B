<p align="center"><a href="https://laravel.com" target="_blank"><img src="https://raw.githubusercontent.com/laravel/art/master/logo-lockup/5%20SVG/2%20CMYK/1%20Full%20Color/laravel-logolockup-cmyk-red.svg" width="400" alt="Laravel Logo"></a></p>

<p align="center">
<a href="https://github.com/laravel/framework/actions"><img src="https://github.com/laravel/framework/workflows/tests/badge.svg" alt="Build Status"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/dt/laravel/framework" alt="Total Downloads"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/v/laravel/framework" alt="Latest Stable Version"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/l/laravel/framework" alt="License"></a>
</p>

## About Laravel

Laravel is a web application framework with expressive, elegant syntax. We believe development must be an enjoyable and creative experience to be truly fulfilling. Laravel takes the pain out of development by easing common tasks used in many web projects, such as:

- [Simple, fast routing engine](https://laravel.com/docs/routing).
- [Powerful dependency injection container](https://laravel.com/docs/container).
- Multiple back-ends for [session](https://laravel.com/docs/session) and [cache](https://laravel.com/docs/cache) storage.
- Expressive, intuitive [database ORM](https://laravel.com/docs/eloquent).
- Database agnostic [schema migrations](https://laravel.com/docs/migrations).
- [Robust background job processing](https://laravel.com/docs/queues).
- [Real-time event broadcasting](https://laravel.com/docs/broadcasting).

Laravel is accessible, powerful, and provides tools required for large, robust applications.

## Learning Laravel

Laravel has the most extensive and thorough [documentation](https://laravel.com/docs) and video tutorial library of all modern web application frameworks, making it a breeze to get started with the framework. You can also check out [Laravel Learn](https://laravel.com/learn), where you will be guided through building a modern Laravel application.

If you don't feel like reading, [Laracasts](https://laracasts.com) can help. Laracasts contains thousands of video tutorials on a range of topics including Laravel, modern PHP, unit testing, and JavaScript. Boost your skills by digging into our comprehensive video library.

## Laravel Sponsors

We would like to extend our thanks to the following sponsors for funding Laravel development. If you are interested in becoming a sponsor, please visit the [Laravel Partners program](https://partners.laravel.com).

### Premium Partners

- **[Vehikl](https://vehikl.com)**
- **[Tighten Co.](https://tighten.co)**
- **[Kirschbaum Development Group](https://kirschbaumdevelopment.com)**
- **[64 Robots](https://64robots.com)**
- **[Curotec](https://www.curotec.com/services/technologies/laravel)**
- **[DevSquad](https://devsquad.com/hire-laravel-developers)**
- **[Redberry](https://redberry.international/laravel-development)**
- **[Active Logic](https://activelogic.com)**

## Contributing

Thank you for considering contributing to the Laravel framework! The contribution guide can be found in the [Laravel documentation](https://laravel.com/docs/contributions).

## Code of Conduct

In order to ensure that the Laravel community is welcoming to all, please review and abide by the [Code of Conduct](https://laravel.com/docs/contributions#code-of-conduct).

## Security Vulnerabilities

If you discover a security vulnerability within Laravel, please send an e-mail to Taylor Otwell via [taylor@laravel.com](mailto:taylor@laravel.com). All security vulnerabilities will be promptly addressed.

## License

The Laravel framework is open-sourced software licensed under the [MIT license](https://opensource.org/licenses/MIT).

## MoMo Sandbox payments

The API uses MoMo's v2 `captureWallet` redirect flow. Configure these variables in
`backend/.env` using credentials issued for the MoMo Sandbox; never commit real
credentials:

```dotenv
MOMO_PARTNER_CODE=
MOMO_ACCESS_KEY=
MOMO_SECRET_KEY=
MOMO_ENDPOINT=https://test-payment.momo.vn/v2/gateway/api/create
MOMO_QUERY_ENDPOINT=https://test-payment.momo.vn/v2/gateway/api/query
MOMO_REDIRECT_URL=http://localhost:3000/payment/result
MOMO_IPN_URL=https://<public-tunnel>/api/payments/momo/ipn
MOMO_REQUEST_TYPE=captureWallet
MOMO_PAYMENT_WINDOW_MINUTES=15
MOMO_STOCK_HOLD_MINUTES=30
MOMO_RECONCILIATION_BASE_DELAY_SECONDS=60
MOMO_RECONCILIATION_MAX_DELAY_SECONDS=900
```

Run `php artisan migrate` from `backend/` to add the payments table and the
MoMo expiry/reconciliation columns. Authenticated
clients create orders with `payment_method: "momo"` and the existing
`product_variant_id` item format, then call `POST /api/payments/momo` with
`order_id`. The response contains the signed MoMo `pay_url`. MoMo IPN is public
at `POST /api/payments/momo/ipn`; it verifies the signature and stored amount
before changing payment state. Authenticated owners can read
`GET /api/payments/{payment}/status` and `GET /api/orders/{order}/payments`.

Use an HTTPS public tunnel for local IPN testing. `GET` status reads the local
database only; a gateway timeout stays `PROCESSING` until a verified IPN arrives.
Run `php artisan test --filter=MomoPaymentTest` from `backend/` to execute the
MoMo feature tests. Tests use mocked HTTP responses and do not make real payments.

### Expiry and reconciliation

Only MoMo orders receive a 30-minute stock hold; COD orders keep their existing
stock flow. The local payment-link window is 15 minutes and is capped by the
remaining stock hold. The local deadline does not revoke a URL at MoMo.

The `momo:reconcile-payments` command runs every minute through Laravel Scheduler.
Run `php artisan schedule:work` during local development; production must invoke
`php artisan schedule:run` every minute. The command expires and restocks an
unpaid MoMo order only when no payment request could have reached MoMo (or a
signed create response explicitly rejected initialization). It queries MoMo for
expired/uncertain attempts and uses exponential backoff from 60 seconds up to
15 minutes.

The query request and response signing format follows MoMo's published
[v2 PHP query example](https://github.com/momo-wallet/payment/blob/master/php/PayMoMo/query_transaction.php).
Only a valid, matching query response with `errorCode: 0`, matching amount, and
a non-zero transaction ID confirms payment. Non-zero or unverified responses
remain `PROCESSING`; the order stays reserved and retry/cancel is blocked until
a verified IPN or reconciliation result resolves it. This is deliberately
conservative because the selected official example does not document a current
terminal-failure code map. Such responses are not automatically changed to
`FAILED`/`EXPIRED` and do not release inventory; that mapping requires
verification against the current MoMo contract.
