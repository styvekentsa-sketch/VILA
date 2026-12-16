<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LeaseResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $isTenant = $this->tenant_id === $request->user()->id;
        $unlocked = $this->accessUnlocked();
        $person = fn ($user) => ['id' => $user->id, 'name' => $user->name, 'phone' => $user->phone, 'avatar_url' => $user->avatar_url];
        $unpaid = $this->invoices->where('status', '!=', 'paid');

        return [
            'id' => $this->id,
            'lease_code' => $this->lease_code,
            'status' => $this->status,
            'start_date' => $this->start_date->toDateString(),
            'end_date' => $this->end_date->toDateString(),
            'monthly_rent' => $this->monthly_rent,
            'security_deposit' => $this->security_deposit,
            'payment_due_day' => $this->payment_due_day,
            'terms_summary' => $this->terms_summary,
            'tenant_signed_at' => $this->tenant_signed_at,
            'landlord_signed_at' => $this->landlord_signed_at,
            'created_at' => $this->created_at,
            // Digital check-in: hidden from the tenant until the lease is active and paid.
            'access_unlocked' => $unlocked,
            'access_instructions' => $isTenant && ! $unlocked ? null : $this->access_instructions,
            'booking_reference' => $this->booking?->reference_code,
            'property' => $this->property->only(['id', 'title', 'city', 'neighborhood', 'address', 'media']),
            'tenant' => $person($this->tenant),
            'landlord' => $person($this->landlord),
            'is_tenant' => $isTenant,
            'balance_due' => $unpaid->sum('amount'),
            'overdue_count' => $unpaid->filter(fn ($invoice) => $invoice->currentStatus() === 'overdue')->count(),
            'open_tickets' => $this->tickets->whereIn('status', ['open', 'in_progress'])->count(),
            'unread_messages' => (int) ($this->unread_messages ?? 0),
            'invoices' => RentInvoiceResource::collection($this->invoices),
            'tickets' => MaintenanceTicketResource::collection($this->tickets),
        ];
    }
}
