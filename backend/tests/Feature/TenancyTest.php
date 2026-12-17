<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Lease;
use App\Models\Property;
use App\Models\RentInvoice;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Digital leases, rent and utility invoices, repairs and the lease conversation. */
class TenancyTest extends TestCase
{
    use RefreshDatabase;

    protected $seed = true;

    private User $tenant;

    private User $landlord;

    protected function setUp(): void
    {
        parent::setUp();
        $this->tenant = User::firstWhere('email', 'tenant@vila.test');
        $this->landlord = User::firstWhere('email', 'landlord@vila.test');
    }

    private function activeLease(): Lease
    {
        return Lease::where('status', 'active')->firstOrFail();
    }

    private function propose(array $overrides = []): TestResponse
    {
        Sanctum::actingAs($this->landlord);
        // The demo landlord's shop in Akwa has no lease yet.
        $property = Property::where('landlord_id', $this->landlord->id)->firstWhere('listing_type', 'commercial');

        return $this->postJson('/api/leases', $overrides + [
            'property_id' => $property->id,
            'tenant_email' => 'bello@vila.test',
            'start_date' => today()->addDays(3)->toDateString(),
            'end_date' => today()->addYear()->toDateString(),
            'monthly_rent' => 120000,
            'security_deposit' => 240000,
            'payment_due_day' => 5,
            'access_instructions' => 'Keys with the caretaker, gate code 1234.',
        ]);
    }

    private function payInvoice(int $id, bool $approved = true): TestResponse
    {
        $payment = $this->postJson("/api/invoices/$id/payments", ['provider' => 'mtn_momo', 'phone_number' => '670 00 00 00'])
            ->assertCreated()->assertJsonPath('status', 'pending');

        return $this->postJson("/api/payments/{$payment->json('id')}/simulate", ['approved' => $approved]);
    }

    public function test_seeded_tenancy_is_ready_for_the_demonstration(): void
    {
        Sanctum::actingAs($this->tenant);

        $leases = $this->getJson('/api/leases')->assertOk()->assertJsonCount(2);
        $leases->assertJsonPath('0.status', 'active')->assertJsonPath('0.access_unlocked', true)
            ->assertJsonPath('0.is_tenant', true)->assertJsonPath('0.unread_messages', 1)
            ->assertJsonPath('1.status', 'pending_signature');
        $this->assertNotNull($leases->json('0.access_instructions'));
        $this->assertGreaterThan(0, $leases->json('0.balance_due'));

        $statuses = collect($leases->json('0.invoices'))->pluck('status')->unique()->sort()->values()->all();
        $this->assertSame(['paid', 'unpaid'], $statuses);
        $this->assertSame(['in_progress', 'resolved'], collect($leases->json('0.tickets'))->pluck('status')->sort()->values()->all());

        Sanctum::actingAs($this->landlord);
        $this->getJson('/api/leases')->assertOk()->assertJsonCount(1)->assertJsonPath('0.is_tenant', false);

        // The completed visit of the free shop can become a lease for the visitor.
        $visit = Booking::firstWhere('reference_code', 'VILA-VISIT-0003');
        $this->postJson('/api/leases', [
            'property_id' => $visit->property_id, 'booking_id' => $visit->id,
            'start_date' => today()->addWeek()->toDateString(), 'end_date' => today()->addYears(2)->toDateString(),
            'monthly_rent' => $visit->property->price, 'payment_due_day' => 10,
        ])->assertCreated()->assertJsonPath('tenant.name', 'Aissatou Bello');
    }

    public function test_landlord_proposes_and_tenant_signs_a_lease(): void
    {
        $lease = $this->propose()->assertCreated()
            ->assertJsonPath('status', 'pending_signature')->assertJsonPath('tenant.name', 'Aissatou Bello')
            ->assertJsonPath('monthly_rent', 120000)->assertJsonCount(0, 'invoices');
        $this->assertMatchesRegularExpression('/^VILA-LEASE-\d{4}-[A-Z0-9]{4}$/', $lease->json('lease_code'));
        $this->assertNotNull($lease->json('landlord_signed_at'));
        $id = $lease->json('id');

        // Only the tenant signs, and the instructions stay hidden until a payment.
        $this->postJson("/api/leases/$id/sign")->assertForbidden();
        Sanctum::actingAs(User::firstWhere('email', 'bello@vila.test'));
        $this->getJson("/api/leases/$id")->assertJsonPath('access_instructions', null);

        $signed = $this->postJson("/api/leases/$id/sign")->assertOk()
            ->assertJsonPath('status', 'active')->assertJsonPath('access_unlocked', false)
            ->assertJsonPath('access_instructions', null)->assertJsonPath('balance_due', 360000);
        $this->assertEqualsCanonicalizing(['security_deposit', 'monthly_rent'], collect($signed->json('invoices'))->pluck('type')->all());
        $this->postJson("/api/leases/$id/sign")->assertJsonValidationErrors('lease');

        $deposit = collect($signed->json('invoices'))->firstWhere('type', 'security_deposit');
        $this->payInvoice($deposit['id'])->assertOk()->assertJsonPath('status', 'paid');
        $this->getJson("/api/leases/$id")->assertJsonPath('access_unlocked', true)
            ->assertJsonPath('access_instructions', 'Keys with the caretaker, gate code 1234.')
            ->assertJsonPath('balance_due', 120000);
    }

    public function test_lease_proposals_are_checked(): void
    {
        $this->propose(['tenant_email' => 'nobody@vila.test'])->assertJsonValidationErrors('tenant_email');
        $this->propose(['tenant_email' => 'fotso@vila.test'])->assertJsonValidationErrors('tenant_email');
        $this->propose(['payment_due_day' => 31])->assertJsonValidationErrors('payment_due_day');
        $this->propose(['end_date' => today()->toDateString()])->assertJsonValidationErrors('end_date');

        // A property that is already leased, a short stay, or another landlord's property.
        $this->propose(['property_id' => $this->activeLease()->property_id])->assertJsonValidationErrors('property_id');
        $stay = Property::where('landlord_id', $this->landlord->id)->firstWhere('listing_type', 'short_stay');
        $this->propose(['property_id' => $stay->id])->assertJsonValidationErrors('property_id');
        $other = Property::where('landlord_id', '!=', $this->landlord->id)->firstWhere('listing_type', 'long_term');
        $this->propose(['property_id' => $other->id])->assertJsonValidationErrors('property_id');

        Sanctum::actingAs($this->tenant);
        $this->postJson('/api/leases', [])->assertForbidden();
    }

    public function test_a_confirmed_visit_becomes_a_lease_for_the_visitor(): void
    {
        $visit = Booking::where('request_type', 'visit_appointment')->where('status', 'confirmed')->firstOrFail();
        // The seeded visit concerns the studio that is already leased: free it first.
        Lease::where('property_id', $visit->property_id)->update(['status' => 'ended']);
        $owner = $visit->property->landlord;
        Sanctum::actingAs($owner);

        $this->postJson('/api/leases', [
            'property_id' => $visit->property_id,
            'booking_id' => $visit->id,
            'start_date' => today()->addWeek()->toDateString(),
            'end_date' => today()->addYear()->toDateString(),
            'monthly_rent' => $visit->property->price,
            'payment_due_day' => 1,
        ])->assertCreated()->assertJsonPath('tenant.name', $visit->tenant->name)
            ->assertJsonPath('booking_reference', $visit->reference_code);

        $pending = Booking::where('request_type', 'visit_appointment')->where('status', 'pending')->firstOrFail();
        Sanctum::actingAs($pending->property->landlord);
        $this->postJson('/api/leases', [
            'property_id' => $pending->property_id, 'booking_id' => $pending->id,
            'start_date' => today()->addWeek()->toDateString(), 'end_date' => today()->addYear()->toDateString(),
            'monthly_rent' => 50000, 'payment_due_day' => 1,
        ])->assertJsonValidationErrors('booking_id');
    }

    public function test_tenant_pays_a_utility_invoice_with_mobile_money(): void
    {
        $invoice = RentInvoice::where('status', 'unpaid')->where('type', 'electricity_eneo')->firstOrFail();
        Sanctum::actingAs($this->tenant);

        // A declined payment leaves the invoice unpaid and may be retried.
        $this->payInvoice($invoice->id, false)->assertJsonPath('status', 'failed');
        $this->getJson("/api/invoices/$invoice->id")->assertJsonPath('status', 'unpaid');

        $payment = $this->payInvoice($invoice->id)->assertOk()->assertJsonPath('status', 'paid')
            ->assertJsonPath('amount', $invoice->amount);
        $this->getJson("/api/invoices/$invoice->id")->assertOk()->assertJsonPath('status', 'paid')
            ->assertJsonPath('payment.transaction_ref', $payment->json('transaction_ref'))
            ->assertJsonPath('payment.phone_number', '+237670000000')
            ->assertJsonPath('lease.property.neighborhood', 'Ndogbong');

        $this->postJson("/api/invoices/$invoice->id/payments", ['provider' => 'mtn_momo', 'phone_number' => '670000000'])
            ->assertJsonValidationErrors('invoice');
        $this->postJson("/api/invoices/$invoice->id/payments", ['provider' => 'orange_money', 'phone_number' => '670000000'])
            ->assertJsonValidationErrors('phone_number');

        // The landlord sees the receipt without the payer's number; others see nothing.
        Sanctum::actingAs($this->landlord);
        $this->getJson("/api/invoices/$invoice->id")->assertOk()->assertJsonPath('payment.phone_number', null)
            ->assertJsonMissingPath('payments');
        $this->postJson("/api/invoices/$invoice->id/payments", ['provider' => 'mtn_momo', 'phone_number' => '670000000'])->assertForbidden();
        Sanctum::actingAs(User::firstWhere('email', 'bello@vila.test'));
        $this->getJson("/api/invoices/$invoice->id")->assertForbidden();
    }

    public function test_an_unsigned_lease_cannot_be_paid(): void
    {
        $id = $this->propose()->json('id');
        $lease = Lease::find($id);
        $invoice = $lease->invoices()->create([
            'invoice_ref' => RentInvoice::newReference(), 'tenant_id' => $lease->tenant_id, 'type' => 'monthly_rent',
            'period_label' => 'January 2027', 'amount' => 120000, 'due_date' => today(), 'status' => 'unpaid',
        ]);

        Sanctum::actingAs($lease->tenant);
        $this->postJson("/api/invoices/$invoice->id/payments", ['provider' => 'mtn_momo', 'phone_number' => '670000000'])
            ->assertJsonValidationErrors('invoice');
    }

    public function test_landlord_issues_the_next_rent_and_utility_bills(): void
    {
        $lease = $this->activeLease();
        $lastDue = $lease->invoices()->where('type', 'monthly_rent')->reorder('due_date', 'desc')->value('due_date');
        $expected = $lastDue->copy()->startOfMonth()->addMonthNoOverflow()->day($lease->payment_due_day);
        Sanctum::actingAs($this->landlord);

        $this->postJson("/api/leases/$lease->id/invoices", ['type' => 'monthly_rent', 'amount' => 1])->assertCreated()
            ->assertJsonPath('amount', $lease->monthly_rent)->assertJsonPath('period_label', $expected->format('F Y'))
            ->assertJsonPath('due_date', $expected->toDateString())->assertJsonPath('status', 'unpaid');

        $this->postJson("/api/leases/$lease->id/invoices", ['type' => 'water_camwater'])
            ->assertJsonValidationErrors(['amount', 'period_label', 'due_date']);
        $this->postJson("/api/leases/$lease->id/invoices", ['type' => 'gas'])->assertJsonValidationErrors('type');
        $this->postJson("/api/leases/$lease->id/invoices", [
            'type' => 'water_camwater', 'amount' => 6200, 'period_label' => 'Late reading', 'due_date' => today()->subDay()->toDateString(),
        ])->assertCreated()->assertJsonPath('status', 'overdue');

        Sanctum::actingAs($this->tenant);
        $this->postJson("/api/leases/$lease->id/invoices", ['type' => 'monthly_rent'])->assertForbidden();
        Sanctum::actingAs(User::firstWhere('email', 'fotso@vila.test'));
        $this->postJson("/api/leases/$lease->id/invoices", ['type' => 'monthly_rent'])->assertForbidden();
    }

    public function test_maintenance_ticket_is_reported_followed_and_closed(): void
    {
        Storage::fake('public');
        $lease = $this->activeLease();
        Sanctum::actingAs($this->tenant);

        $ticket = $this->post("/api/leases/$lease->id/tickets", [
            'category' => 'security_lock',
            'priority' => 'high',
            'title' => 'Front door lock is stuck',
            'description' => 'The key turns but the bolt does not move.',
            'photo' => UploadedFile::fake()->create('lock.jpg', 50, 'image/jpeg'),
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('status', 'open');
        $this->assertMatchesRegularExpression('/^VILA-TKT-[A-Z0-9]{6}$/', $ticket->json('ticket_code'));
        Storage::disk('public')->assertExists(str_replace('/api/media/', '', $ticket->json('photo_url')));
        $id = $ticket->json('id');

        $this->postJson("/api/leases/$lease->id/tickets", ['category' => 'roof'])->assertJsonValidationErrors(['category', 'priority', 'title', 'description']);
        $this->patchJson("/api/tickets/$id", ['status' => 'in_progress'])->assertJsonValidationErrors('status');
        $this->patchJson("/api/tickets/$id", ['status' => 'closed'])->assertJsonValidationErrors('status');

        Sanctum::actingAs($this->landlord);
        $this->postJson("/api/leases/$lease->id/tickets", [])->assertForbidden();
        $this->patchJson("/api/tickets/$id", ['status' => 'in_progress', 'landlord_response' => 'The locksmith comes tomorrow.'])
            ->assertOk()->assertJsonPath('status', 'in_progress')->assertJsonPath('resolved_at', null);
        $this->patchJson("/api/tickets/$id", ['status' => 'resolved'])->assertOk()->assertJsonPath('status', 'resolved');

        Sanctum::actingAs($this->tenant);
        $this->patchJson("/api/tickets/$id", ['status' => 'closed', 'landlord_response' => 'x'])->assertJsonValidationErrors('landlord_response');
        $this->patchJson("/api/tickets/$id", ['status' => 'closed'])->assertOk()->assertJsonPath('status', 'closed');
        $this->assertNotNull($this->getJson("/api/leases/$lease->id")->json('tickets.0.resolved_at'));

        Sanctum::actingAs(User::firstWhere('email', 'bello@vila.test'));
        $this->patchJson("/api/tickets/$id", ['status' => 'closed'])->assertForbidden();
    }

    public function test_lease_conversation_is_private_and_tracks_reading(): void
    {
        $lease = $this->activeLease();
        Sanctum::actingAs($this->tenant);

        $this->getJson("/api/leases/$lease->id")->assertJsonPath('unread_messages', 1);
        $this->getJson("/api/leases/$lease->id/messages")->assertOk()->assertJsonCount(5)
            ->assertJsonPath('0.is_mine', false)->assertJsonPath('0.sender_name', 'Sandrine Mbarga');
        $this->getJson("/api/leases/$lease->id")->assertJsonPath('unread_messages', 0);

        $this->postJson("/api/leases/$lease->id/messages", ['content' => ''])->assertJsonValidationErrors('content');
        $this->postJson("/api/leases/$lease->id/messages", ['content' => 'Thursday is fine for me.'])->assertCreated()
            ->assertJsonPath('is_mine', true)->assertJsonPath('is_read', false);

        Sanctum::actingAs($this->landlord);
        $this->getJson("/api/leases/$lease->id")->assertJsonPath('unread_messages', 1);
        $this->getJson("/api/leases/$lease->id/messages")->assertJsonPath('5.content', 'Thursday is fine for me.')
            ->assertJsonPath('5.is_mine', false);

        foreach (['bello@vila.test', 'admin@vila.test'] as $email) {
            Sanctum::actingAs(User::firstWhere('email', $email));
            $this->getJson("/api/leases/$lease->id/messages")->assertForbidden();
            $this->postJson("/api/leases/$lease->id/messages", ['content' => 'Hello'])->assertForbidden();
        }
    }

    public function test_open_conversation_only_fetches_newer_messages(): void
    {
        $lease = $this->activeLease();
        Sanctum::actingAs($this->tenant);
        $lastId = collect($this->getJson("/api/leases/$lease->id/messages")->json())->last()['id'];

        $this->getJson("/api/leases/$lease->id/messages?after_id=$lastId")->assertOk()->assertExactJson([]);
        $this->getJson("/api/leases/$lease->id/messages?after_id=abc")->assertJsonValidationErrors('after_id');

        Sanctum::actingAs($this->landlord);
        $newId = $this->postJson("/api/leases/$lease->id/messages", ['content' => 'The plumber comes at 10.'])->json('id');

        Sanctum::actingAs($this->tenant);
        $this->getJson("/api/leases/$lease->id/messages?after_id=$lastId")->assertJsonCount(1)
            ->assertJsonPath('0.id', $newId)->assertJsonPath('0.is_mine', false);
        // Fetched while the conversation is open, so it is already read.
        $this->getJson("/api/leases/$lease->id")->assertJsonPath('unread_messages', 0);
    }

    public function test_unread_counters_follow_the_conversation(): void
    {
        $lease = $this->activeLease();
        Sanctum::actingAs($this->tenant);
        $this->getJson('/api/messages/unread')->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('leases', [(string) $lease->id => 1]);

        $this->getJson("/api/leases/$lease->id/messages");
        $this->getJson('/api/messages/unread')->assertJsonPath('total', 0)->assertJsonPath('leases', []);

        Sanctum::actingAs($this->landlord);
        $this->getJson('/api/messages/unread')->assertJsonPath('total', 0);
        $this->postJson("/api/leases/$lease->id/messages", ['content' => 'Did the electrician come?']);
        $this->postJson("/api/leases/$lease->id/messages", ['content' => 'Please tell me.']);

        Sanctum::actingAs($this->tenant);
        $this->getJson('/api/messages/unread')->assertJsonPath('total', 2)->assertJsonPath("leases.$lease->id", 2);
        Sanctum::actingAs(User::firstWhere('email', 'bello@vila.test'));
        $this->getJson('/api/messages/unread')->assertJsonPath('total', 0);
    }

    public function test_notice_renewal_and_end_of_a_lease(): void
    {
        $lease = $this->activeLease();
        Sanctum::actingAs($this->tenant);

        $this->postJson("/api/leases/$lease->id/renewal", ['months' => 12])->assertOk();
        $this->postJson("/api/leases/$lease->id/renewal", ['months' => 0])->assertJsonValidationErrors('months');
        $this->postJson("/api/leases/$lease->id/notice", ['message' => 'I am moving to Yaounde.'])->assertOk()
            ->assertJsonPath('status', 'notice_given');
        $this->postJson("/api/leases/$lease->id/notice")->assertJsonValidationErrors('lease');
        $this->postJson("/api/leases/$lease->id/end")->assertForbidden();

        $messages = collect($this->getJson("/api/leases/$lease->id/messages")->json())->pluck('content');
        $this->assertStringStartsWith('Renewal request: I would like to extend the lease by 12 months', $messages[5]);
        $this->assertStringContainsString('I am moving to Yaounde.', $messages[6]);

        Sanctum::actingAs($this->landlord);
        $this->postJson("/api/leases/$lease->id/end")->assertOk()->assertJsonPath('status', 'ended')
            ->assertJsonPath('access_unlocked', false);
        $this->postJson("/api/leases/$lease->id/invoices", ['type' => 'monthly_rent'])->assertJsonValidationErrors('lease');

        // Once ended, the property can be leased again.
        $this->propose(['property_id' => $lease->property_id])->assertCreated();
    }
}
