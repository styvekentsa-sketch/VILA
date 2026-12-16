<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A short-stay booking or a property visit appointment, told apart by "request_type". */
class Booking extends Model
{
    protected $table = 'bookings_and_visits';

    protected $fillable = [
        'reference_code', 'property_id', 'tenant_id', 'request_type',
        'check_in_date', 'check_out_date', 'visit_date', 'visit_time_slot',
        'total_amount', 'status', 'notes',
    ];

    protected function casts(): array
    {
        return [
            'check_in_date' => 'date:Y-m-d',
            'check_out_date' => 'date:Y-m-d',
            'visit_date' => 'date:Y-m-d',
            'total_amount' => 'integer',
        ];
    }

    /**
     * Requests that keep their dates or time slot unavailable to others: confirmed
     * and completed ones, free visits awaiting the landlord, and unpaid requests
     * that are still within the payment delay.
     */
    public function scopeBlocking(Builder $query): void
    {
        $query->where(fn ($q) => $q
            ->whereIn('status', ['confirmed', 'completed'])
            ->orWhere(fn ($q) => $q->where('status', 'pending')->where(fn ($q) => $q
                ->where('total_amount', 0)
                ->orWhere('updated_at', '>', now()->subMinutes(config('vila.hold_minutes'))))));
    }

    /** Does another request already occupy the same dates or visit slot? */
    public function hasConflict(): bool
    {
        $others = static::where('property_id', $this->property_id)
            ->where('request_type', $this->request_type)
            ->when($this->exists, fn ($q) => $q->whereKeyNot($this->id))
            ->blocking();

        if ($this->isStay()) {
            // Two stays overlap when each starts before the other ends, so a
            // guest may arrive on the day the previous guest leaves.
            return $others->whereDate('check_in_date', '<', $this->check_out_date)
                ->whereDate('check_out_date', '>', $this->check_in_date)
                ->exists();
        }

        return $others->whereDate('visit_date', $this->visit_date)
            ->where('visit_time_slot', $this->visit_time_slot)
            ->exists();
    }

    public function isStay(): bool
    {
        return $this->request_type === 'short_stay_booking';
    }

    public function property(): BelongsTo
    {
        return $this->belongsTo(Property::class);
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(User::class, 'tenant_id');
    }

    /** A failed Mobile Money attempt can be retried, so a booking may have several payments. */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }
}
