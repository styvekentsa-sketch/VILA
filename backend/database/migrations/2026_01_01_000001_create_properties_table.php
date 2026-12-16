<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('properties', function (Blueprint $table) {
            $table->id();
            $table->foreignId('landlord_id')->constrained('users')->cascadeOnDelete();
            $table->string('title');
            $table->text('description');
            $table->enum('listing_type', ['short_stay', 'long_term', 'commercial']);
            $table->enum('property_type', ['studio', 'apartment', 'villa', 'shop', 'office']);
            $table->string('city');
            $table->string('neighborhood');
            $table->string('address')->nullable();
            // Amounts are whole FCFA (XAF has no minor unit).
            $table->unsignedBigInteger('price');
            $table->enum('price_period', ['night', 'month']);
            $table->unsignedBigInteger('visit_fee')->default(0);
            $table->unsignedTinyInteger('bedrooms')->default(0);
            $table->unsignedTinyInteger('bathrooms')->default(0);
            $table->unsignedInteger('area_sqm')->nullable();
            $table->json('amenities')->nullable();
            $table->enum('status', ['pending', 'approved', 'rejected', 'unavailable'])->default('pending');
            $table->unsignedBigInteger('views_count')->default(0);
            $table->timestamps();

            $table->index(['status', 'listing_type']);
            $table->index(['city', 'neighborhood']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('properties');
    }
};
