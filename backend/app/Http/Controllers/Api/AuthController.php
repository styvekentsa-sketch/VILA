<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Rules\CameroonPhone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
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
        ]);

        $user = new User($data);
        $user->role = $data['role'];
        $user->save();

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
