<?php

namespace App\Providers;

use App\Services\Payments\MobileMoneyGateway;
use App\Services\Payments\SimulatedGateway;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\ServiceProvider;
use InvalidArgumentException;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(MobileMoneyGateway::class, fn () => match (config('vila.payments.driver')) {
            'simulated' => new SimulatedGateway,
            default => throw new InvalidArgumentException('Unknown PAYMENT_DRIVER.'),
        });
    }

    public function boot(): void
    {
        // Every endpoint answers with plain objects and lists.
        JsonResource::withoutWrapping();
    }
}
