import { ChefHat } from 'lucide-react';

interface BrandLogoProps {
  variant?: 'stacked' | 'inline';
  size?: 'sm' | 'md';
}

export function BrandLogo({ variant = 'stacked', size = 'md' }: BrandLogoProps) {
  const iconBoxClass =
    size === 'sm' ? 'h-9 w-9 rounded-[12px]' : 'h-10 w-10 sm:h-11 sm:w-11 rounded-[14px]';
  const hatClass = size === 'sm' ? 'h-5 w-5' : 'h-5 w-5 sm:h-[22px] sm:w-[22px]';

  return (
    <span className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 select-none">
      <span
        className={`flex ${iconBoxClass} items-center justify-center bg-gradient-to-br from-[#FFD460] via-[#FDBB2D] to-[#F59E0B] text-[#261A10] shadow-[0_2px_8px_rgba(245,158,11,0.28)]`}
        aria-hidden="true"
      >
        <ChefHat className={hatClass} strokeWidth={2.1} />
      </span>

      {variant === 'inline' ? (
        <span className="font-display text-[19px] sm:text-[21px] font-extrabold tracking-[-0.03em] text-[#1C1917] dark:text-[#FFFBF5]">
          QuickBite Campus
        </span>
      ) : (
        <span className="flex flex-col leading-none text-left">
          <span className="font-display text-[19px] sm:text-[20px] font-extrabold tracking-[-0.035em] text-[#1C1917] dark:text-[#FFFBF5]">
            QuickBite
          </span>
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#78716C] dark:text-[#A8A29E]">
            CAMPUS
          </span>
        </span>
      )}
    </span>
  );
}
