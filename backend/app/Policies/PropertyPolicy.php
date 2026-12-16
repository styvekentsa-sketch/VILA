<?php

namespace App\Policies;

use App\Models\Property;
use App\Models\User;

class PropertyPolicy
{
    /** Listings that are not public are visible to their owner and to administrators. */
    public function view(?User $user, Property $property): bool
    {
        return $property->status === 'approved' || ($user && $this->update($user, $property));
    }

    public function update(User $user, Property $property): bool
    {
        return $user->isAdmin() || $property->landlord_id === $user->id;
    }
}
