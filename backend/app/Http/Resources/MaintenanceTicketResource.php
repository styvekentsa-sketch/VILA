<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MaintenanceTicketResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'ticket_code' => $this->ticket_code,
            'lease_id' => $this->lease_id,
            'category' => $this->category,
            'title' => $this->title,
            'description' => $this->description,
            'photo_url' => $this->photo_path ? '/api/media/'.$this->photo_path : null,
            'priority' => $this->priority,
            'status' => $this->status,
            'landlord_response' => $this->landlord_response,
            'resolved_at' => $this->resolved_at,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
