<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/** A monthly rent, deposit or utility bill of a lease, paid with Mobile Money. */
class RentInvoice extends Model
{
    public const TYPES = ['monthly_rent', 'security_deposit', 'electricity_eneo', 'water_camwater', 'maintenance_fee'];

    protected $fillable = [
        'invoice_ref', 'lease_id', 'tenant_id', 'type', 'period_label',
        'amount', 'due_date', 'status', 'payment_id', 'paid_at',
    ];

    protected function casts(): array
    {
        return ['amount' => 'integer', 'due_date' => 'date:Y-m-d', 'paid_at' => 'datetime'];
    }

    public static function newReference(): string
    {
        return 'VILA-INV-'.now()->year.'-'.Str::upper(Str::random(6));
    }

    /** "overdue" as soon as the due date has passed without payment. */
    public function currentStatus(): string
    {
        if ($this->status === 'paid') {
            return 'paid';
        }

        return $this->due_date->isBefore(today()) ? 'overdue' : 'unpaid';
    }

    public function lease(): BelongsTo
    {
        return $this->belongsTo(Lease::class);
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(User::class, 'tenant_id');
    }

    /** The payment that settled the invoice. */
    public function payment(): BelongsTo
    {
        return $this->belongsTo(Payment::class);
    }

    /** Every attempt, failed ones included. */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }
}
