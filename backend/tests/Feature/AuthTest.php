<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    protected $seed = true;

    private array $form = [
        'name' => 'New User', 'email' => 'new@vila.test', 'phone' => '6 77 00 11 22',
        'password' => 'secret-123', 'password_confirmation' => 'secret-123', 'role' => 'landlord',
    ];

    public function test_a_visitor_can_register_and_use_the_token(): void
    {
        $response = $this->postJson('/api/auth/register', $this->form)->assertCreated()
            ->assertJsonPath('user.role', 'landlord')
            ->assertJsonPath('user.phone', '+237677001122')
            ->assertJsonMissingPath('user.password');

        $this->withToken($response->json('token'))->getJson('/api/auth/me')
            ->assertOk()->assertJsonPath('email', 'new@vila.test');
    }

    public function test_nobody_can_register_as_administrator(): void
    {
        $this->postJson('/api/auth/register', ['role' => 'admin'] + $this->form)->assertJsonValidationErrors('role');
        $this->assertDatabaseMissing('users', ['email' => 'new@vila.test']);
    }

    #[DataProvider('demoAccounts')]
    public function test_demo_accounts_can_log_in(string $email, string $role): void
    {
        $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'password'])
            ->assertOk()->assertJsonPath('user.role', $role);
    }

    public static function demoAccounts(): array
    {
        return [['tenant@vila.test', 'tenant'], ['landlord@vila.test', 'landlord'], ['admin@vila.test', 'admin']];
    }

    public function test_wrong_password_is_refused(): void
    {
        $this->postJson('/api/auth/login', ['email' => 'tenant@vila.test', 'password' => 'wrong'])
            ->assertJsonValidationErrors('email');
    }

    public function test_logout_revokes_the_token(): void
    {
        $token = User::first()->createToken('web')->plainTextToken;

        $this->withToken($token)->postJson('/api/auth/logout')->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_guests_cannot_perform_member_actions(): void
    {
        $this->putJson('/api/properties/1/interaction', ['liked' => true])->assertUnauthorized();
        $this->postJson('/api/properties/1/comments', ['content' => 'Hello'])->assertUnauthorized();
        $this->postJson('/api/properties/1/bookings')->assertUnauthorized();
        $this->postJson('/api/properties')->assertUnauthorized();
        // Also without the JSON header, as a plain browser request would be.
        $this->get('/api/bookings')->assertUnauthorized();
    }

    public function test_each_role_is_limited_to_its_own_area(): void
    {
        Sanctum::actingAs(User::firstWhere('role', 'tenant'));
        $this->getJson('/api/landlord/properties')->assertForbidden();
        $this->postJson('/api/properties')->assertForbidden();
        $this->getJson('/api/admin/overview')->assertForbidden();

        Sanctum::actingAs(User::firstWhere('role', 'landlord'));
        $this->getJson('/api/landlord/properties')->assertOk();
        $this->patchJson('/api/admin/properties/10/review', ['status' => 'approved'])->assertForbidden();

        Sanctum::actingAs(User::firstWhere('role', 'admin'));
        $this->getJson('/api/admin/overview')->assertOk()
            ->assertJsonPath('users.tenant', 3)->assertJsonPath('properties.pending', 1);
    }
}
