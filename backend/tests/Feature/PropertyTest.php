<?php

namespace Tests\Feature;

use App\Models\Property;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PropertyTest extends TestCase
{
    use RefreshDatabase;

    protected $seed = true;

    private array $form = [
        'title' => 'New flat', 'description' => 'A flat.', 'listing_type' => 'short_stay', 'property_type' => 'apartment',
        'city' => 'Douala', 'neighborhood' => 'Akwa', 'price' => 30000, 'visit_fee' => 5000, 'amenities' => ['wifi'],
    ];

    public function test_detail_shows_the_listing_without_private_data(): void
    {
        $response = $this->getJson('/api/properties/1')->assertOk()
            ->assertJsonPath('id', 1)->assertJsonPath('liked', false)
            ->assertJsonStructure(['media', 'amenities', 'comments' => [['content', 'user' => ['name']]], 'booked_periods', 'visit_slots']);

        $this->assertStringNotContainsString('@vila.test', $response->content());
        $this->assertStringNotContainsString('+237', $response->content());
        $this->assertSame(1241, Property::find(1)->views_count);
    }

    public function test_pending_listing_is_hidden_from_others_but_visible_to_owner_and_admin(): void
    {
        $pending = Property::firstWhere('status', 'pending');

        $this->getJson("/api/properties/{$pending->id}")->assertNotFound();
        Sanctum::actingAs(User::firstWhere('role', 'tenant'));
        $this->getJson("/api/properties/{$pending->id}")->assertNotFound();
        Sanctum::actingAs($pending->landlord);
        $this->getJson("/api/properties/{$pending->id}")->assertOk();
        Sanctum::actingAs(User::firstWhere('role', 'admin'));
        $this->getJson("/api/properties/{$pending->id}")->assertOk();
    }

    public function test_exact_address_is_shown_to_the_owner_only(): void
    {
        $property = Property::approved()->first();

        $this->getJson('/api/properties')->assertJsonMissingPath('data.0.address');
        $this->getJson("/api/properties/{$property->id}")->assertOk()->assertJsonMissingPath('address');

        Sanctum::actingAs($property->landlord);
        $this->getJson("/api/properties/{$property->id}")->assertJsonPath('address', $property->address);
    }

    public function test_like_bookmark_and_comment(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->putJson('/api/properties/1/interaction', ['liked' => true])->assertOk()
            ->assertJsonPath('liked', true)->assertJsonPath('bookmarked', false);
        $this->putJson('/api/properties/1/interaction', ['bookmarked' => true])->assertOk()->assertJsonPath('liked', true);
        $this->getJson('/api/properties?saved=1')->assertJsonPath('total', 1)->assertJsonPath('data.0.bookmarked', true);

        $this->postJson('/api/properties/1/comments', ['content' => 'Nice place'])
            ->assertCreated()->assertJsonPath('user.name', $user->name);
        $this->postJson('/api/properties/1/comments', ['content' => ''])->assertJsonValidationErrors('content');
    }

    public function test_search_matches_the_neighborhood(): void
    {
        $this->getJson('/api/properties?search=bastos')->assertJsonPath('total', 1);
        $this->getJson('/api/properties?search=akwa&listing_type=commercial')->assertJsonPath('total', 1);
    }

    public function test_listing_is_published_only_after_approval(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(User::firstWhere('role', 'landlord'));

        $id = $this->postJson('/api/properties', $this->form + [
            'status' => 'approved', // must be ignored
            'video' => UploadedFile::fake()->create('tour.mp4', 500, 'video/mp4'),
            'photos' => [UploadedFile::fake()->create('room.jpg', 50, 'image/jpeg')],
        ])->assertCreated()
            ->assertJsonPath('status', 'pending')->assertJsonPath('price_period', 'night')->assertJsonPath('visit_fee', 0)
            ->assertJsonCount(2, 'media')->json('id');

        Storage::disk('public')->assertExists(Property::find($id)->media->pluck('file_path')->all());
        $this->getJson('/api/properties')->assertJsonPath('total', 9);

        Sanctum::actingAs(User::firstWhere('role', 'admin'));
        $this->patchJson("/api/admin/properties/$id/review", ['status' => 'approved'])->assertOk();
        $this->getJson('/api/properties')->assertJsonPath('total', 10);
    }

    public function test_the_video_is_optional_but_files_are_checked(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(User::firstWhere('role', 'landlord'));

        $this->postJson('/api/properties', $this->form + ['video' => UploadedFile::fake()->create('script.php', 5, 'text/x-php')])
            ->assertJsonValidationErrors('video');
        $this->postJson('/api/properties', $this->form)->assertJsonValidationErrors('photos');
        $this->postJson('/api/properties', $this->form + ['photos' => [$this->photo(), UploadedFile::fake()->create('a.pdf', 5, 'application/pdf')]])
            ->assertJsonValidationErrors('photos.1');
        $this->assertSame(10, Property::count());

        $this->postJson('/api/properties', $this->form + ['photos' => [$this->photo()]])
            ->assertCreated()->assertJsonCount(1, 'media')->assertJsonPath('media.0.type', 'image');
    }

    public function test_owner_manages_the_media_of_a_listing(): void
    {
        Storage::fake('public');
        $disk = Storage::disk('public');
        $owner = User::firstWhere('role', 'landlord');
        Sanctum::actingAs($owner);
        $id = $this->postJson('/api/properties', $this->form + ['photos' => [$this->photo(), $this->photo()]])->json('id');
        Property::find($id)->forceFill(['status' => 'approved'])->save();
        [$first, $second] = Property::find($id)->media->all();

        // Replace one photo by a video: the old file goes, and the listing is reviewed again.
        $this->postJson("/api/properties/$id/media", ['remove' => [$first->id], 'video' => $this->video(), 'poster' => $this->photo()])
            ->assertOk()->assertJsonPath('status', 'pending')->assertJsonCount(2, 'media')->assertJsonPath('media.0.type', 'video');
        $disk->assertMissing($first->file_path);
        $disk->assertExists($second->file_path);

        // A second video replaces the first one, with its cover.
        $video = Property::find($id)->primaryVideo;
        $this->postJson("/api/properties/$id/media", ['video' => $this->video()])->assertJsonCount(2, 'media');
        $disk->assertMissing([$video->file_path, $video->thumbnail_path]);

        // Limits: six photos, and never an empty listing.
        $this->postJson("/api/properties/$id/media", ['photos' => array_map(fn () => $this->photo(), range(1, 6))])->assertJsonValidationErrors('photos');
        $all = Property::find($id)->media->modelKeys();
        $this->postJson("/api/properties/$id/media", ['remove' => $all])->assertJsonValidationErrors('photos');
        $this->assertCount(2, Property::find($id)->media);

        Sanctum::actingAs(User::where('role', 'landlord')->whereKeyNot($owner->id)->first());
        $this->postJson("/api/properties/$id/media", ['remove' => [$second->id]])->assertForbidden();
    }

    public function test_removing_demo_media_keeps_the_shared_file(): void
    {
        $property = Property::find(1);
        $photo = $property->media->firstWhere('type', 'image');
        Sanctum::actingAs($property->landlord);

        $this->postJson('/api/properties/1/media', ['remove' => [$photo->id]])->assertOk()->assertJsonCount(1, 'media');
        Storage::disk('public')->assertExists($photo->file_path);
    }

    private function photo(): UploadedFile
    {
        return UploadedFile::fake()->create('room.jpg', 50, 'image/jpeg');
    }

    private function video(): UploadedFile
    {
        return UploadedFile::fake()->create('tour.mp4', 500, 'video/mp4');
    }

    public function test_only_the_owner_can_edit_and_an_edit_is_reviewed_again(): void
    {
        $property = Property::find(1);
        Sanctum::actingAs(User::where('role', 'landlord')->whereKeyNot($property->landlord_id)->first());
        $this->putJson('/api/properties/1', $this->form)->assertForbidden();

        Sanctum::actingAs($property->landlord);
        $this->putJson('/api/properties/1', $this->form)->assertOk()->assertJsonPath('status', 'pending');
    }

    public function test_owner_can_withdraw_and_republish_only_an_approved_listing(): void
    {
        $pending = Property::firstWhere('status', 'pending');

        Sanctum::actingAs(Property::find(1)->landlord);
        $this->patchJson('/api/properties/1/availability', ['available' => false])->assertOk()->assertJsonPath('status', 'unavailable');
        $this->patchJson('/api/properties/1/availability', ['available' => true])->assertOk()->assertJsonPath('status', 'approved');

        Sanctum::actingAs($pending->landlord);
        $this->patchJson("/api/properties/{$pending->id}/availability", ['available' => true])->assertUnprocessable();
    }
}
