<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Property;
use App\Models\PropertyInteraction;
use App\Services\ActivityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InteractionController extends Controller
{
    public function __construct(private ActivityService $activity) {}

    /** Sets the like and/or the bookmark of the connected user. */
    public function update(Request $request, Property $property): array
    {
        abort_unless($property->status === 'approved', 404);
        $values = $request->validate([
            'liked' => ['required_without:bookmarked', 'boolean'],
            'bookmarked' => ['required_without:liked', 'boolean'],
        ]);

        $before = PropertyInteraction::where(['user_id' => $request->user()->id, 'property_id' => $property->id])->first();
        $interaction = PropertyInteraction::updateOrCreate(
            ['user_id' => $request->user()->id, 'property_id' => $property->id],
            $values,
        );

        // The landlord hears about a new like or save, not about one taken back.
        foreach (['liked' => 'like', 'bookmarked' => 'save'] as $field => $type) {
            if ($interaction->$field && ! $before?->$field) {
                $this->activity->record($property->landlord_id, $type, $request->user(), $property, '/properties/'.$property->id);
            }
        }

        return [
            'liked' => (bool) $interaction->liked,
            'bookmarked' => (bool) $interaction->bookmarked,
            'likes_count' => $property->interactions()->where('liked', true)->count(),
        ];
    }

    public function comment(Request $request, Property $property): JsonResponse
    {
        abort_unless($property->status === 'approved', 404);
        $data = $request->validate(['content' => ['required', 'string', 'max:500']]);

        $comment = $property->comments()->create($data + ['user_id' => $request->user()->id]);
        $this->activity->record($property->landlord_id, 'comment', $request->user(), $property, '/properties/'.$property->id.'#comments', $comment->content);

        return response()->json($comment->load('user:id,name,avatar'), 201);
    }
}
