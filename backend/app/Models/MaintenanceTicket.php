<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/** A repair reported by the tenant and followed up by the landlord, without a meeting. */
class MaintenanceTicket extends Model
{
    protected $fillable = [
        'ticket_code', 'lease_id', 'property_id', 'tenant_id', 'landlord_id', 'category', 'title',
        'description', 'photo_path', 'priority', 'status', 'landlord_response', 'resolved_at',
    ];

    protected function casts(): array
    {
        return ['resolved_at' => 'datetime'];
    }

    public static function newCode(): string
    {
        return 'VILA-TKT-'.Str::upper(Str::random(6));
    }

    public function lease(): BelongsTo
    {
        return $this->belongsTo(Lease::class);
    }

    public function property(): BelongsTo
    {
        return $this->belongsTo(Property::class);
    }
}
