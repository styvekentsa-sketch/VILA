<?php

namespace App\Policies;

use App\Models\RentInvoice;
use App\Models\User;

class RentInvoicePolicy
{
    public function view(User $user, RentInvoice $invoice): bool
    {
        return $user->isAdmin() || in_array($user->id, [$invoice->tenant_id, $invoice->lease->landlord_id], true);
    }

    /** Only the tenant of the lease pays its invoices. */
    public function pay(User $user, RentInvoice $invoice): bool
    {
        return $invoice->tenant_id === $user->id;
    }
}
