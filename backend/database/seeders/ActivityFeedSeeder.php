<?php

namespace Database\Seeders;

use App\Models\Activity;
use App\Models\Booking;
use App\Models\Lease;
use App\Models\MaintenanceTicket;
use App\Models\Payment;
use App\Models\Property;
use App\Models\PropertyComment;
use App\Models\PropertyInteraction;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

/**
 * Fills the Activity page of the demo accounts from what the other seeders
 * created, as if each event had been recorded when it happened. The most
 * recent ones are left unread, so the badge of the navigation shows them.
 */
class ActivityFeedSeeder extends Seeder
{
    private array $rows = [];

    public function run(): void
    {
        $now = now();
        $at = fn (?Carbon $time, int $hoursAgo) => $time && $time->lt($now->copy()->subMinute()) ? $time : $now->copy()->subHours($hoursAgo);

        foreach (PropertyComment::with('property')->orderBy('id')->get() as $i => $comment) {
            $this->add($comment->property->landlord_id, 'comment', $comment->user_id, $comment->property, '/properties/'.$comment->property_id.'#comments', $at($comment->created_at, 2 + $i * 7), $comment->content);
        }

        foreach (PropertyInteraction::with('property')->orderBy('id')->get() as $i => $interaction) {
            if ($interaction->liked) {
                $this->add($interaction->property->landlord_id, 'like', $interaction->user_id, $interaction->property, '/properties/'.$interaction->property_id, $now->copy()->subHours(5 + $i * 9));
            }
            if ($interaction->bookmarked) {
                $this->add($interaction->property->landlord_id, 'save', $interaction->user_id, $interaction->property, '/properties/'.$interaction->property_id, $now->copy()->subHours(6 + $i * 11));
            }
        }

        foreach (Booking::with('property')->orderBy('id')->get() as $i => $booking) {
            $this->add($booking->property->landlord_id, $booking->isStay() ? 'booking_request' : 'visit_request', $booking->tenant_id, $booking->property, '/bookings/'.$booking->id, $at($booking->created_at, 30 + $i * 20), null, $booking->total_amount ?: null);
        }

        foreach (Payment::where('status', 'paid')->with(['booking.property', 'invoice.lease.property'])->get() as $i => $payment) {
            $when = $at($payment->paid_at, 20 + $i * 15);
            if ($payment->booking) {
                $this->add($payment->booking->property->landlord_id, 'booking_paid', $payment->booking->tenant_id, $payment->booking->property, '/bookings/'.$payment->booking_id, $when, null, $payment->amount);
            } elseif ($lease = $payment->invoice?->lease) {
                $this->add($lease->landlord_id, 'invoice_paid', $lease->tenant_id, $lease->property, '/tenancy/'.$lease->id.'?tab=bills', $when, $payment->invoice->period_label, $payment->amount);
            }
        }

        foreach (Lease::with('property')->get() as $lease) {
            if ($lease->tenant_signed_at) {
                $this->add($lease->landlord_id, 'lease_signed', $lease->tenant_id, $lease->property, '/tenancy/'.$lease->id, $at($lease->tenant_signed_at, 300), $lease->lease_code);
            } else {
                $this->add($lease->tenant_id, 'lease_offered', $lease->landlord_id, $lease->property, '/tenancy/'.$lease->id, $at($lease->created_at, 26), $lease->lease_code, $lease->monthly_rent);
            }
        }

        foreach (MaintenanceTicket::with('lease.property')->get() as $i => $ticket) {
            $this->add($ticket->landlord_id, 'repair_reported', $ticket->tenant_id, $ticket->lease->property, '/tenancy/'.$ticket->lease_id.'?tab=repairs', $at($ticket->created_at, 48 + $i * 24), $ticket->title);
        }

        foreach (Property::where('status', 'approved')->get() as $i => $property) {
            $this->add($property->landlord_id, 'listing_approved', null, $property, '/properties/'.$property->id, $now->copy()->subDays(20 + $i));
        }
        foreach (Property::where('status', 'pending')->get() as $property) {
            User::where('role', 'admin')->each(fn (User $admin) => $this->add($admin->id, 'listing_pending', $property->landlord_id, $property, '/admin', $now->copy()->subHours(3)));
        }

        // Saved oldest first, so the order of the ids follows time as in real use.
        foreach (collect($this->rows)->sortBy(fn ($row) => $row['created_at']->getTimestamp())->chunk(100) as $chunk) {
            Activity::insert($chunk->values()->all());
        }

        // Read what is older than two days; the last day is still "new" for the badge.
        Activity::where('created_at', '<', $now->copy()->subDays(2))->update(['read_at' => $now->copy()->subDays(2)]);
        User::query()->update(['activity_seen_at' => $now->copy()->subDay()]);
    }

    private function add(int $to, string $type, ?int $actor, Property $property, string $link, Carbon $when, ?string $excerpt = null, ?int $amount = null): void
    {
        if ($to === $actor) {
            return;
        }
        $this->rows[] = [
            'user_id' => $to, 'actor_id' => $actor, 'type' => $type, 'property_id' => $property->id,
            'excerpt' => $excerpt, 'amount' => $amount, 'link' => $link, 'read_at' => null, 'created_at' => $when, 'updated_at' => $when,
        ];
    }
}
