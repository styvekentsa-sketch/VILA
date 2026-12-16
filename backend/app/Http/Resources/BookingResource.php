<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BookingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $isTenant = $this->tenant_id === $request->user()->id;
        // Telephone numbers are exchanged only once the request is confirmed.
        $isAccepted = in_array($this->status, ['confirmed', 'completed'], true);
        $person = fn ($user) => ['name' => $user->name, 'phone' => $isAccepted ? $user->phone : null, 'avatar_url' => $user->avatar_url];

        return [
            'id' => $this->id,
            'reference_code' => $this->reference_code,
            'request_type' => $this->request_type,
            'check_in_date' => $this->check_in_date?->toDateString(),
            'check_out_date' => $this->check_out_date?->toDateString(),
            'nights' => $this->isStay() ? (int) $this->check_in_date->diffInDays($this->check_out_date) : null,
            'visit_date' => $this->visit_date?->toDateString(),
            'visit_time_slot' => $this->visit_time_slot,
            'total_amount' => $this->total_amount,
            'status' => $this->status,
            // Until this moment, an unpaid request keeps its dates or time slot.
            'held_until' => $this->status === 'pending' && $this->total_amount > 0
                ? $this->updated_at->addMinutes(config('vila.hold_minutes')) : null,
            'notes' => $this->notes,
            'created_at' => $this->created_at,
            'property' => $this->property->only(['id', 'title', 'city', 'neighborhood', 'price', 'media'])
                + ['address' => $isAccepted ? $this->property->address : null],
            'landlord' => $person($this->property->landlord),
            'tenant' => $person($this->tenant),
            // The payer's number and operator concern the tenant only.
            'payments' => $this->when($isTenant, fn () => $this->payments->sortByDesc('id')->values()),
            'is_paid' => $this->payments->contains('status', 'paid'),
            'is_mine' => $isTenant,
        ];
    }
}
