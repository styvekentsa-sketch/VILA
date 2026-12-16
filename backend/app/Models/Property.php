<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Property extends Model
{
    // "landlord_id", "status" and "views_count" are set by the server only.
    protected $fillable = [
        'title', 'description', 'listing_type', 'property_type', 'city',
        'neighborhood', 'address', 'price', 'price_period', 'visit_fee',
        'bedrooms', 'bathrooms', 'area_sqm', 'amenities',
    ];

    // The exact address is private: shown to the owner, and to a tenant once confirmed.
    protected $hidden = ['address'];

    protected function casts(): array
    {
        return [
            'amenities' => 'array',
            'price' => 'integer',
            'visit_fee' => 'integer',
            'views_count' => 'integer',
        ];
    }

    /** Only approved listings may be shown to the public. */
    public function scopeApproved(Builder $query): void
    {
        $query->where('status', 'approved');
    }

    /** Loads everything a card or the feed needs, including the viewer's own like and bookmark. */
    public function scopeWithCardData(Builder $query, ?User $viewer): void
    {
        $query->with(['media', 'landlord:id,name,avatar,is_verified'])
            ->withCount([
                'comments',
                'interactions as likes_count' => fn ($q) => $q->where('liked', true),
            ])
            ->withExists([
                'interactions as liked' => fn ($q) => $q->where('liked', true)->where('user_id', $viewer?->id),
                'interactions as bookmarked' => fn ($q) => $q->where('bookmarked', true)->where('user_id', $viewer?->id),
            ]);
    }

    public function isShortStay(): bool
    {
        return $this->listing_type === 'short_stay';
    }

    public function landlord(): BelongsTo
    {
        return $this->belongsTo(User::class, 'landlord_id');
    }

    public function media(): HasMany
    {
        return $this->hasMany(PropertyMedia::class)->orderBy('sort_order');
    }

    public function primaryVideo(): HasOne
    {
        return $this->hasOne(PropertyMedia::class)->where('type', 'video')->where('is_primary', true);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function interactions(): HasMany
    {
        return $this->hasMany(PropertyInteraction::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(PropertyComment::class)->latest();
    }
}
