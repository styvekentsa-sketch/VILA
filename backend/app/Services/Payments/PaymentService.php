<?php

namespace App\Services\Payments;

use App\Models\Booking;
use App\Models\Payment;
use App\Models\RentInvoice;
use App\Services\ActivityService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PaymentService
{
    public function __construct(private MobileMoneyGateway $gateway, private ActivityService $activity) {}

    /** Step 1: record a pending payment, then ask the operator to debit the customer. */
    public function start(Booking $booking, string $provider, string $phone): Payment
    {
        $payment = DB::transaction(function () use ($booking, $provider, $phone) {
            // The row lock makes simultaneous requests on one property wait for each other.
            $booking->property()->lockForUpdate()->first();
            $booking->refresh();

            if ($booking->status !== 'pending' || $booking->total_amount === 0) {
                throw ValidationException::withMessages(['booking' => 'This request has nothing left to pay.']);
            }
            if ($booking->hasConflict()) {
                throw ValidationException::withMessages(['booking' => 'This period was taken while the request was unpaid. Please make a new request.']);
            }

            // Only the latest attempt may succeed, so a customer is never debited twice.
            $booking->payments()->where('status', 'pending')->update(['status' => 'failed']);
            $booking->touch(); // restarts the delay during which the dates are held

            return $booking->payments()->create([
                'transaction_ref' => $this->newReference($provider),
                'user_id' => $booking->tenant_id,
                'provider' => $provider,
                'phone_number' => $phone,
                'amount' => $booking->total_amount,
                'status' => 'pending',
            ]);
        });

        $this->gateway->requestPayment($payment);

        return $payment;
    }

    /** Step 1 for a rent or utility invoice of a lease. */
    public function startInvoice(RentInvoice $invoice, string $provider, string $phone): Payment
    {
        $payment = DB::transaction(function () use ($invoice, $provider, $phone) {
            $invoice = RentInvoice::lockForUpdate()->findOrFail($invoice->id);

            if ($invoice->status === 'paid') {
                throw ValidationException::withMessages(['invoice' => 'This invoice is already paid.']);
            }
            if (! $invoice->lease->isRunning()) {
                throw ValidationException::withMessages(['invoice' => 'The lease must be signed by both parties before payment.']);
            }

            $invoice->payments()->where('status', 'pending')->update(['status' => 'failed']);

            return $invoice->payments()->create([
                'transaction_ref' => $this->newReference($provider),
                'user_id' => $invoice->tenant_id,
                'provider' => $provider,
                'phone_number' => $phone,
                'amount' => $invoice->amount,
                'status' => 'pending',
            ]);
        });

        $this->gateway->requestPayment($payment);

        return $payment;
    }

    /**
     * Step 2: apply the operator's answer. Safe to call twice for one payment,
     * because real webhooks are often delivered more than once.
     */
    public function settle(Payment $payment, bool $approved): Payment
    {
        return DB::transaction(function () use ($payment, $approved) {
            $payment = Payment::lockForUpdate()->findOrFail($payment->id);

            if ($payment->status !== 'pending') {
                return $payment;
            }

            if ($payment->rent_invoice_id) {
                $invoice = $payment->invoice()->lockForUpdate()->first();
                if (! $approved || $invoice->status === 'paid') {
                    $payment->update(['status' => 'failed']);

                    return $payment;
                }
                $payment->update(['status' => 'paid', 'paid_at' => now()]);
                $invoice->update(['status' => 'paid', 'payment_id' => $payment->id, 'paid_at' => $payment->paid_at]);
                $lease = $invoice->lease;
                $this->activity->record($lease->landlord_id, 'invoice_paid', $lease->tenant, $lease->property, '/tenancy/'.$lease->id.'?tab=bills', $invoice->period_label, $payment->amount);

                return $payment;
            }

            $booking = $payment->booking()->lockForUpdate()->first();

            // V2: money approved for a period that is no longer free must be refunded here.
            if (! $approved || $booking->status !== 'pending' || $booking->hasConflict()) {
                $payment->update(['status' => 'failed']);

                return $payment;
            }

            $payment->update(['status' => 'paid', 'paid_at' => now()]);
            $booking->update(['status' => 'confirmed']);
            $this->activity->record($booking->property->landlord_id, 'booking_paid', $booking->tenant, $booking->property, '/bookings/'.$booking->id, null, $payment->amount);

            return $payment;
        });
    }

    private function newReference(string $provider): string
    {
        $prefix = config("vila.payments.providers.$provider.prefix");

        return $prefix.'-'.now()->format('Ymd').'-'.Str::upper(Str::random(8));
    }
}
