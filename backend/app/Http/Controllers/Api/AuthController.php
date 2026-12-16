<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Rules\CameroonPhone;
use App\Services\AvatarService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(private AvatarService $avatars) {}

    public function register(Request $request): JsonResponse
    {
        if ($request->filled('phone')) {
            $request->merge(['phone' => '+237'.CameroonPhone::normalize($request->input('phone'))]);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:190', 'unique:users'],
            'phone' => ['required', new CameroonPhone, 'unique:users'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            // Administrator accounts are never created from the public form.
            'role' => ['required', 'in:tenant,landlord'],
            // A profile picture can be added when the account is created (multipart form).
            ...AvatarService::rules(required: false),
        ], AvatarService::messages());

        $user = new User(collect($data)->except('avatar')->all());
        $user->role = $data['role'];
        $user->save();
        if ($request->hasFile('avatar')) {
            $this->avatars->replace($user, $request->file('avatar'));
        }

        return response()->json($this->session($user->refresh()), 201);
    }

    public function login(Request $request): array
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $data['email'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'Incorrect email or password.']);
        }

        return $this->session($user);
    }

    public function me(Request $request): User
    {
        return $request->user();
    }

    /** Uploads or replaces the profile picture of the connected user and returns the user. */
    public function avatar(Request $request): User
    {
        $request->validate(AvatarService::rules(), AvatarService::messages());

        return $this->avatars->replace($request->user(), $request->file('avatar'));
    }

    /** Goes back to the initials. */
    public function removeAvatar(Request $request): User
    {
        return $this->avatars->remove($request->user());
    }

    public function logout(Request $request): Response
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }

    private function session(User $user): array
    {
        return ['user' => $user, 'token' => $user->createToken('web')->plainTextToken];
    }
}
