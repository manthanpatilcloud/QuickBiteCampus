import { Moon, Sun } from 'lucide-react';

interface ThemeToggleProps {
  darkMode: boolean;
  onToggle: () => void;
}

export function ThemeToggle({ darkMode, onToggle }: ThemeToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={darkMode}
      className="relative inline-flex h-10 w-[76px] shrink-0 items-center rounded-full border border-[#F3E8DC] dark:border-[#332B26] bg-[#FDF4E7] dark:bg-[#29221E] p-1 transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F97316] cursor-pointer"
    >
      <span className="sr-only">{darkMode ? 'Dark mode active' : 'Light mode active'}</span>
      <span
        className={`pointer-events-none flex h-8 w-8 items-center justify-center rounded-full bg-[#F97316] dark:bg-[#FB923C] text-white dark:text-[#14110F] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          darkMode ? 'translate-x-9' : 'translate-x-0'
        }`}
      >
        {darkMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      </span>
      <span className="pointer-events-none absolute left-2.5 text-[#57534E] dark:text-[#A8A29E] opacity-60">
        {darkMode ? <Sun className="h-3.5 w-3.5" /> : null}
      </span>
      <span className="pointer-events-none absolute right-2.5 text-[#57534E] dark:text-[#A8A29E] opacity-60">
        {!darkMode ? <Moon className="h-3.5 w-3.5" /> : null}
      </span>
    </button>
  );
}
