<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Tenancy management: digital leases, rent and utility invoices, maintenance tickets. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('leases', function (Blueprint $table) {
            $table->id();
            $table->string('lease_code', 32)->unique();
            $table->foreignId('property_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tenant_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('landlord_id')->constrained('users')->cascadeOnDelete();
            // Filled when the lease follows a visit or booking made on VILA.
            $table->foreignId('booking_id')->nullable()->constrained('bookings_and_visits')->nullOnDelete();
            $table->date('start_date');
            $table->date('end_date');
            $table->unsignedBigInteger('monthly_rent');
            $table->unsignedBigInteger('security_deposit')->default(0);
            $table->unsignedTinyInteger('payment_due_day')->default(5); // 1 to 28
            // Shown to the tenant only once the lease is active and paid.
            $table->text('access_instructions')->nullable();
            $table->text('terms_summary')->nullable();
            $table->timestamp('tenant_signed_at')->nullable();
            $table->timestamp('landlord_signed_at')->nullable();
            $table->enum('status', ['draft', 'pending_signature', 'active', 'notice_given', 'ended'])->default('draft');
            $table->timestamps();

            $table->index(['property_id', 'status']);
            $table->index(['tenant_id', 'status']);
            $table->index(['landlord_id', 'status']);
        });

        Schema::create('rent_invoices', function (Blueprint $table) {
            $table->id();
            $table->string('invoice_ref', 32)->unique();
            $table->foreignId('lease_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tenant_id')->constrained('users')->cascadeOnDelete();
            $table->enum('type', ['monthly_rent', 'security_deposit', 'electricity_eneo', 'water_camwater', 'maintenance_fee']);
            $table->string('period_label', 40);
            $table->unsignedBigInteger('amount');
            $table->date('due_date');
            // "overdue" is also worked out on reading, from the due date.
            $table->enum('status', ['unpaid', 'paid', 'overdue'])->default('unpaid');
            $table->foreignId('payment_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();

            $table->index(['lease_id', 'status']);
            $table->index(['tenant_id', 'status']);
        });

        Schema::create('maintenance_tickets', function (Blueprint $table) {
            $table->id();
            $table->string('ticket_code', 32)->unique();
            $table->foreignId('lease_id')->constrained()->cascadeOnDelete();
            $table->foreignId('property_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tenant_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('landlord_id')->constrained('users')->cascadeOnDelete();
            $table->enum('category', ['plumbing', 'electrical', 'appliance', 'security_lock', 'other']);
            $table->string('title', 120);
            $table->text('description');
            $table->string('photo_path')->nullable();
            $table->enum('priority', ['low', 'medium', 'high'])->default('medium');
            $table->enum('status', ['open', 'in_progress', 'resolved', 'closed'])->default('open');
            $table->text('landlord_response')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();

            $table->index(['lease_id', 'status']);
            $table->index(['landlord_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('maintenance_tickets');
        Schema::dropIfExists('rent_invoices');
        Schema::dropIfExists('leases');
    }
};
