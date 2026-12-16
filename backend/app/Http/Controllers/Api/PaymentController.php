<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Payment;
use App\Rules\CameroonPhone;
use App\Services\Payments\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class PaymentController extends Controller
{
    public function __construct(private PaymentService $payments) {}

    public function store(Request $request, Booking $booking): JsonResponse
    {
        Gate::authorize('pay', $booking);

        $provider = $request->validate(['provider' => ['required', 'in:mtn_momo,orange_money']])['provider'];
        $request->validate(['phone_number' => ['required', new CameroonPhone($provider)]]);

        $phone = '+237'.CameroonPhone::normalize($request->input('phone_number'));

        return response()->json($this->payments->start($booking, $provider, $phone), 201);
    }

    /** The interface asks for this until the status is no longer "pending". */
    public function show(Payment $payment): Payment
    {
        Gate::authorize('pay', $payment->payable());

        return $payment->withoutRelations();
    }

    /**
     * Plays the part of the customer's phone during the demonstration. The route
     * answers 404 as soon as a real payment driver is configured.
     */
    public function simulate(Request $request, Payment $payment): Payment
    {
        abort_unless(config('vila.payments.driver') === 'simulated', 404);
        Gate::authorize('pay', $payment->payable());
        $approved = $request->validate(['approved' => ['required', 'boolean']])['approved'];

        return $this->payments->settle($payment, (bool) $approved)->withoutRelations();
    }
}
