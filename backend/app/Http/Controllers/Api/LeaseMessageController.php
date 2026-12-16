<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Lease;
use App\Models\Message;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** The conversation of a lease: every exchange stays written down in VILA. */
class LeaseMessageController extends Controller
{
    /** Opening the conversation marks the messages received as read. */
    public function index(Request $request, Lease $lease): array
    {
        Gate::authorize('participate', $lease);
        $user = $request->user();

        $lease->messages()->where('receiver_id', $user->id)->where('is_read', false)->update(['is_read' => true]);

        return $lease->messages()->with('sender:id,name')->get()
            ->map(fn (Message $message) => $this->present($message, $user->id))->all();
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
        ])->load('sender:id,name');

        return response()->json($this->present($message, $user->id), 201);
    }

    private function present(Message $message, int $viewer): array
    {
        return [
            'id' => $message->id,
            'content' => $message->content,
            'sender_name' => $message->sender->name,
            'is_mine' => $message->sender_id === $viewer,
            'is_read' => $message->is_read,
            'created_at' => $message->created_at,
        ];
    }
}
