<?php

namespace Tests\Feature;

use App\Models\Lease;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AvatarTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    /** A real 1x1 PNG: the "mimes" rule reads the content, so an empty fake file would be refused. */
    private function png(string $name = 'me.png'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
        ));
    }

    public function test_a_user_uploads_replaces_and_removes_a_profile_picture(): void
    {
        Storage::fake('public');
        $user = User::firstWhere('email', 'tenant@vila.test');
        Sanctum::actingAs($user);

        $first = $this->post('/api/auth/avatar', ['avatar' => $this->png()], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('id', $user->id)->json();
        $this->assertStringStartsWith('/api/media/avatars/', $first['avatar_url']);
        $this->assertStringNotContainsString('me.png', $first['avatar_url']);
        Storage::disk('public')->assertExists($first['avatar']);

        // The picture is served, and shown to the other party of the lease.
        $this->get($first['avatar_url'])->assertOk();
        Sanctum::actingAs(User::firstWhere('email', 'landlord@vila.test'));
        $lease = Lease::firstWhere('status', 'active');
        $this->getJson("/api/leases/$lease->id")->assertJsonPath('tenant.avatar_url', $first['avatar_url']);

        Sanctum::actingAs($user);
        $second = $this->post('/api/auth/avatar', ['avatar' => $this->png('new.png')], ['Accept' => 'application/json'])->json();
        Storage::disk('public')->assertMissing($first['avatar']);
        Storage::disk('public')->assertExists($second['avatar']);
        $this->getJson('/api/auth/me')->assertJsonPath('avatar_url', $second['avatar_url']);

        $this->deleteJson('/api/auth/avatar')->assertOk()->assertJsonPath('avatar_url', null);
        Storage::disk('public')->assertMissing($second['avatar']);
    }

    public function test_wrong_files_are_refused(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(User::firstWhere('email', 'landlord@vila.test'));

        $this->postJson('/api/auth/avatar', [])->assertJsonValidationErrors('avatar');
        $this->postJson('/api/auth/avatar', ['avatar' => UploadedFile::fake()->create('cv.pdf', 20, 'application/pdf')])
            ->assertJsonValidationErrors(['avatar' => 'JPG, PNG or WebP']);
        // A PDF renamed .png is still refused: its content is read, as for a real upload.
        $path = tempnam(sys_get_temp_dir(), 'vila');
        file_put_contents($path, "%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF");
        $this->postJson('/api/auth/avatar', ['avatar' => new UploadedFile($path, 'fake.png', null, null, true)])
            ->assertJsonValidationErrors('avatar');
        @unlink($path);
        $this->postJson('/api/auth/avatar', ['avatar' => UploadedFile::fake()->create('huge.jpg', 3000, 'image/jpeg')])
            ->assertJsonValidationErrors(['avatar' => 'smaller than 2 MB']);
        $this->assertCount(0, Storage::disk('public')->allFiles('avatars'));
    }

    public function test_only_a_connected_user_can_change_a_picture(): void
    {
        $this->postJson('/api/auth/avatar', ['avatar' => $this->png()])->assertUnauthorized();
        $this->deleteJson('/api/auth/avatar')->assertUnauthorized();
    }

    public function test_a_picture_can_be_added_when_registering(): void
    {
        Storage::fake('public');
        $session = $this->post('/api/auth/register', [
            'name' => 'Nadège Essomba', 'email' => 'essomba@example.cm', 'phone' => '677 12 34 56',
            'password' => 'secret123', 'password_confirmation' => 'secret123', 'role' => 'tenant',
            'avatar' => $this->png(),
        ], ['Accept' => 'application/json'])->assertCreated()->json();

        $this->assertStringStartsWith('/api/media/avatars/', $session['user']['avatar_url']);

        // Without a picture, the account is created and the app shows initials.
        $this->postJson('/api/auth/register', [
            'name' => 'Paul Nkeng', 'email' => 'nkeng@example.cm', 'phone' => '699 12 34 56',
            'password' => 'secret123', 'password_confirmation' => 'secret123', 'role' => 'landlord',
        ])->assertCreated()->assertJsonPath('user.avatar_url', null);
    }
}
