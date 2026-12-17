<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\MaintenanceTicketResource;
use App\Models\Lease;
use App\Models\MaintenanceTicket;
use App\Services\ActivityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Repairs reported by the tenant and followed up by the landlord. */
class MaintenanceTicketController extends Controller
{
    public function __construct(private ActivityService $activity) {}

    public function store(Request $request, Lease $lease): JsonResponse
    {
        Gate::authorize('participate', $lease);
        abort_unless($lease->tenant_id === $request->user()->id, 403);
        if (! $lease->isRunning()) {
            throw ValidationException::withMessages(['lease' => 'Repairs are reported during a running lease.']);
        }

        $data = $request->validate([
            'category' => ['required', Rule::in(['plumbing', 'electrical', 'appliance', 'security_lock', 'other'])],
            'priority' => ['required', Rule::in(['low', 'medium', 'high'])],
            'title' => ['required', 'string', 'max:120'],
            'description' => ['required', 'string', 'max:2000'],
            'photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:'.config('vila.media.photo_mb') * 1024],
        ], [
            'photo.image' => 'The photo must be a JPG, PNG or WebP image.',
            'photo.mimes' => 'The photo must be a JPG, PNG or WebP image.',
            'photo.max' => 'The photo must be smaller than '.config('vila.media.photo_mb').' MB.',
        ]);

        $ticket = $lease->tickets()->create([
            'ticket_code' => MaintenanceTicket::newCode(),
            'property_id' => $lease->property_id,
            'tenant_id' => $lease->tenant_id,
            'landlord_id' => $lease->landlord_id,
            'photo_path' => $request->file('photo')?->store('tickets', 'public'),
            'status' => 'open',
        ] + collect($data)->except('photo')->all());

        $this->activity->record($lease->landlord_id, 'repair_reported', $request->user(), $lease->property, '/tenancy/'.$lease->id.'?tab=repairs', $ticket->title);

        return response()->json(new MaintenanceTicketResource($ticket), 201);
    }

    /**
     * The landlord moves the ticket forward and answers; the tenant may only
     * close a ticket once it is resolved.
     */
    public function update(Request $request, MaintenanceTicket $ticket): MaintenanceTicketResource
    {
        $lease = $ticket->lease;
        Gate::authorize('participate', $lease);
        $isLandlord = $lease->landlord_id === $request->user()->id;

        $data = $request->validate([
            'status' => ['required', Rule::in($isLandlord ? ['open', 'in_progress', 'resolved', 'closed'] : ['closed'])],
            'landlord_response' => [$isLandlord ? 'nullable' : 'prohibited', 'string', 'max:1000'],
        ]);
        if (! $isLandlord && $ticket->status !== 'resolved') {
            throw ValidationException::withMessages(['status' => 'You can close the ticket once the landlord has marked it resolved.']);
        }

        $ticket->update($data + [
            'resolved_at' => in_array($data['status'], ['resolved', 'closed'], true) ? ($ticket->resolved_at ?? now()) : null,
        ]);

        $this->activity->record(
            $isLandlord ? $lease->tenant_id : $lease->landlord_id,
            $isLandlord ? 'repair_updated' : 'repair_closed',
            $request->user(), $lease->property, '/tenancy/'.$lease->id.'?tab=repairs',
            $ticket->title.' - '.str_replace('_', ' ', $ticket->status),
        );

        return new MaintenanceTicketResource($ticket);
    }
}
