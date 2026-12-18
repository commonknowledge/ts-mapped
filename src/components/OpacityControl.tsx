"use client";

import { Input } from "@/shadcn/ui/input";
import { cn } from "@/shadcn/utils";

/** Opacity percentage (0-100) as a range slider with a number input */
export default function OpacityControl({
  id,
  value,
  onChange,
  inputClassName,
}: {
  id?: string;
  value: number;
  onChange: (v: number) => void;
  inputClassName?: string;
}) {
  // Invalid input (e.g. a cleared number field) keeps the current value
  const clampValue = (v: number) =>
    isNaN(v) ? value : Math.round(Math.max(0, Math.min(v, 100)));
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 relative">
        <input
          type="range"
          id={id}
          min="0"
          max="100"
          step="1"
          value={value}
          onChange={(e) => onChange(clampValue(Number(e.target.value)))}
          className="w-full h-2 bg-neutral-200 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-neutral-500 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-sm [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-neutral-500 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:shadow-sm [&::-moz-range-thumb]:appearance-none"
          style={{
            background: `linear-gradient(to right, #737373 0%, #737373 ${value}%, #e5e7eb ${value}%, #e5e7eb 100%)`,
          }}
        />
      </div>
      <Input
        type="number"
        min="0"
        max="100"
        value={value}
        onChange={(e) => onChange(clampValue(Number(e.target.value)))}
        className={cn("w-16", inputClassName)}
      />
    </div>
  );
}
