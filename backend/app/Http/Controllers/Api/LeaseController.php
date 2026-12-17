<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\LeaseResource;
use App\Models\Booking;
use App\Models\Lease;
use App\Models\Message;
use App\Models\Property;
use App\Models\RentInvoice;
use App\Models\User;
use App\Services\ActivityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/** Digital tenancy agreements: proposal, signature, notice and end. */
class LeaseController extends Controller
{
    public function __construct(private ActivityService $activity) {}

    private const RELATIONS = ['property.media', 'tenant', 'landlord', 'booking', 'invoices', 'tickets'];

    /** The leases of the connected user, as tenant or as landlord. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        return LeaseResource::collection(
            Lease::involving($user)->with(self::RELATIONS)->withUnread($user)
                ->orderByRaw("case status when 'active' then 0 when 'notice_given' then 1 when 'pending_signature' then 2 when 'draft' then 3 else 4 end")
                ->latest('id')->get()
        );
    }

    public function show(Request $request, Lease $lease): LeaseResource
    {
        Gate::authorize('view', $lease);

        return $this->present($request, $lease);
    }

    /**
     * The landlord proposes a lease, signed on his side, to a tenant who has an
     * account. It may follow a visit made on VILA ("booking_id").
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'property_id' => ['required', 'integer'],
            'booking_id' => ['nullable', 'integer', 'required_without:tenant_email'],
            'tenant_email' => ['nullable', 'email', 'required_without:booking_id'],
            'start_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'end_date' => ['required', 'date_format:Y-m-d', 'after:start_date'],
            'monthly_rent' => ['required', 'integer', 'min:1000', 'max:100000000'],
            'security_deposit' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'payment_due_day' => ['required', 'integer', 'between:1,28'],
            'access_instructions' => ['nullable', 'string', 'max:1000'],
            'terms_summary' => ['nullable', 'string', 'max:2000'],
        ]);

        $property = Property::where('landlord_id', $request->user()->id)->find($data['property_id']);
        if (! $property) {
            throw ValidationException::withMessages(['property_id' => 'Choose one of your properties.']);
        }
        if ($property->isShortStay()) {
            throw ValidationException::withMessages(['property_id' => 'A short-stay property is booked by the night, not leased.']);
        }

        $tenant = $this->tenantFor($data, $property);

        $lease = DB::transaction(function () use ($data, $property, $tenant, $request) {
            Property::lockForUpdate()->find($property->id);
            if (Lease::where('property_id', $property->id)->whereIn('status', Lease::LIVE)->exists()) {
                throw ValidationException::withMessages(['property_id' => 'This property already has a lease in progress.']);
            }

            return Lease::create([
                'lease_code' => Lease::newCode(),
                'property_id' => $property->id,
                'tenant_id' => $tenant->id,
                'landlord_id' => $request->user()->id,
                'booking_id' => $data['booking_id'] ?? null,
                'security_deposit' => $data['security_deposit'] ?? 0,
                'landlord_signed_at' => now(),
                'status' => 'pending_signature',
            ] + collect($data)->only(['start_date', 'end_date', 'monthly_rent', 'payment_due_day', 'access_instructions', 'terms_summary'])->all());
        });

        $this->activity->record($lease->tenant_id, 'lease_offered', $request->user(), $property, '/tenancy/'.$lease->id, $lease->lease_code, $lease->monthly_rent);

        return response()->json($this->present($request, $lease), 201);
    }

    /**
     * The tenant signs: the lease becomes active, and the deposit and the first
     * month of rent are invoiced.
     */
    public function sign(Request $request, Lease $lease): LeaseResource
    {
        Gate::authorize('participate', $lease);
        abort_unless($lease->tenant_id === $request->user()->id, 403);

        DB::transaction(function () use ($lease) {
            $lease = Lease::lockForUpdate()->findOrFail($lease->id);
            if ($lease->status !== 'pending_signature') {
                throw ValidationException::withMessages(['lease' => 'This lease is not waiting for your signature.']);
            }
            $lease->update(['tenant_signed_at' => now(), 'status' => 'active']);

            if ($lease->security_deposit > 0) {
                $this->invoice($lease, 'security_deposit', 'Security deposit', $lease->security_deposit, $lease->start_date);
            }
            $this->invoice($lease, 'monthly_rent', $lease->start_date->format('F Y'), $lease->monthly_rent, $lease->start_date);
        });
        $this->activity->record($lease->landlord_id, 'lease_signed', $request->user(), $lease->property, '/tenancy/'.$lease->id, $lease->lease_code);

        return $this->present($request, $lease);
    }

    /** Either party announces the end of the lease. The message keeps a written trace. */
    public function notice(Request $request, Lease $lease): LeaseResource
    {
        Gate::authorize('participate', $lease);
        $note = $request->validate(['message' => ['nullable', 'string', 'max:500']])['message'] ?? null;

        $this->changeStatus($lease, ['active'], 'notice_given');
        $this->post($request->user(), $lease, trim('Notice given: I will end the lease on '.$lease->end_date->format('j F Y').'. '.$note));
        $this->activity->record($lease->otherParty($request->user()), 'notice_given', $request->user(), $lease->property, '/tenancy/'.$lease->id.'?tab=messages', 'End on '.$lease->end_date->format('j F Y'));

        return $this->present($request, $lease);
    }

    /** The tenant asks to stay longer. The landlord answers in the conversation. */
    public function renewal(Request $request, Lease $lease): LeaseResource
    {
        Gate::authorize('participate', $lease);
        abort_unless($lease->tenant_id === $request->user()->id, 403);
        $data = $request->validate([
            'months' => ['required', 'integer', 'between:1,36'],
            'message' => ['nullable', 'string', 'max:500'],
        ]);
        if (! $lease->isRunning()) {
            throw ValidationException::withMessages(['lease' => 'Only a running lease can be renewed.']);
        }

        $this->post($request->user(), $lease, trim("Renewal request: I would like to extend the lease by {$data['months']} months after ".$lease->end_date->format('j F Y').'. '.($data['message'] ?? '')));

        return $this->present($request, $lease);
    }

    /** The landlord closes the lease once the tenant has left. */
    public function end(Request $request, Lease $lease): LeaseResource
    {
        Gate::authorize('manage', $lease);
        $this->changeStatus($lease, ['active', 'notice_given', 'pending_signature'], 'ended');
        $this->activity->record($lease->tenant_id, 'lease_ended', $request->user(), $lease->property, '/tenancy/'.$lease->id, $lease->lease_code);

        return $this->present($request, $lease);
    }

    private function present(Request $request, Lease $lease): LeaseResource
    {
        $lease = Lease::with(self::RELATIONS)->withUnread($request->user())->findOrFail($lease->id);

        return new LeaseResource($lease);
    }

    private function changeStatus(Lease $lease, array $from, string $to): void
    {
        DB::transaction(function () use ($lease, $from, $to) {
            $current = Lease::lockForUpdate()->findOrFail($lease->id);
            if (! in_array($current->status, $from, true)) {
                throw ValidationException::withMessages(['lease' => 'This action is not possible at this stage of the lease.']);
            }
            $current->update(['status' => $to]);
        });
        $lease->refresh();
    }

    private function post(User $sender, Lease $lease, string $content): void
    {
        Message::create([
            'sender_id' => $sender->id,
            'receiver_id' => $lease->otherParty($sender)->id,
            'property_id' => $lease->property_id,
            'lease_id' => $lease->id,
            'content' => $content,
            'is_read' => false,
        ]);
    }

    private function invoice(Lease $lease, string $type, string $period, int $amount, \DateTimeInterface $due): void
    {
        $lease->invoices()->create([
            'invoice_ref' => RentInvoice::newReference(),
            'tenant_id' => $lease->tenant_id,
            'type' => $type,
            'period_label' => $period,
            'amount' => $amount,
            'due_date' => $due,
            'status' => 'unpaid',
        ]);
    }

    /** The tenant comes from a visit on this property, or from an e-mail address. */
    private function tenantFor(array $data, Property $property): User
    {
        if (! empty($data['booking_id'])) {
            $booking = Booking::where('property_id', $property->id)->find($data['booking_id']);
            if (! $booking || ! in_array($booking->status, ['confirmed', 'completed'], true)) {
                throw ValidationException::withMessages(['booking_id' => 'Choose a confirmed visit of this property.']);
            }

            return $booking->tenant;
        }

        $tenant = User::where('email', $data['tenant_email'])->where('role', 'tenant')->first();
        if (! $tenant) {
            throw ValidationException::withMessages(['tenant_email' => 'No tenant account uses this e-mail address.']);
        }

        return $tenant;
    }
}
