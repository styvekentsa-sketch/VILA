<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\PropertyRequest;
use App\Models\Property;
use App\Services\ActivityService;
use App\Services\PropertyMediaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class PropertyController extends Controller
{
    public function __construct(private ActivityService $activity) {}

    /** Public list used by the feed and the search page: approved listings, newest first. */
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'listing_type' => ['sometimes', 'in:short_stay,long_term,commercial'],
            'city' => ['sometimes', 'string', 'max:100'],
            'search' => ['sometimes', 'string', 'max:100'],
            'saved' => ['sometimes', 'boolean'],
        ]);
        // These routes are public, so the guard has to be named to detect a connected viewer.
        $viewer = $request->user('sanctum');

        $properties = Property::approved()
            ->withCardData($viewer)
            ->when($filters['listing_type'] ?? null, fn ($q, $type) => $q->where('listing_type', $type))
            ->when($filters['city'] ?? null, fn ($q, $city) => $q->where('city', $city))
            ->when($filters['search'] ?? null, fn ($q, $term) => $q->where(fn ($q) => $q
                ->whereLike('title', "%$term%")
                ->orWhereLike('neighborhood', "%$term%")
                ->orWhereLike('city', "%$term%")))
            ->when($request->boolean('saved'), fn ($q) => $q->whereHas('interactions', fn ($q) => $q
                ->where('user_id', $viewer?->id)->where('bookmarked', true)))
            ->latest()
            ->latest('id')
            ->paginate(12);

        return response()->json($properties);
    }

    public function show(Request $request, Property $property): JsonResponse
    {
        $viewer = $request->user('sanctum');
        abort_unless(Gate::forUser($viewer)->allows('view', $property), 404);

        if ($property->status === 'approved' && $viewer?->id !== $property->landlord_id) {
            // Not an edit of the listing, so "updated_at" must stay untouched.
            Property::withoutTimestamps(fn () => $property->increment('views_count'));
        }

        $details = Property::withCardData($viewer)
            ->with(['comments' => fn ($q) => $q->latest('id')->limit(50), 'comments.user:id,name,avatar'])
            ->findOrFail($property->id);

        if ($viewer?->can('update', $property)) {
            $details->makeVisible('address');
        }

        return response()->json([
            ...$details->toArray(),
            'booked_periods' => $property->bookings()->blocking()
                ->where('request_type', 'short_stay_booking')
                ->whereDate('check_out_date', '>', today())->orderBy('check_in_date')
                ->get(['check_in_date', 'check_out_date']),
            'booked_visits' => $property->bookings()->blocking()
                ->where('request_type', 'visit_appointment')
                ->whereDate('visit_date', '>=', today())
                ->get(['visit_date', 'visit_time_slot']),
            'visit_slots' => config('vila.visit_slots'),
        ]);
    }

    /** The connected landlord's own listings, whatever their status. */
    public function mine(Request $request): JsonResponse
    {
        return response()->json(
            $request->user()->properties()->withCardData($request->user())->latest()->latest('id')->get()
        );
    }

    public function store(PropertyRequest $request, PropertyMediaService $media): JsonResponse
    {
        $property = DB::transaction(function () use ($request, $media) {
            $property = new Property($request->attributesToSave());
            $property->landlord_id = $request->user()->id;
            $property->status = 'pending'; // an administrator must approve it first
            $property->save();

            $media->apply($property, $request);

            return $property;
        });

        $this->activity->admins('listing_pending', $request->user(), $property, '/admin');

        return response()->json($property->load('media'), 201);
    }

    public function update(PropertyRequest $request, Property $property): JsonResponse
    {
        Gate::authorize('update', $property);

        $property->fill($request->attributesToSave());
        $review = $property->isDirty() && ! $request->user()->isAdmin();
        if ($review) {
            $property->status = 'pending'; // changed content is reviewed again
        }
        $property->save();
        if ($review) {
            $this->activity->admins('listing_pending', $request->user(), $property, '/admin');
        }

        return response()->json($property);
    }

    /** Adds, replaces or removes files of an existing listing. */
    public function media(Request $request, Property $property, PropertyMediaService $media): JsonResponse
    {
        Gate::authorize('update', $property);
        $request->validate(PropertyMediaService::rules(), PropertyMediaService::messages());

        $media->apply($property, $request);
        if (! $request->user()->isAdmin()) {
            $property->forceFill(['status' => 'pending'])->save(); // new files are reviewed too
            $this->activity->admins('listing_pending', $request->user(), $property, '/admin');
        }

        return response()->json($property->load('media'));
    }

    /** Lets a landlord withdraw an approved listing for a while, then publish it again. */
    public function availability(Request $request, Property $property): JsonResponse
    {
        Gate::authorize('update', $property);
        $available = $request->validate(['available' => ['required', 'boolean']])['available'];
        [$from, $to] = $available ? ['unavailable', 'approved'] : ['approved', 'unavailable'];

        if ($property->status !== $from) {
            throw ValidationException::withMessages(['available' => 'Only an approved listing can be withdrawn or published again.']);
        }
        $property->forceFill(['status' => $to])->save();

        return response()->json($property);
    }
}
