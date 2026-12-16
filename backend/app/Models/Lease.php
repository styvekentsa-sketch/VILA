<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/** A digital tenancy agreement between a landlord and a tenant for one property. */
class Lease extends Model
{
    /** Statuses during which the property is occupied by this lease. */
    public const LIVE = ['pending_signature', 'active', 'notice_given'];

    protected $fillable = [
        'lease_code', 'property_id', 'tenant_id', 'landlord_id', 'booking_id',
        'start_date', 'end_date', 'monthly_rent', 'security_deposit', 'payment_due_day',
        'access_instructions', 'terms_summary', 'tenant_signed_at', 'landlord_signed_at', 'status',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
            'monthly_rent' => 'integer',
            'security_deposit' => 'integer',
            'payment_due_day' => 'integer',
            'tenant_signed_at' => 'datetime',
            'landlord_signed_at' => 'datetime',
        ];
    }

    public static function newCode(): string
    {
        return 'VILA-LEASE-'.now()->year.'-'.Str::upper(Str::random(4));
    }

    /** Leases in which the user is the tenant or the landlord. */
    public function scopeInvolving(Builder $query, User $user): void
    {
        $query->where(fn ($q) => $q->where('tenant_id', $user->id)->orWhere('landlord_id', $user->id));
    }

    /** Adds "unread_messages": messages of the lease that the user has not read yet. */
    public function scopeWithUnread(Builder $query, User $user): void
    {
        $query->withCount(['messages as unread_messages' => fn ($q) => $q->where('receiver_id', $user->id)->where('is_read', false)]);
    }

    public function isRunning(): bool
    {
        return in_array($this->status, ['active', 'notice_given'], true);
    }

    /**
     * Digital check-in: the access instructions are revealed to the tenant once
     * the lease is signed by both parties and the deposit or a rent is paid.
     */
    public function accessUnlocked(): bool
    {
        return $this->isRunning() && $this->invoices
            ->whereIn('type', ['security_deposit', 'monthly_rent'])
            ->contains('status', 'paid');
    }

    public function otherParty(User $user): User
    {
        return $user->id === $this->tenant_id ? $this->landlord : $this->tenant;
    }

    public function property(): BelongsTo
    {
        return $this->belongsTo(Property::class);
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(User::class, 'tenant_id');
    }

    public function landlord(): BelongsTo
    {
        return $this->belongsTo(User::class, 'landlord_id');
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(RentInvoice::class)->orderByDesc('due_date')->orderByDesc('id');
    }

    public function tickets(): HasMany
    {
        return $this->hasMany(MaintenanceTicket::class)->latest('id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(Message::class)->oldest('id');
    }
}
