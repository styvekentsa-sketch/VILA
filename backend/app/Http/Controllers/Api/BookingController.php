<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookingResource;
use App\Models\Booking;
use App\Models\Property;
use App\Services\ActivityService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class BookingController extends Controller
{
    public function __construct(private ActivityService $activity) {}

    private const RELATIONS = ['property.media', 'property.landlord', 'tenant', 'payments'];

    /** Requests made by the connected user. */
    public function index(Request $request): AnonymousResourceCollection
    {
        return BookingResource::collection($request->user()->bookings()->with(self::RELATIONS)->latest('id')->get());
    }

    /** Requests received on the connected landlord's properties. */
    public function received(Request $request): AnonymousResourceCollection
    {
        return BookingResource::collection(
            Booking::whereRelation('property', 'landlord_id', $request->user()->id)
                ->with(self::RELATIONS)->latest('id')->get()
        );
    }

    public function show(Booking $booking): BookingResource
    {
        Gate::authorize('view', $booking);

        return new BookingResource($booking->load(self::RELATIONS));
    }

    /** Books a stay or schedules a visit: the listing type decides which. */
    public function store(Request $request, Property $property): JsonResponse
    {
        abort_unless($property->status === 'approved', 404);

        if ($property->landlord_id === $request->user()->id) {
            throw ValidationException::withMessages(['booking' => 'You cannot make a request on your own property.']);
        }

        $attributes = $property->isShortStay() ? $this->stay($request, $property) : $this->visit($request, $property);

        $booking = DB::transaction(function () use ($attributes, $property, $request) {
            // The row lock makes simultaneous requests on one property wait for each other.
            Property::lockForUpdate()->find($property->id);

            $booking = new Booking($attributes + [
                'property_id' => $property->id,
                'tenant_id' => $request->user()->id,
                'status' => 'pending',
            ]);
            if ($booking->hasConflict()) {
                throw ValidationException::withMessages($booking->isStay()
                    ? ['check_in_date' => 'The property is already booked during these dates.']
                    : ['visit_time_slot' => 'This time slot is already taken.']);
            }
            $booking->save();

            return $booking;
        });

        $this->activity->record($property->landlord_id, $booking->isStay() ? 'booking_request' : 'visit_request', $request->user(), $property, '/bookings/'.$booking->id, null, $booking->total_amount ?: null);

        return response()->json(new BookingResource($booking->load(self::RELATIONS)), 201);
    }

    /**
     * Cancels an unpaid request. A paid one needs a refund, which the
     * simulation does not cover (planned for V2).
     */
    public function cancel(Booking $booking): BookingResource
    {
        Gate::authorize('view', $booking);

        return $this->closePending($booking, 'cancelled');
    }

    /** The landlord accepts a visit that has no fee. Other requests are confirmed by their payment. */
    public function confirm(Booking $booking): BookingResource
    {
        Gate::authorize('manage', $booking);

        if ($booking->total_amount > 0) {
            throw ValidationException::withMessages(['booking' => 'This request is confirmed by its payment.']);
        }

        return $this->closePending($booking, 'confirmed');
    }

    private function closePending(Booking $booking, string $status): BookingResource
    {
        DB::transaction(function () use ($booking, $status) {
            $current = Booking::lockForUpdate()->findOrFail($booking->id);
            if ($current->status !== 'pending') {
                throw ValidationException::withMessages(['booking' => 'Only a pending request can be changed.']);
            }
            $current->update(['status' => $status]);
            $current->payments()->where('status', 'pending')->update(['status' => 'failed']);
        });

        $booking->refresh()->load(self::RELATIONS);
        // The other party hears about it: the landlord of a cancellation, the tenant of a confirmation.
        $status === 'cancelled'
            ? $this->activity->record($booking->property->landlord_id, 'booking_cancelled', request()->user(), $booking->property, '/bookings/'.$booking->id)
            : $this->activity->record($booking->tenant_id, 'visit_confirmed', request()->user(), $booking->property, '/bookings/'.$booking->id);

        return new BookingResource($booking);
    }

    private function stay(Request $request, Property $property): array
    {
        $data = $request->validate([
            'check_in_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'check_out_date' => ['required', 'date_format:Y-m-d', 'after:check_in_date'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $nights = (int) CarbonImmutable::parse($data['check_in_date'])->diffInDays($data['check_out_date']);
        if ($nights > config('vila.max_nights')) {
            throw ValidationException::withMessages(['check_out_date' => 'A stay is limited to '.config('vila.max_nights').' nights.']);
        }

        return $data + [
            'reference_code' => 'VILA-STAY-'.Str::upper(Str::random(8)),
            'request_type' => 'short_stay_booking',
            // Always computed here: an amount sent by the browser is never trusted.
            'total_amount' => $nights * $property->price,
        ];
    }

    private function visit(Request $request, Property $property): array
    {
        $data = $request->validate([
            'visit_date' => ['required', 'date_format:Y-m-d', 'after:today', 'before_or_equal:+60 days'],
            'visit_time_slot' => ['required', 'in:'.implode(',', config('vila.visit_slots'))],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        return $data + [
            'reference_code' => 'VILA-VISIT-'.Str::upper(Str::random(8)),
            'request_type' => 'visit_appointment',
            'total_amount' => $property->visit_fee,
        ];
    }
}
