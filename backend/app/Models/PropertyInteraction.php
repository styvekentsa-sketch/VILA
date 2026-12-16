<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PropertyInteraction extends Model
{
    protected $fillable = ['user_id', 'property_id', 'liked', 'bookmarked'];

    protected function casts(): array
    {
        return ['liked' => 'boolean', 'bookmarked' => 'boolean'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function property(): BelongsTo
    {
        return $this->belongsTo(Property::class);
    }
}
