<?php

namespace App\Services\Payments;

use App\Models\Payment;
use Illuminate\Support\Facades\Log;

/** Local stand-in for the operator: no money moves and no network is used. */
class SimulatedGateway implements MobileMoneyGateway
{
    public function requestPayment(Payment $payment): void
    {
        Log::info("Simulated {$payment->provider} request {$payment->transaction_ref} for {$payment->amount} FCFA");
    }
}
