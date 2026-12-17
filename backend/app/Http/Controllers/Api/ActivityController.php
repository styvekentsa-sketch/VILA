<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Activity;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** The Activity page: what happened to the user's listings, requests and leases. */
class ActivityController extends Controller
{
    private const PAGE = 30;

    /** Newest first, 30 at a time; `before` asks for the next, older page. */
    public function index(Request $request): array
    {
        $data = $request->validate([
            'group' => ['sometimes', Rule::in(array_keys(Activity::GROUPS))],
            'before' => ['sometimes', 'integer', 'min:1'],
        ]);
        $user = $request->user();

        $items = Activity::where('user_id', $user->id)
            ->when($data['group'] ?? null, fn ($q, $group) => $q->whereIn('type', Activity::GROUPS[$group]))
            ->when($data['before'] ?? null, fn ($q, $before) => $q->where('id', '<', $before))
            ->with(['actor:id,name,avatar', 'property:id,title,neighborhood,city'])
            ->orderByDesc('id')
            ->limit(self::PAGE + 1)
            ->get();

        $more = $items->count() > self::PAGE;
        $items = $items->take(self::PAGE);

        return [
            'data' => $items->map(fn (Activity $a) => [
                'id' => $a->id,
                'type' => $a->type,
                'actor' => $a->actor ? ['id' => $a->actor->id, 'name' => $a->actor->name, 'avatar_url' => $a->actor->avatar_url] : null,
                'property' => $a->property ? ['id' => $a->property->id, 'title' => $a->property->title] : null,
                'excerpt' => $a->excerpt,
                'amount' => $a->amount,
                'link' => $a->link,
                'is_read' => $a->read_at !== null,
                'is_new' => ! $user->activity_seen_at || $a->created_at->gt($user->activity_seen_at),
                'created_at' => $a->created_at->toIso8601String(),
            ])->values(),
            'next' => $more ? $items->last()->id : null,
            'unread' => Activity::where('user_id', $user->id)->whereNull('read_at')->count(),
        ];
    }

    /** The Activity page was opened: the badge of the navigation goes back to zero. */
    public function seen(Request $request): array
    {
        $request->user()->forceFill(['activity_seen_at' => now()])->save();

        return ['unseen' => 0];
    }

    /** One item was opened. */
    public function read(Request $request, Activity $activity): array
    {
        abort_unless($activity->user_id === $request->user()->id, 404);
        $activity->read_at ??= now();
        $activity->save();

        return ['id' => $activity->id, 'is_read' => true];
    }

    public function readAll(Request $request): array
    {
        Activity::where('user_id', $request->user()->id)->whereNull('read_at')->update(['read_at' => now()]);
        $request->user()->forceFill(['activity_seen_at' => now()])->save();

        return ['unread' => 0];
    }
}
