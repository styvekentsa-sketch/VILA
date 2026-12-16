<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Property;
use App\Models\PropertyInteraction;
use App\Models\PropertyMedia;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DatabaseAndFeedTest extends TestCase
{
    use RefreshDatabase;

    protected $seed = true;

    public function test_seeded_bookings_are_consistent_with_their_property_and_payment(): void
    {
        $this->assertSame(6, Booking::count());

        foreach (Booking::with(['property', 'payments'])->get() as $booking) {
            $isStay = $booking->request_type === 'short_stay_booking';
            $this->assertSame($isStay, $booking->property->listing_type === 'short_stay');

            $expected = $isStay
                ? $booking->property->price * $booking->check_in_date->diffInDays($booking->check_out_date)
                : $booking->property->visit_fee;
            $this->assertEquals($expected, $booking->total_amount);

            $paid = $booking->payments->where('status', 'paid')->sum('amount');
            $this->assertSame($booking->status === 'pending' ? 0 : $booking->total_amount, $paid);
        }
    }

    public function test_every_seeded_media_file_exists_locally(): void
    {
        foreach (PropertyMedia::all() as $media) {
            Storage::disk('public')->assertExists([$media->file_path, $media->thumbnail_path]);
        }
    }

    public function test_feed_returns_only_approved_listings_and_hides_private_landlord_data(): void
    {
        $response = $this->getJson('/api/properties')->assertOk()->assertJsonPath('total', 9);

        $this->assertNotContains('pending', array_column($response->json('data'), 'status'));
        $this->assertArrayNotHasKey('email', $response->json('data.0.landlord'));
        $this->assertArrayNotHasKey('phone', $response->json('data.0.landlord'));
    }

    public function test_feed_can_be_filtered_by_listing_type(): void
    {
        $this->getJson('/api/properties?listing_type=short_stay')->assertOk()->assertJsonPath('total', 3);
        $this->getJson('/api/properties?listing_type=unknown')->assertUnprocessable();
    }

    public function test_video_supports_range_requests(): void
    {
        $this->get('/api/media/demo/akwa-studio.mp4', ['Range' => 'bytes=0-99'])
            ->assertStatus(206)
            ->assertHeader('Content-Length', '100')
            ->assertHeader('Content-Type', 'video/mp4');
    }

    public function test_media_route_cannot_leave_the_public_disk(): void
    {
        $this->get('/api/media/../../../.env')->assertNotFound();
        $this->get('/api/media/..%2F..%2F..%2F.env')->assertNotFound();
    }

    public function test_a_user_has_a_single_interaction_row_per_property(): void
    {
        $existing = PropertyInteraction::first();

        $this->expectException(QueryException::class);
        PropertyInteraction::create($existing->only('user_id', 'property_id'));
    }

    public function test_role_and_status_cannot_be_mass_assigned(): void
    {
        $this->assertNull((new User(['name' => 'X', 'role' => 'admin']))->role);
        $this->assertNull((new Property(['title' => 'X', 'status' => 'approved']))->status);
    }
}
