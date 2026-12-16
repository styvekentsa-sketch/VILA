# VILA

Video-first platform for urban real estate and short stays in Cameroon.

- `backend/` Laravel REST API with SQLite
- `frontend/` React, Vite, Tailwind CSS
- `docs/report/` generator of the HND report

## Run the demo (no Internet needed once installed)

Double-click `start-backend.cmd`, then `start-frontend.cmd`, and open http://localhost:5173.

`start-backend.cmd` also raises the upload limit of PHP. With a plain `php artisan serve`,
property videos above the limit of `php.ini` (often 2 MB) are refused.

## First installation

```
cd backend
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate --seed

cd ../frontend
npm ci
```

`php artisan migrate:fresh --seed` resets the demo data. It erases everything in the database.
`php artisan test` runs the tests.

## Demo accounts (password: `password`)

| Role | Email |
| --- | --- |
| Administrator | admin@vila.test |
| Landlord | landlord@vila.test |
| Tenant | tenant@vila.test |

People, phone numbers and prices are fictional. The demo clips in
`backend/storage/app/public/demo` are illustrated placeholders made for this project.

The login page has buttons that fill in these accounts. They appear only with `npm run dev`.
Administrator accounts cannot be created from the registration page.

## Payments

Mobile Money is simulated: no money moves and no PIN is requested. Use 670 00 00 00 (MTN)
or 690 00 00 00 (Orange), then choose Approve or Decline on the simulated phone.

To connect a real operator in V2: write a class that implements
`backend/app/Services/Payments/MobileMoneyGateway.php`, register it in `AppServiceProvider`,
set `PAYMENT_DRIVER`, and let the operator's webhook call `PaymentService::settle()`.
