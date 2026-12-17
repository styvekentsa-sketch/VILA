<?php

use App\Http\Controllers\Api\ActivityController;
use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\InteractionController;
use App\Http\Controllers\Api\LeaseController;
use App\Http\Controllers\Api\LeaseMessageController;
use App\Http\Controllers\Api\MaintenanceTicketController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\PropertyController;
use App\Http\Controllers\Api\RentInvoiceController;
use Illuminate\Support\Facades\Route;

// Public
Route::get('/health', fn () => ['status' => 'ok', 'app' => config('app.name')]);
Route::get('/media/{path}', MediaController::class)->where('path', '.*');
Route::get('/properties', [PropertyController::class, 'index']);
Route::get('/properties/{property}', [PropertyController::class, 'show'])->whereNumber('property');

Route::middleware('throttle:20,1')->group(function () {
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login']);
});

// Any connected user
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::post('/auth/avatar', [AuthController::class, 'avatar'])->middleware('throttle:20,1');
    Route::delete('/auth/avatar', [AuthController::class, 'removeAvatar']);

    Route::put('/properties/{property}/interaction', [InteractionController::class, 'update']);
    Route::post('/properties/{property}/comments', [InteractionController::class, 'comment']);

    Route::get('/bookings', [BookingController::class, 'index']);
    Route::post('/properties/{property}/bookings', [BookingController::class, 'store']);
    Route::get('/bookings/{booking}', [BookingController::class, 'show']);
    Route::post('/bookings/{booking}/cancel', [BookingController::class, 'cancel']);

    Route::post('/bookings/{booking}/payments', [PaymentController::class, 'store']);
    Route::get('/payments/{payment}', [PaymentController::class, 'show']);
    Route::post('/payments/{payment}/simulate', [PaymentController::class, 'simulate']);

    // Tenancy management: the two parties of a lease
    Route::get('/leases', [LeaseController::class, 'index']);
    Route::get('/leases/{lease}', [LeaseController::class, 'show']);
    Route::post('/leases/{lease}/sign', [LeaseController::class, 'sign']);
    Route::post('/leases/{lease}/notice', [LeaseController::class, 'notice']);
    Route::post('/leases/{lease}/renewal', [LeaseController::class, 'renewal']);
    Route::get('/messages/unread', [LeaseMessageController::class, 'unread']);
    Route::get('/activity', [ActivityController::class, 'index']);
    Route::post('/activity/seen', [ActivityController::class, 'seen']);
    Route::post('/activity/read', [ActivityController::class, 'readAll']);
    Route::post('/activity/{activity}/read', [ActivityController::class, 'read'])->whereNumber('activity');
    Route::get('/leases/{lease}/messages', [LeaseMessageController::class, 'index']);
    Route::post('/leases/{lease}/messages', [LeaseMessageController::class, 'store'])->middleware('throttle:30,1');
    Route::post('/leases/{lease}/tickets', [MaintenanceTicketController::class, 'store']);
    Route::patch('/tickets/{ticket}', [MaintenanceTicketController::class, 'update']);
    Route::get('/invoices/{invoice}', [RentInvoiceController::class, 'show']);
    Route::post('/invoices/{invoice}/payments', [RentInvoiceController::class, 'pay']);

    // Landlords and administrators
    Route::middleware('role:landlord,admin')->group(function () {
        Route::get('/landlord/properties', [PropertyController::class, 'mine']);
        Route::get('/landlord/bookings', [BookingController::class, 'received']);
        Route::post('/properties', [PropertyController::class, 'store']);
        Route::put('/properties/{property}', [PropertyController::class, 'update']);
        Route::post('/properties/{property}/media', [PropertyController::class, 'media']);
        Route::patch('/properties/{property}/availability', [PropertyController::class, 'availability']);
        Route::post('/bookings/{booking}/confirm', [BookingController::class, 'confirm']);
        Route::post('/leases', [LeaseController::class, 'store']);
        Route::post('/leases/{lease}/invoices', [RentInvoiceController::class, 'store']);
        Route::post('/leases/{lease}/end', [LeaseController::class, 'end']);
    });

    // Administrators only
    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/overview', [AdminController::class, 'overview']);
        Route::get('/properties', [AdminController::class, 'properties']);
        Route::patch('/properties/{property}/review', [AdminController::class, 'review']);
    });
});
