<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings_and_visits', function (Blueprint $table) {
            $table->id();
            $table->string('reference_code', 32)->unique();
            $table->foreignId('property_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tenant_id')->constrained('users')->cascadeOnDelete();
            $table->enum('request_type', ['short_stay_booking', 'visit_appointment']);
            // Filled for a short_stay_booking.
            $table->date('check_in_date')->nullable();
            $table->date('check_out_date')->nullable();
            // Filled for a visit_appointment.
            $table->date('visit_date')->nullable();
            $table->string('visit_time_slot', 20)->nullable();
            $table->unsignedBigInteger('total_amount')->default(0);
            $table->enum('status', ['pending', 'confirmed', 'completed', 'cancelled'])->default('pending');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['property_id', 'status', 'check_in_date', 'check_out_date'], 'bookings_availability_index');
            $table->index(['tenant_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bookings_and_visits');
    }
};
