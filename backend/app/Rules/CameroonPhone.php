<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class CameroonPhone implements ValidationRule
{
    public function __construct(private ?string $provider = null) {}

    /** Accepts "+237 6XX XX XX XX", "2376..." or "6..." and returns the local digits. */
    public static function normalize(mixed $phone): string
    {
        $digits = preg_replace('/\D/', '', is_string($phone) ? $phone : '');

        return preg_replace('/^(00)?237(?=\d{9}$)/', '', $digits);
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $number = self::normalize($value);
        $operator = $this->provider ? config("vila.payments.providers.{$this->provider}") : null;

        if (! preg_match('/^6\d{8}$/', $number)) {
            $fail('Enter a Cameroonian mobile number of 9 digits starting with 6.');
        } elseif ($operator && ! preg_match($operator['pattern'], $number)) {
            $fail("This number is not an {$operator['label']} number.");
        }
    }
}
