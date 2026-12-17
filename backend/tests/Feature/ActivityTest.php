<?php

namespace Tests\Feature;

use App\Models\Activity;
use App\Models\Lease;
use App\Models\Property;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ActivityTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function user(string $email): User
    {
        return User::firstWhere('email', $email);
    }

    /** An approved property of Sandrine Mbarga that has no lease in progress. */
    private function listing(): Property
    {
        return Property::approved()->where('landlord_id', $this->user('landlord@vila.test')->id)->orderBy('id')->firstOrFail();
    }

    public function test_the_landlord_is_told_about_a_comment_on_the_listing(): void
    {
        $landlord = $this->user('landlord@vila.test');
        $tenant = $this->user('bello@vila.test');
        $property = $this->listing();

        Sanctum::actingAs($landlord);
        $before = $this->getJson('/api/messages/unread')->assertOk()->json('activity');

        Sanctum::actingAs($tenant);
        $this->postJson("/api/properties/$property->id/comments", ['content' => 'Is the water supply constant in this area?'])->assertCreated();

        Sanctum::actingAs($landlord);
        $this->getJson('/api/messages/unread')->assertJsonPath('activity', $before + 1);
        $this->getJson('/api/activity')->assertOk()
            ->assertJsonPath('data.0.type', 'comment')
            ->assertJsonPath('data.0.actor.name', $tenant->name)
            ->assertJsonPath('data.0.property.id', $property->id)
            ->assertJsonPath('data.0.excerpt', 'Is the water supply constant in this area?')
            ->assertJsonPath('data.0.link', "/properties/$property->id#comments")
            ->assertJsonPath('data.0.is_new', true)
            ->assertJsonPath('data.0.is_read', false);

        // The commenter's own Activity page does not show it.
        Sanctum::actingAs($tenant);
        $this->assertFalse(Activity::where('user_id', $tenant->id)->where('type', 'comment')->exists());
    }

    public function test_a_landlord_commenting_on_the_own_listing_is_not_told(): void
    {
        $landlord = $this->user('landlord@vila.test');
        $property = $this->listing();
        $count = Activity::where('user_id', $landlord->id)->count();

        Sanctum::actingAs($landlord);
        $this->postJson("/api/properties/$property->id/comments", ['content' => 'Available from next week.'])->assertCreated();

        $this->assertSame($count, Activity::where('user_id', $landlord->id)->count());
    }

    public function test_likes_and_saves_are_told_once_and_not_when_taken_back(): void
    {
        $landlord = $this->user('landlord@vila.test');
        $tenant = $this->user('bello@vila.test');
        $property = $this->listing();
        $likes = fn () => Activity::where(['user_id' => $landlord->id, 'actor_id' => $tenant->id, 'type' => 'like', 'property_id' => $property->id])->count();

        Sanctum::actingAs($tenant);
        $this->putJson("/api/properties/$property->id/interaction", ['liked' => false])->assertOk();
        Activity::where('user_id', $landlord->id)->delete();

        $this->putJson("/api/properties/$property->id/interaction", ['liked' => true])->assertOk();
        $this->putJson("/api/properties/$property->id/interaction", ['liked' => true])->assertOk();
        $this->assertSame(1, $likes());

        $this->putJson("/api/properties/$property->id/interaction", ['liked' => false])->assertOk();
        $this->putJson("/api/properties/$property->id/interaction", ['liked' => true])->assertOk();
        $this->assertSame(1, $likes(), 'tapping again keeps one line');

        $this->putJson("/api/properties/$property->id/interaction", ['bookmarked' => true])->assertOk();
        $this->assertTrue(Activity::where(['user_id' => $landlord->id, 'type' => 'save'])->exists());
    }

    public function test_requests_moderation_and_repairs_reach_the_right_person(): void
    {
        $landlord = $this->user('landlord@vila.test');
        $admin = $this->user('admin@vila.test');

        Storage::fake('public');

        // A new listing waits for the administrators.
        Sanctum::actingAs($landlord);
        $created = $this->postJson('/api/properties', [
            'title' => 'Two-bedroom apartment in Makepe', 'description' => 'Bright apartment close to the main road, with a guarded parking.',
            'city' => 'Douala', 'neighborhood' => 'Makepe', 'address' => 'Rue des Palmiers, Makepe', 'property_type' => 'apartment',
            'listing_type' => 'long_term', 'price' => 150000, 'price_period' => 'month', 'bedrooms' => 2, 'bathrooms' => 1,
            'surface_area' => 70, 'visit_fee' => 0, 'photos' => [UploadedFile::fake()->createWithContent('room.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='))],
        ]);
        $created->assertCreated();
        $id = $created->json('id');
        $this->assertTrue(Activity::where(['user_id' => $admin->id, 'type' => 'listing_pending', 'property_id' => $id])->exists());

        // The administrator approves it: the landlord is told.
        Sanctum::actingAs($admin);
        $this->patchJson("/api/admin/properties/$id/review", ['status' => 'approved'])->assertOk();
        $this->assertTrue(Activity::where(['user_id' => $landlord->id, 'type' => 'listing_approved', 'property_id' => $id])->exists());

        // A repair reported by the tenant reaches the landlord, the answer reaches the tenant.
        $lease = Lease::where('status', 'active')->firstOrFail();
        Sanctum::actingAs($lease->tenant);
        $ticket = $this->postJson("/api/leases/$lease->id/tickets", ['category' => 'plumbing', 'priority' => 'high', 'title' => 'Shower leaking', 'description' => 'Water runs under the door.'])->assertCreated();
        $this->assertTrue(Activity::where(['user_id' => $lease->landlord_id, 'type' => 'repair_reported', 'excerpt' => 'Shower leaking'])->exists());

        Sanctum::actingAs($lease->landlord);
        $this->patchJson('/api/tickets/'.$ticket->json('id'), ['status' => 'in_progress', 'landlord_response' => 'The plumber comes tomorrow.'])->assertOk();
        $this->assertTrue(Activity::where(['user_id' => $lease->tenant_id, 'type' => 'repair_updated'])->exists());

        // A new bill reaches the tenant with its amount.
        $this->postJson("/api/leases/$lease->id/invoices", ['type' => 'monthly_rent'])->assertCreated();
        $this->assertTrue(Activity::where(['user_id' => $lease->tenant_id, 'type' => 'invoice_issued', 'amount' => $lease->monthly_rent])->exists());
    }

    public function test_seen_read_filters_and_privacy(): void
    {
        $landlord = $this->user('landlord@vila.test');
        Sanctum::actingAs($landlord);

        $this->assertGreaterThan(0, $this->getJson('/api/messages/unread')->json('activity'));
        $this->postJson('/api/activity/seen')->assertOk();
        $this->getJson('/api/messages/unread')->assertJsonPath('activity', 0);

        $comments = $this->getJson('/api/activity?group=comments')->assertOk()->json('data');
        $this->assertNotEmpty($comments);
        $this->assertSame(['comment'], array_values(array_unique(array_column($comments, 'type'))));
        $this->getJson('/api/activity?group=unknown')->assertUnprocessable();

        $first = $this->getJson('/api/activity')->json('data.0');
        $this->postJson("/api/activity/{$first['id']}/read")->assertOk();
        $this->getJson('/api/activity')->assertJsonPath('data.0.is_read', true);

        $this->postJson('/api/activity/read')->assertOk()->assertJsonPath('unread', 0);
        $this->getJson('/api/activity')->assertJsonPath('unread', 0);

        // Someone else's line cannot be touched or read.
        $other = Activity::where('user_id', '!=', $landlord->id)->firstOrFail();
        $this->postJson("/api/activity/$other->id/read")->assertNotFound();
        $this->assertNotContains($other->id, array_column($this->getJson('/api/activity')->json('data'), 'id'));

        // Pages of 30, newest first.
        $page = $this->getJson('/api/activity')->json();
        if ($page['next']) {
            $older = $this->getJson('/api/activity?before='.$page['next'])->json('data');
            $this->assertLessThan($page['next'], $older[0]['id']);
        }

    }

    public function test_activity_needs_an_account(): void
    {
        $this->getJson('/api/activity')->assertUnauthorized();
        $this->postJson('/api/activity/seen')->assertUnauthorized();
    }
}
