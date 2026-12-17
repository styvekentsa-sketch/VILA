<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One event shown in the Activity page of its recipient. */
class Activity extends Model
{
    /** Filters of the Activity page and the types each one shows. */
    public const GROUPS = [
        'comments' => ['comment'],
        'likes' => ['like', 'save'],
        'requests' => ['booking_request', 'visit_request', 'booking_cancelled', 'visit_confirmed'],
        'payments' => ['booking_paid', 'invoice_paid', 'invoice_issued'],
        'tenancy' => ['lease_offered', 'lease_signed', 'notice_given', 'lease_ended', 'repair_reported', 'repair_updated', 'repair_closed'],
        'listings' => ['listing_approved', 'listing_rejected', 'listing_pending'],
    ];

    protected $fillable = ['user_id', 'actor_id', 'type', 'property_id', 'excerpt', 'amount', 'link', 'read_at', 'created_at'];

    protected function casts(): array
    {
        return ['read_at' => 'datetime', 'amount' => 'integer'];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    public function property(): BelongsTo
    {
        return $this->belongsTo(Property::class);
    }

    /** Activity the user has not seen yet: newer than the last visit of the Activity page. */
    public function scopeUnseenBy(Builder $query, User $user): void
    {
        $query->where('user_id', $user->id)
            ->when($user->activity_seen_at, fn ($q, $seen) => $q->where('created_at', '>', $seen));
    }
}
