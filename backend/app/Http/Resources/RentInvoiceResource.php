<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RentInvoiceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $isTenant = $this->tenant_id === $request->user()->id;

        return [
            'id' => $this->id,
            'invoice_ref' => $this->invoice_ref,
            'lease_id' => $this->lease_id,
            'type' => $this->type,
            'period_label' => $this->period_label,
            'amount' => $this->amount,
            'due_date' => $this->due_date->toDateString(),
            'status' => $this->currentStatus(),
            'paid_at' => $this->paid_at,
            'is_mine' => $isTenant,
            // The payer's number and operator concern the tenant only, as for bookings.
            'payments' => $this->when($isTenant && $this->relationLoaded('payments'), fn () => $this->payments->sortByDesc('id')->values()),
            'payment' => $this->payment
                ? $this->payment->only(['provider', 'transaction_ref', 'paid_at', 'amount'])
                    + ['phone_number' => $isTenant ? $this->payment->phone_number : null]
                : null,
            'lease' => $this->whenLoaded('lease', fn () => [
                'id' => $this->lease->id,
                'lease_code' => $this->lease->lease_code,
                'monthly_rent' => $this->lease->monthly_rent,
                'property' => $this->lease->property->only(['id', 'title', 'city', 'neighborhood', 'address']),
                'tenant' => $this->lease->tenant->only(['name', 'phone']),
                'landlord' => $this->lease->landlord->only(['name', 'phone']),
            ]),
        ];
    }
}
