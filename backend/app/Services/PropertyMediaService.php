<?php

namespace App\Services;

use App\Models\Property;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/** Adds, replaces and removes the video and photos of a property. */
class PropertyMediaService
{
    /** V2: use the cloud disk (S3/R2) here and in PropertyMedia. */
    private const DISK = 'public';

    public static function rules(): array
    {
        $photo = ['image', 'mimes:jpg,jpeg,png,webp', 'max:'.config('vila.media.photo_mb') * 1024];

        return [
            'video' => ['nullable', 'file', 'mimetypes:video/mp4,video/webm', 'max:'.config('vila.media.video_mb') * 1024],
            // First frame of the video, sent by the browser and used as its cover.
            'poster' => ['nullable', ...$photo],
            'photos' => ['nullable', 'array', 'max:'.config('vila.media.max_photos')],
            'photos.*' => $photo,
            'remove' => ['nullable', 'array'],
            'remove.*' => ['integer'],
        ];
    }

    public static function messages(): array
    {
        $tooLarge = 'This file is larger than the server accepts. Start the server with start-backend.cmd.';

        return [
            'video.uploaded' => $tooLarge,
            'photos.*.uploaded' => $tooLarge,
            'video.mimetypes' => 'The video must be an MP4 or WebM file.',
            'video.max' => 'The video must be smaller than '.config('vila.media.video_mb').' MB.',
            'photos.*.image' => 'Photos must be JPG, PNG or WebP images.',
            'photos.*.mimes' => 'Photos must be JPG, PNG or WebP images.',
            'photos.*.max' => 'Each photo must be smaller than '.config('vila.media.photo_mb').' MB.',
        ];
    }

    /** Applies an already validated request. Everything is saved, or nothing. */
    public function apply(Property $property, Request $request): void
    {
        $unused = DB::transaction(function () use ($property, $request) {
            $video = $request->file('video');
            $photos = array_values($request->file('photos', []));

            // A new video replaces the current one: a property has one video tour.
            $removed = $property->media()->where(fn ($q) => $q
                ->whereIn('id', $request->input('remove', []))
                ->when($video, fn ($q) => $q->orWhere('type', 'video')))->get();
            $property->media()->whereKey($removed->modelKeys())->delete();

            $kept = $property->media()->get();
            if ($kept->isEmpty() && ! $video && ! $photos) {
                throw ValidationException::withMessages(['photos' => 'Add a video or at least one photo.']);
            }
            $limit = config('vila.media.max_photos');
            if ($kept->where('type', 'image')->count() + count($photos) > $limit) {
                throw ValidationException::withMessages(['photos' => "A property can have up to $limit photos."]);
            }

            if ($video) {
                $property->media()->create([
                    'type' => 'video',
                    'file_path' => $video->store('uploads', self::DISK),
                    'thumbnail_path' => $request->file('poster')?->store('uploads', self::DISK),
                    'is_primary' => true,
                ]);
            }
            $position = (int) $kept->max('sort_order');
            foreach ($photos as $photo) {
                $path = $photo->store('uploads', self::DISK);
                $property->media()->create([
                    'type' => 'image', 'file_path' => $path, 'thumbnail_path' => $path, 'sort_order' => ++$position,
                ]);
            }

            return $removed;
        });

        // Only uploaded files are deleted: the demo files are shared by several records.
        $paths = $unused->flatMap(fn ($item) => [$item->file_path, $item->thumbnail_path])
            ->filter(fn ($path) => $path && str_starts_with($path, 'uploads/'))->unique()->all();
        Storage::disk(self::DISK)->delete($paths);
    }
}
