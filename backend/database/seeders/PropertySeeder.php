<?php

namespace Database\Seeders;

use App\Models\Property;
use App\Models\User;
use Illuminate\Database\Seeder;

/** Realistic demo listings. Prices are indicative FCFA amounts, not market data. */
class PropertySeeder extends Seeder
{
    public function run(): void
    {
        $landlords = User::where('role', 'landlord')->orderBy('id')->pluck('id');

        foreach ($this->listings() as $index => $listing) {
            [$clip, $status, $views, $attributes] = $listing;

            $property = new Property($attributes);
            $property->forceFill([
                'landlord_id' => $landlords[$index % $landlords->count()],
                'status' => $status,
                'views_count' => $views,
                'created_at' => now()->subDays(20 - $index),
            ])->save();

            $property->media()->createMany([
                ['type' => 'video', 'file_path' => "demo/$clip.mp4", 'thumbnail_path' => "demo/$clip.jpg", 'is_primary' => true, 'sort_order' => 0],
                ['type' => 'image', 'file_path' => "demo/$clip.jpg", 'thumbnail_path' => "demo/$clip.jpg", 'is_primary' => false, 'sort_order' => 1],
            ]);
        }
    }

    private function listings(): array
    {
        return [
            ['bonapriso-apartment', 'approved', 1240, $this->home('Furnished two-bedroom apartment in Bonapriso', 'Bright furnished apartment on a quiet residential street, close to restaurants and supermarkets. Backup generator and secured parking.', 'short_stay', 'apartment', 'Douala', 'Bonapriso', 'Rue Njo-Njo', 45000, 2, 2, 95, ['wifi', 'air_conditioning', 'generator', 'parking', 'security'])],
            ['akwa-studio', 'approved', 860, $this->home('Modern studio in the heart of Akwa', 'Compact, fully equipped studio a short walk from Boulevard de la Liberté. Ideal for business trips.', 'short_stay', 'studio', 'Douala', 'Akwa', 'Boulevard de la Liberté', 25000, 1, 1, 32, ['wifi', 'air_conditioning', 'kitchen', 'hot_water'])],
            ['bonapriso-villa', 'approved', 2105, $this->home('Family villa with garden in Bonapriso', 'Spacious four-bedroom villa with a garden, staff quarters and a covered garage.', 'long_term', 'villa', 'Douala', 'Bonapriso', 'Rue des Palmiers', 1200000, 4, 4, 320, ['garden', 'garage', 'generator', 'water_tank', 'security'], 10000)],
            ['ndogbong-studio', 'approved', 1530, $this->home('Student studio near the university, Ndogbong', 'Affordable self-contained studio with prepaid electricity meter, within walking distance of campus.', 'long_term', 'studio', 'Douala', 'Ndogbong', 'Carrefour Ange Raphael', 45000, 1, 1, 22, ['prepaid_meter', 'water', 'fenced'], 2000)],
            ['makepe-apartment', 'approved', 975, $this->home('Three-bedroom apartment in Makepe', 'Second-floor apartment with a large balcony, tiled floors and a fitted kitchen.', 'long_term', 'apartment', 'Douala', 'Makepe', 'Makepe Missoke', 180000, 3, 2, 120, ['balcony', 'parking', 'prepaid_meter', 'water_tank'], 5000)],
            ['bonamoussadi-villa', 'approved', 1780, $this->home('Holiday villa in Bonamoussadi', 'Comfortable three-bedroom villa for family stays, with a terrace and fast internet.', 'short_stay', 'villa', 'Douala', 'Bonamoussadi', 'Carrefour Maétur', 80000, 3, 3, 210, ['wifi', 'terrace', 'air_conditioning', 'generator', 'parking'])],
            ['akwa-shop', 'approved', 640, $this->home('Street-front shop on a busy Akwa road', 'Ground-floor retail space with a wide display window and a small storage room.', 'commercial', 'shop', 'Douala', 'Akwa', 'Rue Joffre', 250000, 0, 1, 48, ['display_window', 'storage', 'roller_shutter'], 5000)],
            ['bastos-villa', 'approved', 1990, $this->home('Diplomatic-standard villa in Bastos', 'High-standard villa in a secured area near embassies, with landscaped grounds.', 'long_term', 'villa', 'Yaoundé', 'Bastos', 'Quartier des Ambassades', 1800000, 5, 5, 450, ['garden', 'garage', 'generator', 'security', 'water_tank'], 15000)],
            ['biyem-assi-apartment', 'approved', 720, $this->home('Cosy two-bedroom apartment in Biyem-Assi', 'Well-ventilated apartment close to the main road, shops and public transport.', 'long_term', 'apartment', 'Yaoundé', 'Biyem-Assi', 'Carrefour Biyem-Assi', 120000, 2, 1, 78, ['balcony', 'water', 'prepaid_meter'], 3000)],
            // Kept pending so the administrator approval step can be demonstrated.
            ['bastos-office', 'pending', 0, $this->home('Open-plan office floor in Bastos', 'Ready-to-use office floor with meeting room, lift access and shared reception.', 'commercial', 'office', 'Yaoundé', 'Bastos', 'Avenue Rosa Parks', 650000, 0, 2, 160, ['lift', 'air_conditioning', 'generator', 'parking'], 10000)],
        ];
    }

    private function home(
        string $title, string $description, string $listingType, string $propertyType,
        string $city, string $neighborhood, string $address, int $price,
        int $bedrooms, int $bathrooms, int $area, array $amenities, int $visitFee = 0,
    ): array {
        return [
            'title' => $title,
            'description' => $description,
            'listing_type' => $listingType,
            'property_type' => $propertyType,
            'city' => $city,
            'neighborhood' => $neighborhood,
            'address' => $address,
            'price' => $price,
            'price_period' => $listingType === 'short_stay' ? 'night' : 'month',
            'visit_fee' => $visitFee,
            'bedrooms' => $bedrooms,
            'bathrooms' => $bathrooms,
            'area_sqm' => $area,
            'amenities' => $amenities,
        ];
    }
}
