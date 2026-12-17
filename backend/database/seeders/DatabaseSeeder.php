<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            UserSeeder::class,
            PropertySeeder::class,
            ActivitySeeder::class,
            TenancySeeder::class,
            ActivityFeedSeeder::class,
        ]);
    }
}
