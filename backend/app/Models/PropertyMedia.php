<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PropertyMedia extends Model
{
    protected $table = 'property_media';

    protected $fillable = ['property_id', 'type', 'file_path', 'thumbnail_path', 'is_primary', 'sort_order'];

    protected $appends = ['url', 'thumbnail_url'];

    protected function casts(): array
    {
        return ['is_primary' => 'boolean'];
    }

    // Relative URLs, so the app also works from a phone on the same Wi-Fi.
    // V2: return the cloud storage (S3/R2) URL here; nothing else changes.
    protected function url(): Attribute
    {
        return Attribute::get(fn () => '/api/media/'.$this->file_path);
    }

    protected function thumbnailUrl(): Attribute
    {
        return Attribute::get(fn () => $this->thumbnail_path ? '/api/media/'.$this->thumbnail_path : null);
    }

    public function property(): BelongsTo
    {
        return $this->belongsTo(Property::class);
    }
}
