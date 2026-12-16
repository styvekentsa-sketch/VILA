<?php

namespace App\Http\Requests;

use App\Services\PropertyMediaService;
use Illuminate\Foundation\Http\FormRequest;

class PropertyRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:120'],
            'description' => ['required', 'string', 'max:3000'],
            'listing_type' => ['required', 'in:short_stay,long_term,commercial'],
            'property_type' => ['required', 'in:studio,apartment,villa,shop,office'],
            'city' => ['required', 'string', 'max:100'],
            'neighborhood' => ['required', 'string', 'max:100'],
            'address' => ['nullable', 'string', 'max:190'],
            'price' => ['required', 'integer', 'min:1000', 'max:100000000'],
            'visit_fee' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'bedrooms' => ['nullable', 'integer', 'min:0', 'max:50'],
            'bathrooms' => ['nullable', 'integer', 'min:0', 'max:50'],
            'area_sqm' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'amenities' => ['nullable', 'array', 'max:20'],
            'amenities.*' => ['string', 'max:40'],
        ] + ($this->isMethod('post') ? PropertyMediaService::rules() : []);
    }

    public function messages(): array
    {
        return PropertyMediaService::messages();
    }

    /** The validated columns, with the values that follow from the listing type. */
    public function attributesToSave(): array
    {
        $data = $this->safe()->except(['video', 'poster', 'photos', 'remove']);
        $isStay = $data['listing_type'] === 'short_stay';

        return [
            ...$data,
            'price_period' => $isStay ? 'night' : 'month',
            'visit_fee' => $isStay ? 0 : (int) ($data['visit_fee'] ?? 0),
            'bedrooms' => (int) ($data['bedrooms'] ?? 0),
            'bathrooms' => (int) ($data['bathrooms'] ?? 0),
            'amenities' => array_values($data['amenities'] ?? []),
        ];
    }
}
