import type { ReactNode } from 'react';
import { LogOut, ShoppingBag } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';

export interface NavItem {
  id: string;
  label: string;
  count?: number;
  icon?: ReactNode;
}

interface AppTopBarProps {
  navItems: NavItem[];
  activeNav: string;
  onSelectNav: (id: string) => void;
  darkMode: boolean;
  onToggleDark: () => void;
  userName: string;
  roleLabel?: string;
  onLogout: () => void;
  cartCount?: number;
  onOpenCart?: () => void;
}

export function AppTopBar({
  navItems,
  activeNav,
  onSelectNav,
  darkMode,
  onToggleDark,
  userName,
  roleLabel = 'STUDENT',
  onLogout,
  cartCount,
  onOpenCart,
}: AppTopBarProps) {
  return (
    <header className="sticky top-0 z-30 w-full border-b border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0]/95 dark:bg-[#14110F]/95 backdrop-blur-md theme-surface">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 sm:gap-6 px-4 sm:px-6 py-3">
        {/* Zone 1: Golden ChefHat + QuickBite CAMPUS */}
        <button
          type="button"
          onClick={() => onSelectNav(navItems[0]?.id ?? 'home')}
          className="cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BC3D0A]"
          aria-label="QuickBite Campus Home"
        >
          <BrandLogo variant="stacked" />
        </button>

        {/* Zone 2: Floating Segmented Pill Navigation (Desktop) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1 rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-1.5 shadow-[0_2px_12px_rgba(28,25,23,0.04)]"
        >
          {navItems.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#BC3D0A] dark:bg-[#EA580C] text-white shadow-[0_2px_8px_rgba(188,61,10,0.28)]'
                    : 'text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FFFBF5]'
                }`}
              >
                {item.icon ? <span className="shrink-0">{item.icon}</span> : null}
                <span>{item.label}</span>
                {typeof item.count === 'number' && item.count > 0 ? (
                  <span
                    className={`font-mono-num text-[11px] font-bold rounded-full px-1.5 py-0.5 leading-none ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#FFF5EA] dark:bg-[#29221E] text-[#BC3D0A] dark:text-[#FB923C]'
                    }`}
                  >
                    {item.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Cart, Theme Toggle, User Identity & Circular Sign-Out */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {onOpenCart ? (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open cart with ${cartCount ?? 0} items`}
              className="inline-flex items-center gap-2 rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] dark:hover:bg-[#C2410C] px-3.5 py-2 text-xs sm:text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_2px_8px_rgba(188,61,10,0.22)]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Tray</span>
              <span className="font-mono-num">({cartCount ?? 0})</span>
            </button>
          ) : null}

          <ThemeToggle darkMode={darkMode} onToggle={onToggleDark} />

          <div className="hidden lg:flex flex-col items-end leading-tight pl-1">
            <span className="text-sm font-bold text-[#1C1917] dark:text-[#FFFBF5] max-w-[150px] truncate">
              {userName}
            </span>
            <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#78716C] dark:text-[#A8A29E]">
              {roleLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            aria-label={`Sign out ${userName}`}
            title={`Sign out (${userName})`}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] hover:border-[#BC3D0A] hover:text-[#BC3D0A] dark:hover:border-[#FB923C] dark:hover:text-[#FB923C] text-[#57534E] dark:text-[#A8A29E] transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Compact Mobile Navigation Strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-1.5 overflow-x-auto border-t border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] px-3 py-2"
      >
        {navItems.map((item) => {
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectNav(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#BC3D0A] text-white dark:bg-[#EA580C]'
                  : 'border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] text-[#57534E] dark:text-[#A8A29E]'
              }`}
            >
              {item.icon ? <span className="shrink-0">{item.icon}</span> : null}
              <span>{item.label}</span>
              {typeof item.count === 'number' && item.count > 0 ? ` (${item.count})` : ''}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
