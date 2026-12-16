<?php

namespace App\Policies;

use App\Models\Lease;
use App\Models\User;

class LeasePolicy
{
    /** The two parties of the lease and administrators. */
    public function view(User $user, Lease $lease): bool
    {
        return $user->isAdmin() || $this->isParty($user, $lease);
    }

    /** Signing, notice, repairs and messages: the two parties only. */
    public function participate(User $user, Lease $lease): bool
    {
        return $this->isParty($user, $lease);
    }

    /** Invoices, ticket follow-up and the end of the lease: the landlord. */
    public function manage(User $user, Lease $lease): bool
    {
        return $lease->landlord_id === $user->id;
    }

    private function isParty(User $user, Lease $lease): bool
    {
        return in_array($user->id, [$lease->tenant_id, $lease->landlord_id], true);
    }
}
