<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\RentInvoiceResource;
use App\Models\Lease;
use App\Models\RentInvoice;
use App\Rules\CameroonPhone;
use App\Services\ActivityService;
use App\Services\Payments\PaymentService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Rent, deposit and utility bills of a lease, paid with Mobile Money. */
class RentInvoiceController extends Controller
{
    public function __construct(private PaymentService $payments, private ActivityService $activity) {}

    /** One invoice, with what its receipt ("quittance de loyer") shows. */
    public function show(RentInvoice $invoice): RentInvoiceResource
    {
        Gate::authorize('view', $invoice);

        return new RentInvoiceResource($invoice->load(['lease.property', 'lease.tenant', 'lease.landlord', 'payment', 'payments']));
    }

    /**
     * The landlord bills the tenant. For the rent, the next month is worked out
     * from the previous rent invoices, at the lease amount and due day.
     */
    public function store(Request $request, Lease $lease): JsonResponse
    {
        Gate::authorize('manage', $lease);
        if (! $lease->isRunning()) {
            throw ValidationException::withMessages(['lease' => 'Invoices are issued for a signed, running lease.']);
        }

        $type = $request->validate(['type' => ['required', Rule::in(RentInvoice::TYPES)]])['type'];

        if ($type === 'monthly_rent') {
            $last = $lease->invoices()->where('type', 'monthly_rent')->reorder('due_date', 'desc')->value('due_date');
            $due = $last
                ? CarbonImmutable::parse($last)->startOfMonth()->addMonthNoOverflow()->day($lease->payment_due_day)
                : CarbonImmutable::parse($lease->start_date);
            $attributes = ['period_label' => $due->format('F Y'), 'amount' => $lease->monthly_rent, 'due_date' => $due];
        } else {
            $attributes = $request->validate([
                'period_label' => ['required', 'string', 'max:40'],
                'amount' => ['required', 'integer', 'min:100', 'max:100000000'],
                'due_date' => ['required', 'date_format:Y-m-d'],
            ]);
        }

        $invoice = $lease->invoices()->create($attributes + [
            'invoice_ref' => RentInvoice::newReference(),
            'tenant_id' => $lease->tenant_id,
            'type' => $type,
            'status' => 'unpaid',
        ]);

        $this->activity->record($lease->tenant_id, 'invoice_issued', $request->user(), $lease->property, '/tenancy/'.$lease->id.'?tab=bills', $invoice->period_label, $invoice->amount);

        return response()->json(new RentInvoiceResource($invoice), 201);
    }

    /** Same Mobile Money flow as a booking; the answer goes through /payments/{id}. */
    public function pay(Request $request, RentInvoice $invoice): JsonResponse
    {
        Gate::authorize('pay', $invoice);

        $provider = $request->validate(['provider' => ['required', 'in:mtn_momo,orange_money']])['provider'];
        $request->validate(['phone_number' => ['required', new CameroonPhone($provider)]]);
        $phone = '+237'.CameroonPhone::normalize($request->input('phone_number'));

        return response()->json($this->payments->startInvoice($invoice, $provider, $phone), 201);
    }
}
