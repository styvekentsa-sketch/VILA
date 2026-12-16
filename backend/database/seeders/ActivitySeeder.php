<?php

namespace Database\Seeders;

use App\Models\Booking;
use App\Models\Message;
use App\Models\Property;
use App\Models\PropertyComment;
use App\Models\PropertyInteraction;
use App\Models\User;
use Illuminate\Database\Seeder;

/** Bookings, visits, payments, likes, comments and messages for the demo accounts. */
class ActivitySeeder extends Seeder
{
    public function run(): void
    {
        $tenants = User::where('role', 'tenant')->orderBy('id')->get();
        $properties = Property::approved()->orderBy('id')->get();
        $stays = $properties->where('listing_type', 'short_stay')->values();
        $visits = $properties->where('listing_type', 'long_term')->values();

        $this->stay('VILA-STAY-0001', $stays[0], $tenants[0], -12, 3, 'completed', 'mtn_momo');
        $this->stay('VILA-STAY-0002', $stays[1], $tenants[1], 5, 2, 'confirmed', 'orange_money');
        $this->stay('VILA-STAY-0003', $stays[2], $tenants[0], 14, 4, 'pending', null);

        $this->visit('VILA-VISIT-0001', $visits[1], $tenants[2], 3, '10:00 - 11:00', 'confirmed', 'mtn_momo');
        $this->visit('VILA-VISIT-0002', $visits[0], $tenants[1], 6, '15:00 - 16:00', 'pending', null);

        foreach ($properties as $p => $property) {
            foreach ($tenants as $t => $tenant) {
                if (($p + $t) % 3 !== 2) {
                    PropertyInteraction::create([
                        'user_id' => $tenant->id,
                        'property_id' => $property->id,
                        'liked' => true,
                        'bookmarked' => ($p + $t) % 3 === 0,
                    ]);
                }
            }
        }

        $comments = [
            'Is the generator included in the price?',
            'The video really helps, I can see the size of the rooms.',
            'Is it still available for next month?',
            'How far is it from the main road?',
        ];
        foreach ($comments as $i => $content) {
            PropertyComment::create([
                'user_id' => $tenants[$i % $tenants->count()]->id,
                'property_id' => $properties[$i]->id,
                'content' => $content,
            ]);
        }

        $property = $visits[0];
        $ask = ['sender_id' => $tenants[1]->id, 'receiver_id' => $property->landlord_id, 'property_id' => $property->id];
        $reply = ['sender_id' => $property->landlord_id, 'receiver_id' => $tenants[1]->id, 'property_id' => $property->id];
        Message::create($ask + ['content' => 'Good morning, can I visit the villa this week?', 'is_read' => true]);
        Message::create($reply + ['content' => 'Good morning. Yes, please choose a time slot on the listing.', 'is_read' => false]);
    }

    private function stay(string $ref, Property $property, User $tenant, int $startsIn, int $nights, string $status, ?string $provider): void
    {
        $this->save([
            'reference_code' => $ref,
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'request_type' => 'short_stay_booking',
            'check_in_date' => today()->addDays($startsIn),
            'check_out_date' => today()->addDays($startsIn + $nights),
            'total_amount' => $property->price * $nights,
            'status' => $status,
        ], $provider);
    }

    private function visit(string $ref, Property $property, User $tenant, int $inDays, string $slot, string $status, ?string $provider): void
    {
        $this->save([
            'reference_code' => $ref,
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'request_type' => 'visit_appointment',
            'visit_date' => today()->addDays($inDays),
            'visit_time_slot' => $slot,
            'total_amount' => $property->visit_fee,
            'status' => $status,
        ], $provider);
    }

    /** A confirmed or completed request has a paid payment; a pending one has none yet. */
    private function save(array $attributes, ?string $provider): void
    {
        $booking = Booking::create($attributes);

        if ($provider) {
            $booking->payments()->create([
                'transaction_ref' => 'SIM-'.$booking->reference_code,
                'user_id' => $booking->tenant_id,
                'provider' => $provider,
                'phone_number' => $provider === 'mtn_momo' ? '+237670000000' : '+237690000000',
                'amount' => $booking->total_amount,
                'status' => 'paid',
                'paid_at' => now(),
            ]);
        }
    }
}
