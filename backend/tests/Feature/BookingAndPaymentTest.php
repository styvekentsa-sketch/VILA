<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Property;
use App\Models\User;
use App\Services\Payments\MobileMoneyGateway;
use App\Services\Payments\SimulatedGateway;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BookingAndPaymentTest extends TestCase
{
    use RefreshDatabase;

    protected $seed = true;

    private Property $stay;

    protected function setUp(): void
    {
        parent::setUp();
        $this->stay = Property::firstWhere('listing_type', 'short_stay');
        Sanctum::actingAs(User::firstWhere('email', 'tenant@vila.test'));
    }

    private function bookStay(int $from = 30, int $to = 33): TestResponse
    {
        return $this->postJson("/api/properties/{$this->stay->id}/bookings", [
            'check_in_date' => today()->addDays($from)->toDateString(),
            'check_out_date' => today()->addDays($to)->toDateString(),
            'total_amount' => 1, // must be ignored
        ]);
    }

    private function bookVisit(Property $property, string $slot = '10:00 - 11:00'): TestResponse
    {
        return $this->postJson("/api/properties/{$property->id}/bookings", [
            'visit_date' => today()->addDays(20)->toDateString(),
            'visit_time_slot' => $slot,
        ]);
    }

    private function pay(int $bookingId, string $provider = 'mtn_momo', string $phone = '670 00 00 00'): TestResponse
    {
        return $this->postJson("/api/bookings/$bookingId/payments", ['provider' => $provider, 'phone_number' => $phone]);
    }

    private function answer(int $paymentId, bool $approved): TestResponse
    {
        return $this->postJson("/api/payments/$paymentId/simulate", ['approved' => $approved]);
    }

    public function test_stay_total_is_calculated_by_the_server(): void
    {
        $this->bookStay()->assertCreated()
            ->assertJsonPath('request_type', 'short_stay_booking')->assertJsonPath('nights', 3)
            ->assertJsonPath('total_amount', $this->stay->price * 3)->assertJsonPath('status', 'pending');
    }

    public function test_lists_show_requests_made_and_received(): void
    {
        $id = $this->bookStay()->json('id');
        $this->getJson('/api/bookings')->assertOk()->assertJsonPath('0.id', $id)->assertJsonPath('0.is_mine', true);

        Sanctum::actingAs($this->stay->landlord);
        $this->getJson('/api/landlord/bookings')->assertOk()->assertJsonPath('0.id', $id)
            ->assertJsonPath('0.is_mine', false)->assertJsonMissingPath('0.payments');
    }

    public function test_overlapping_stays_are_refused_but_consecutive_ones_are_allowed(): void
    {
        $this->bookStay(30, 33)->assertCreated();
        $this->bookStay(32, 35)->assertJsonValidationErrors('check_in_date');
        $this->bookStay(31, 32)->assertJsonValidationErrors('check_in_date');
        $this->bookStay(33, 35)->assertCreated();
        $this->bookStay(28, 30)->assertCreated();
    }

    public function test_invalid_dates_are_refused(): void
    {
        $this->bookStay(-1, 2)->assertJsonValidationErrors('check_in_date');
        $this->bookStay(5, 5)->assertJsonValidationErrors('check_out_date');
        $this->bookStay(5, 200)->assertJsonValidationErrors('check_out_date');
    }

    public function test_an_unpaid_request_releases_its_dates_after_the_delay(): void
    {
        $first = $this->bookStay()->json('id');
        $this->travel(31)->minutes();
        $this->bookStay()->assertCreated();

        // The first request can no longer be paid: its dates are held by another one.
        $this->pay($first)->assertJsonValidationErrors('booking');
    }

    public function test_visit_uses_the_fee_and_a_slot_is_given_once(): void
    {
        $property = Property::approved()->where('visit_fee', '>', 0)->first();

        $this->bookVisit($property)->assertCreated()
            ->assertJsonPath('request_type', 'visit_appointment')->assertJsonPath('total_amount', $property->visit_fee);
        $this->bookVisit($property)->assertJsonValidationErrors('visit_time_slot');
        $this->bookVisit($property, '03:00 - 04:00')->assertJsonValidationErrors('visit_time_slot');
    }

    public function test_free_visit_is_confirmed_by_the_landlord_not_by_payment(): void
    {
        $property = Property::approved()->firstWhere('listing_type', 'long_term');
        $property->update(['visit_fee' => 0]);
        $id = $this->bookVisit($property)->json('id');

        $this->pay($id)->assertJsonValidationErrors('booking');
        $this->postJson("/api/bookings/$id/confirm")->assertForbidden();

        Sanctum::actingAs($property->landlord);
        $this->postJson("/api/bookings/$id/confirm")->assertOk()->assertJsonPath('status', 'confirmed');
    }

    public function test_landlord_cannot_confirm_a_request_that_must_be_paid(): void
    {
        $id = $this->bookStay()->json('id');

        Sanctum::actingAs($this->stay->landlord);
        $this->postJson("/api/bookings/$id/confirm")->assertJsonValidationErrors('booking');
    }

    public function test_approved_payment_confirms_the_booking_and_shares_contacts(): void
    {
        $id = $this->bookStay()->assertJsonPath('landlord.phone', null)->json('id');
        $payment = $this->pay($id)->assertCreated()->assertJsonPath('status', 'pending')
            ->assertJsonPath('amount', $this->stay->price * 3)->assertJsonPath('phone_number', '+237670000000');
        $this->assertMatchesRegularExpression('/^MTN-\d{8}-[A-Z0-9]{8}$/', $payment->json('transaction_ref'));

        $this->answer($payment->json('id'), true)->assertOk()->assertJsonPath('status', 'paid');
        $this->getJson("/api/payments/{$payment->json('id')}")->assertJsonPath('status', 'paid');
        $this->getJson("/api/bookings/$id")->assertJsonPath('status', 'confirmed')
            ->assertJsonPath('landlord.phone', $this->stay->landlord->phone);

        // A repeated or contradictory answer changes nothing, and nothing is left to pay.
        $this->answer($payment->json('id'), false)->assertJsonPath('status', 'paid');
        $this->pay($id)->assertJsonValidationErrors('booking');
        $this->postJson("/api/bookings/$id/cancel")->assertUnprocessable();
    }

    public function test_declined_payment_can_be_retried_with_the_other_operator(): void
    {
        $id = $this->bookStay()->json('id');
        $this->answer($this->pay($id)->json('id'), false)->assertJsonPath('status', 'failed');

        $retry = $this->pay($id, 'orange_money', '+237 690 00 00 00')->assertCreated();
        $this->assertStringStartsWith('ORA-', $retry->json('transaction_ref'));
        $this->answer($retry->json('id'), true)->assertJsonPath('status', 'paid');
        $this->assertSame('confirmed', Booking::find($id)->status);
    }

    public function test_a_new_attempt_replaces_the_previous_one(): void
    {
        $id = $this->bookStay()->json('id');
        $first = $this->pay($id)->json('id');
        $this->pay($id);

        $this->answer($first, true)->assertJsonPath('status', 'failed');
        $this->assertSame('pending', Booking::find($id)->status);
    }

    public function test_the_number_must_belong_to_the_operator(): void
    {
        $id = $this->bookStay()->json('id');

        $this->pay($id, 'mtn_momo', '690000000')->assertJsonValidationErrors('phone_number');
        $this->pay($id, 'orange_money', '670000000')->assertJsonValidationErrors('phone_number');
        $this->pay($id, 'mtn_momo', '12345')->assertJsonValidationErrors('phone_number');
    }

    public function test_bookings_and_payments_are_private(): void
    {
        $id = $this->bookStay()->json('id');
        $payment = $this->pay($id)->json('id');

        Sanctum::actingAs(User::firstWhere('email', 'bello@vila.test'));
        $this->getJson("/api/bookings/$id")->assertForbidden();
        $this->pay($id)->assertForbidden();
        $this->getJson("/api/payments/$payment")->assertForbidden();
        $this->answer($payment, true)->assertForbidden();

        Sanctum::actingAs($this->stay->landlord);
        $this->getJson("/api/bookings/$id")->assertOk()->assertJsonMissingPath('payments');
    }

    public function test_simulation_is_disabled_with_a_real_driver(): void
    {
        $payment = $this->pay($this->bookStay()->json('id'))->json('id');

        config(['vila.payments.driver' => 'campay']);
        $this->app->bind(MobileMoneyGateway::class, SimulatedGateway::class); // stands for the future driver
        $this->answer($payment, true)->assertNotFound();
    }

    public function test_landlord_cannot_book_their_own_property(): void
    {
        Sanctum::actingAs($this->stay->landlord);
        $this->bookStay()->assertJsonValidationErrors('booking');
    }
}
