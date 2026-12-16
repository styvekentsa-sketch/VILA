<?php

namespace Database\Seeders;

use App\Models\Booking;
use App\Models\Lease;
use App\Models\Message;
use App\Models\Property;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

/**
 * A running tenancy for the demo accounts: Boris Tchoupo (tenant@vila.test)
 * rents Sandrine Mbarga's (landlord@vila.test) studio in Ndogbong, with paid
 * and upcoming bills, repairs and a conversation. Emmanuel Fotso has offered
 * him a second lease, which waits for his signature. Sandrine's shop in Akwa
 * stays free and has been visited by Aissatou Bello, so that the jury can
 * turn that visit into a new lease.
 */
class TenancySeeder extends Seeder
{
    public function run(): void
    {
        $tenant = User::firstWhere('email', 'tenant@vila.test');
        $landlord = User::firstWhere('email', 'landlord@vila.test');
        $studio = Property::where('landlord_id', $landlord->id)->where('neighborhood', 'Ndogbong')->firstOrFail();
        $shop = Property::where('landlord_id', $landlord->id)->where('listing_type', 'commercial')->where('status', 'approved')->firstOrFail();
        $apartment = Property::where('neighborhood', 'Makepe')->firstOrFail();

        $start = CarbonImmutable::today()->startOfMonth()->subMonths(3);
        $signed = $start->subDays(6)->setTime(18, 20);

        $lease = Lease::create([
            'lease_code' => 'VILA-LEASE-'.$start->year.'-ND01',
            'property_id' => $studio->id,
            'tenant_id' => $tenant->id,
            'landlord_id' => $landlord->id,
            'start_date' => $start,
            'end_date' => $start->addYear()->subDay(),
            'monthly_rent' => $studio->price,
            'security_deposit' => $studio->price * 2,
            'payment_due_day' => 5,
            'access_instructions' => "The key box is on the left of the blue gate, code 4827. Studio B3 is on the first floor, at the end of the corridor.\nPrepaid ENEO meter number: 0142 7739 551. The caretaker, Mr. Ekane, is on site from 7 a.m. to 6 p.m.",
            'terms_summary' => "Rent payable monthly before the 5th through VILA. Deposit of two months, refunded at the end of the lease after the inventory of fixtures. Electricity and water are billed separately at the meter reading. One month's notice is required to leave. No sub-letting.",
            'landlord_signed_at' => $signed,
            'tenant_signed_at' => $signed->addHours(3),
            'status' => 'active',
        ]);
        $lease->forceFill(['created_at' => $signed, 'updated_at' => $signed->addHours(3)])->save();

        // Deposit and the rent of the last months are paid; next month and the current utilities are due.
        $this->invoice($lease, 'security_deposit', 'Security deposit', $lease->security_deposit, $start, 'mtn_momo');
        for ($month = 0; $month <= 3; $month++) {
            $due = $start->addMonths($month)->day(5);
            $this->invoice($lease, 'monthly_rent', $due->format('F Y'), $lease->monthly_rent, $due, $month % 2 ? 'orange_money' : 'mtn_momo');
        }
        $previous = CarbonImmutable::today()->startOfMonth()->subMonth();
        $this->invoice($lease, 'electricity_eneo', $previous->format('F Y'), 12_450, $previous->day(20), 'mtn_momo');
        $this->invoice($lease, 'water_camwater', $previous->format('F Y'), 4_800, $previous->day(20), 'mtn_momo');
        $current = CarbonImmutable::today();
        $this->invoice($lease, 'electricity_eneo', $current->format('F Y'), 14_200, $current->addDays(6), null);
        $this->invoice($lease, 'water_camwater', $current->format('F Y'), 5_100, $current->addDays(6), null);
        $next = $current->startOfMonth()->addMonth()->day(5);
        $this->invoice($lease, 'monthly_rent', $next->format('F Y'), $lease->monthly_rent, $next, null);

        $this->ticket($lease, 'plumbing', 'medium', 'Leaking kitchen tap', 'The kitchen tap drips all night, even when it is fully closed. A small puddle forms under the sink.', 'resolved', 'The plumber replaced the tap cartridge on Saturday morning. Please close the ticket if everything is fine.', 20);
        $this->ticket($lease, 'electrical', 'high', 'Bedroom socket not working', 'The socket next to the bed stopped working after the power cut on Monday. The other sockets work.', 'in_progress', 'Thank you. The electrician will come on Thursday between 9 a.m. and 11 a.m.', 2);

        $conversation = [
            [$landlord, 'Welcome to the studio, Boris. The access code and the meter number are in the lease on VILA.', 40],
            [$tenant, 'Thank you, Madame Mbarga. I am settled in. Can I pay the ENEO bill here as well?', 39],
            [$landlord, 'Yes, I add each bill after the meter reading. You pay it with Mobile Money and the receipt stays in VILA.', 39],
            [$tenant, 'Perfect. I have reported the bedroom socket in the repairs section.', 2],
            [$landlord, 'Seen. The electrician comes on Thursday morning.', 1],
        ];
        foreach ($conversation as $i => [$sender, $content, $daysAgo]) {
            $message = Message::create([
                'sender_id' => $sender->id,
                'receiver_id' => $sender->is($tenant) ? $landlord->id : $tenant->id,
                'property_id' => $studio->id,
                'lease_id' => $lease->id,
                'content' => $content,
                // The landlord's last answer is still unread by the tenant.
                'is_read' => $i < count($conversation) - 1,
            ]);
            $at = now()->subDays($daysAgo)->setTime(9 + $i, 15);
            $message->forceFill(['created_at' => $at, 'updated_at' => $at])->save();
        }

        // Proposed and signed by another landlord, waiting for the tenant.
        $from = CarbonImmutable::today()->startOfMonth()->addMonth();
        Lease::create([
            'lease_code' => 'VILA-LEASE-'.$from->year.'-MK02',
            'property_id' => $apartment->id,
            'tenant_id' => $tenant->id,
            'landlord_id' => $apartment->landlord_id,
            'start_date' => $from,
            'end_date' => $from->addYear()->subDay(),
            'monthly_rent' => $apartment->price,
            'security_deposit' => $apartment->price * 2,
            'payment_due_day' => 10,
            'access_instructions' => 'The keys are handed over by the caretaker, Mr. Nkotto, at the entrance of the building, on presentation of the lease code. Apartment on the second floor, door on the right.',
            'terms_summary' => 'Rent payable monthly before the 10th through VILA. Deposit of two months, refunded at the end of the lease after the inventory of fixtures. Electricity and water are billed separately. One month\'s notice is required to leave.',
            'landlord_signed_at' => now()->subDay(),
            'status' => 'pending_signature',
        ]);

        // A completed and paid visit of the free shop, ready to become a lease.
        $visitor = User::firstWhere('email', 'bello@vila.test');
        $visit = Booking::create([
            'reference_code' => 'VILA-VISIT-0003',
            'property_id' => $shop->id,
            'tenant_id' => $visitor->id,
            'request_type' => 'visit_appointment',
            'visit_date' => today()->subDays(4),
            'visit_time_slot' => '10:00 - 11:00',
            'total_amount' => $shop->visit_fee,
            'status' => 'completed',
        ]);
        if ($shop->visit_fee > 0) {
            $visit->payments()->create([
                'transaction_ref' => 'SIM-'.$visit->reference_code,
                'user_id' => $visitor->id,
                'provider' => 'orange_money',
                'phone_number' => '+237690000000',
                'amount' => $shop->visit_fee,
                'status' => 'paid',
                'paid_at' => now()->subDays(6),
            ]);
        }
    }

    private function invoice(Lease $lease, string $type, string $period, int $amount, CarbonImmutable $due, ?string $provider): void
    {
        $invoice = $lease->invoices()->create([
            'invoice_ref' => 'VILA-INV-'.$due->format('Y').'-'.strtoupper(substr(md5($type.$period), 0, 6)),
            'tenant_id' => $lease->tenant_id,
            'type' => $type,
            'period_label' => $period,
            'amount' => $amount,
            'due_date' => $due,
            'status' => 'unpaid',
        ]);
        if (! $provider) {
            return;
        }

        $paidAt = $due->subDays(2)->setTime(19, 5);
        if ($paidAt->isFuture()) {
            $paidAt = CarbonImmutable::now()->subHours(2);
        }
        $payment = $invoice->payments()->create([
            'transaction_ref' => 'SIM-'.$invoice->invoice_ref,
            'user_id' => $lease->tenant_id,
            'provider' => $provider,
            'phone_number' => $provider === 'mtn_momo' ? '+237670000000' : '+237690000000',
            'amount' => $amount,
            'status' => 'paid',
            'paid_at' => $paidAt,
        ]);
        $invoice->update(['status' => 'paid', 'payment_id' => $payment->id, 'paid_at' => $paidAt]);
    }

    private function ticket(Lease $lease, string $category, string $priority, string $title, string $description, string $status, ?string $response, int $daysAgo): void
    {
        $ticket = $lease->tickets()->create([
            'ticket_code' => 'VILA-TKT-'.strtoupper(substr(md5($title), 0, 6)),
            'property_id' => $lease->property_id,
            'tenant_id' => $lease->tenant_id,
            'landlord_id' => $lease->landlord_id,
            'category' => $category,
            'priority' => $priority,
            'title' => $title,
            'description' => $description,
            'status' => $status,
            'landlord_response' => $response,
            'resolved_at' => $status === 'resolved' ? now()->subDays($daysAgo - 3) : null,
        ]);
        $ticket->forceFill(['created_at' => now()->subDays($daysAgo), 'updated_at' => now()->subDays(max($daysAgo - 3, 0))])->save();
    }
}
