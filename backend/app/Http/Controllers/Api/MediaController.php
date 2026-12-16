<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class MediaController extends Controller
{
    /**
     * Streams a file from the public disk. PHP's built-in server ignores HTTP
     * Range requests on static files, and browsers need them to seek in and
     * loop videos, so media goes through Laravel, which supports them.
     */
    public function __invoke(string $path): BinaryFileResponse
    {
        $root = realpath(Storage::disk('public')->path(''));
        $file = realpath($root.DIRECTORY_SEPARATOR.$path);

        // Refuse anything that resolves outside the public disk ("../.env").
        abort_unless(
            $file && is_file($file) && str_starts_with($file, $root.DIRECTORY_SEPARATOR),
            404
        );

        return response()->file($file, ['Cache-Control' => 'public, max-age=86400']);
    }
}
