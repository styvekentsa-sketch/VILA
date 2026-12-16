<?php

namespace App\Policies;

use App\Models\Booking;
use App\Models\User;

class BookingPolicy
{
    public function view(User $user, Booking $booking): bool
    {
        return $this->pay($user, $booking) || $this->manage($user, $booking);
    }

    /** Only the person who made the request pays for it. */
    public function pay(User $user, Booking $booking): bool
    {
        return $booking->tenant_id === $user->id;
    }

    /** The owner of the property, or an administrator. */
    public function manage(User $user, Booking $booking): bool
    {
        return $user->isAdmin() || $booking->property->landlord_id === $user->id;
    }
}
