<?php

namespace App\Services;

use App\Models\Activity;
use App\Models\Property;
use App\Models\User;
use Illuminate\Support\Str;

/**
 * Records what happens to a user's listings, requests and leases, so the
 * user can follow it in the Activity page. Nobody is told about their own
 * action.
 */
class ActivityService
{
    /** Types that would repeat each time someone taps again: only the latest one is kept. */
    private const COLLAPSED = ['like', 'save'];

    public function record(
        User|int|null $to,
        string $type,
        ?User $actor,
        ?Property $property,
        string $link,
        ?string $excerpt = null,
        ?int $amount = null,
    ): ?Activity {
        $userId = $to instanceof User ? $to->id : $to;
        if (! $userId || $userId === $actor?->id) {
            return null;
        }

        if (in_array($type, self::COLLAPSED, true)) {
            Activity::where(['user_id' => $userId, 'actor_id' => $actor?->id, 'type' => $type, 'property_id' => $property?->id])->delete();
        }

        return Activity::create([
            'user_id' => $userId,
            'actor_id' => $actor?->id,
            'type' => $type,
            'property_id' => $property?->id,
            'excerpt' => $excerpt === null ? null : Str::limit(trim($excerpt), 180),
            'amount' => $amount,
            'link' => $link,
        ]);
    }

    /** Tells every administrator, for example about a listing waiting for review. */
    public function admins(string $type, ?User $actor, Property $property, string $link): void
    {
        User::where('role', 'admin')->pluck('id')
            ->each(fn ($id) => $this->record($id, $type, $actor, $property, $link));
    }
}
