<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A payment now settles either a booking or a rent invoice, and a message
 * may belong to the conversation of a lease.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->foreignId('booking_id')->nullable()->change();
            $table->foreignId('rent_invoice_id')->nullable()->after('booking_id')->constrained()->cascadeOnDelete();
        });

        Schema::table('messages', function (Blueprint $table) {
            $table->foreignId('lease_id')->nullable()->after('property_id')->constrained()->cascadeOnDelete();
            $table->index(['lease_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::table('messages', function (Blueprint $table) {
            $table->dropIndex(['lease_id', 'created_at']);
            $table->dropConstrainedForeignId('lease_id');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('rent_invoice_id');
            $table->foreignId('booking_id')->nullable(false)->change();
        });
    }
};
