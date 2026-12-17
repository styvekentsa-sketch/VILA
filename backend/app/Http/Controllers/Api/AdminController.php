<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Payment;
use App\Models\Property;
use App\Models\User;
use App\Services\ActivityService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminController extends Controller
{
    public function __construct(private ActivityService $activity) {}

    public function overview(): array
    {
        $countBy = fn (Builder $query, string $column) => $query
            ->selectRaw("$column, count(*) as total")->groupBy($column)->pluck('total', $column);

        return [
            'users' => $countBy(User::query(), 'role'),
            'properties' => $countBy(Property::query(), 'status'),
            'bookings' => $countBy(Booking::query(), 'status'),
            'paid_total' => (int) Payment::where('status', 'paid')->sum('amount'),
            'paid_by_provider' => Payment::where('status', 'paid')
                ->selectRaw('provider, sum(amount) as total')->groupBy('provider')
                ->pluck('total', 'provider')->map(fn ($total) => (int) $total),
        ];
    }

    public function properties(Request $request): JsonResponse
    {
        $status = $request->validate(['status' => ['sometimes', 'in:pending,approved,rejected,unavailable']])['status'] ?? null;

        return response()->json(
            Property::withCardData($request->user())
                ->when($status, fn ($q) => $q->where('status', $status))
                ->latest()->latest('id')->paginate(50)
        );
    }

    public function review(Request $request, Property $property): JsonResponse
    {
        $status = $request->validate(['status' => ['required', 'in:approved,rejected']])['status'];
        $property->forceFill(['status' => $status])->save();
        $this->activity->record($property->landlord_id, 'listing_'.$status, null, $property, $status === 'approved' ? '/properties/'.$property->id : '/landlord/'.$property->id.'/edit');

        return response()->json($property);
    }
}
