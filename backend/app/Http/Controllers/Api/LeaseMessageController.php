<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\Lease;
use App\Models\Message;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** The conversation of a lease: every exchange stays written down in VILA. */
class LeaseMessageController extends Controller
{
    /**
     * Opening the conversation marks the messages received as read.
     * With ?after_id=N only the messages newer than N are returned, oldest first:
     * the open conversation asks for that every few seconds, so each check stays small.
     */
    public function index(Request $request, Lease $lease): array
    {
        Gate::authorize('participate', $lease);
        $afterId = (int) ($request->validate(['after_id' => ['sometimes', 'integer', 'min:0']])['after_id'] ?? 0);
        $user = $request->user();

        $lease->messages()->where('receiver_id', $user->id)->where('is_read', false)->update(['is_read' => true]);

        return $lease->messages()->where('id', '>', $afterId)->with('sender:id,name,avatar')->get()
            ->map(fn (Message $message) => $this->present($message, $user->id))->all();
    }

    /**
     * The unread counters of the connected user, checked every few seconds by the app:
     * { "total": 2, "leases": { "4": 1, "7": 1 } }. One grouped query on the
     * (receiver_id, is_read) index, so it stays cheap.
     */
    public function unread(Request $request): array
    {
        $leases = Message::query()
            ->where('receiver_id', $request->user()->id)
            ->where('is_read', false)
            ->whereNotNull('lease_id')
            ->groupBy('lease_id')
            ->selectRaw('lease_id, count(*) as unread')
            ->pluck('unread', 'lease_id')
            ->map(fn ($count) => (int) $count);

        // The same check also brings the count of new activity, so the navigation needs one request.
        return [
            'total' => $leases->sum(),
            'leases' => (object) $leases->all(),
            'activity' => Activity::unseenBy($request->user())->count(),
        ];
    }

    public function store(Request $request, Lease $lease): JsonResponse
    {
        Gate::authorize('participate', $lease);
        $content = $request->validate(['content' => ['required', 'string', 'max:1000']])['content'];
        $user = $request->user();

        $message = Message::create([
            'sender_id' => $user->id,
            'receiver_id' => $lease->otherParty($user)->id,
            'property_id' => $lease->property_id,
            'lease_id' => $lease->id,
            'content' => trim($content),
            'is_read' => false,
        ])->load('sender:id,name,avatar');

        return response()->json($this->present($message, $user->id), 201);
    }

    private function present(Message $message, int $viewer): array
    {
        return [
            'id' => $message->id,
            'content' => $message->content,
            'sender_name' => $message->sender->name,
            'sender_avatar_url' => $message->sender->avatar_url,
            'is_mine' => $message->sender_id === $viewer,
            'is_read' => $message->is_read,
            'created_at' => $message->created_at,
        ];
    }
}
