<?php

namespace App\Support\Ingredients;

class ParsedIngredient
{
    public function __construct(
        public readonly string $raw,
        public readonly string $name,
        public readonly ?float $quantity,
        public readonly ?float $minQuantity,
        public readonly ?float $maxQuantity,
        public readonly ?string $unit,
    ) {
    }

    public function combineKey(): string
    {
        return mb_strtolower($this->name).'|'.mb_strtolower($this->unit ?? '');
    }

    public function toArray(): array
    {
        return [
            'raw' => $this->raw,
            'name' => $this->name,
            'quantity' => $this->quantity,
            'min_quantity' => $this->minQuantity,
            'max_quantity' => $this->maxQuantity,
            'unit' => $this->unit,
        ];
    }
}
