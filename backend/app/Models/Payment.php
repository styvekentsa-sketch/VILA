<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    protected $fillable = [
        'transaction_ref', 'booking_id', 'rent_invoice_id', 'user_id', 'provider',
        'phone_number', 'amount', 'status', 'paid_at',
    ];

    protected function casts(): array
    {
        return ['amount' => 'integer', 'paid_at' => 'datetime'];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(RentInvoice::class, 'rent_invoice_id');
    }

    /** What the payment settles: a booking or a rent invoice. */
    public function payable(): Booking|RentInvoice
    {
        return $this->booking ?? $this->invoice;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
