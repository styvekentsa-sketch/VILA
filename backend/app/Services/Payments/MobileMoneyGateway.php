<?php

namespace App\Services\Payments;

use App\Models\Payment;

/**
 * What VILA needs from a Mobile Money operator or aggregator.
 *
 * V2: write a class such as CampayGateway that calls the real API here, register
 * it in AppServiceProvider, and make its webhook call PaymentService::settle().
 * Nothing else in the application has to change.
 */
interface MobileMoneyGateway
{
    /** Asks the customer's phone to approve the payment. The answer arrives later. */
    public function requestPayment(Payment $payment): void;
}
