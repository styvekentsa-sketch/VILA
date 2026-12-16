<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

/** Fictional demo accounts. Every password is "password". */
class UserSeeder extends Seeder
{
    public function run(): void
    {
        $users = [
            ['VILA Administrator', 'admin@vila.test', '+237600000001', 'admin', true],
            ['Sandrine Mbarga', 'landlord@vila.test', '+237600000002', 'landlord', true],
            ['Emmanuel Fotso', 'fotso@vila.test', '+237600000003', 'landlord', true],
            ['Clarisse Ngo Bassa', 'ngobassa@vila.test', '+237600000004', 'landlord', false],
            ['Boris Tchoupo', 'tenant@vila.test', '+237600000005', 'tenant', true],
            ['Aissatou Bello', 'bello@vila.test', '+237600000006', 'tenant', true],
            ['Divine Ayuk', 'ayuk@vila.test', '+237600000007', 'tenant', false],
        ];

        foreach ($users as [$name, $email, $phone, $role, $verified]) {
            // forceFill: "role" and "is_verified" are protected from mass assignment.
            (new User)->forceFill([
                'name' => $name,
                'email' => $email,
                'phone' => $phone,
                'password' => 'password',
                'role' => $role,
                'is_verified' => $verified,
                'email_verified_at' => now(),
            ])->save();
        }
    }
}
