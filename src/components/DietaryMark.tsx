import type { DietaryType } from '../types/quickbite';

interface DietaryMarkProps {
  dietary: DietaryType;
  isSweet?: boolean;
  showLabel?: boolean;
}

/**
 * Standard Indian FSSAI-style Veg (green square + circle) & Non-Veg (red square + triangle) mark.
 * Pairs color with explicit text label for color-blind accessibility.
 */
export function DietaryMark({ dietary, isSweet, showLabel = true }: DietaryMarkProps) {
  const isVeg = dietary === 'veg';
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] dark:text-[#A8A29E] whitespace-nowrap">
      <span
        className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border ${
          isVeg
            ? 'border-emerald-600 dark:border-emerald-400'
            : 'border-rose-600 dark:border-rose-400'
        }`}
        aria-hidden="true"
      >
        {isVeg ? (
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
        ) : (
          <span className="h-0 w-0 border-x-[3.5px] border-b-[6px] border-x-transparent border-b-rose-600 dark:border-b-rose-400" />
        )}
      </span>
      {showLabel ? (
        <span>
          {isVeg ? 'Veg' : 'Non-Veg'}
          {isSweet ? ' · Sweet' : ''}
        </span>
      ) : null}
    </span>
  );
}
