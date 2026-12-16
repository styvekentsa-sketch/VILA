<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/** Profile pictures: one per user, on the public disk, under a random name. */
class AvatarService
{
    /** Largest accepted file, in kilobytes (2 MB). The browser checks the same limit first. */
    public const MAX_KB = 2048;

    /** @return array<string, array<int, string>> */
    public static function rules(bool $required = true): array
    {
        return [
            // "mimes" checks the real content of the file, not only its name.
            'avatar' => [$required ? 'required' : 'nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:'.self::MAX_KB],
        ];
    }

    /** @return array<string, string> */
    public static function messages(): array
    {
        return [
            'avatar.mimes' => 'Choose a JPG, PNG or WebP picture.',
            'avatar.max' => 'The picture must be smaller than 2 MB.',
            'avatar.uploaded' => 'The picture could not be sent. It must be smaller than 2 MB.',
        ];
    }

    /** Stores the new picture, then deletes the previous one. */
    public function replace(User $user, UploadedFile $file): User
    {
        $old = $user->avatar;
        $user->forceFill(['avatar' => $file->store('avatars', 'public')])->save();
        $this->delete($old);

        return $user;
    }

    public function remove(User $user): User
    {
        $old = $user->avatar;
        $user->forceFill(['avatar' => null])->save();
        $this->delete($old);

        return $user;
    }

    private function delete(?string $path): void
    {
        // Only files VILA stored itself are deleted.
        if ($path && str_starts_with($path, 'avatars/')) {
            Storage::disk('public')->delete($path);
        }
    }
}
