<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Property;
use App\Models\PropertyInteraction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InteractionController extends Controller
{
    /** Sets the like and/or the bookmark of the connected user. */
    public function update(Request $request, Property $property): array
    {
        abort_unless($property->status === 'approved', 404);
        $values = $request->validate([
            'liked' => ['required_without:bookmarked', 'boolean'],
            'bookmarked' => ['required_without:liked', 'boolean'],
        ]);

        $interaction = PropertyInteraction::updateOrCreate(
            ['user_id' => $request->user()->id, 'property_id' => $property->id],
            $values,
        );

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

        return response()->json($comment->load('user:id,name,avatar'), 201);
    }
}
