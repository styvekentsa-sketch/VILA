<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What happens to a user's listings, requests and leases: comments, likes,
 * saves, requests, payments, moderation, leases, bills and repairs. Each row
 * is addressed to one user; `activity_seen_at` on the user drives the badge.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('activities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('type', 40);
            $table->foreignId('property_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('excerpt', 200)->nullable();
            $table->unsignedInteger('amount')->nullable();
            $table->string('link', 200);
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'id']);
            $table->index(['user_id', 'created_at']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('activity_seen_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('activity_seen_at');
        });
        Schema::dropIfExists('activities');
    }
};
