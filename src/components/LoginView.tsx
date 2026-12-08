import { useState } from 'react';
import { ArrowRight, ChefHat, GraduationCap, ShoppingBag, User } from 'lucide-react';
import type { UserAccount } from '../types/quickbite';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';

interface LoginViewProps {
  users: UserAccount[];
  darkMode: boolean;
  onToggleDark: () => void;
  onLogin: (user: UserAccount) => void;
}

const PRIMARY_DEMO_CARDS = [
  { username: 'student1', roleTag: 'STUDENT APP', icon: ShoppingBag },
  { username: 'canteen1', roleTag: 'CANTEEN STAFF', icon: ChefHat },
  { username: 'admin1', roleTag: 'COLLEGE ADMIN', icon: GraduationCap },
] as const;

const EXTRA_CANTEEN_ACCOUNTS = [
  { username: 'canteen2', label: 'canteen2 · Food Court' },
  { username: 'canteen3', label: 'canteen3 · Hostel Canteen' },
  { username: 'canteen4', label: 'canteen4 · Cafe Corner' },
  { username: 'student2', label: 'student2 · Isolation Test' },
] as const;

export function LoginView({ users, darkMode, onToggleDark, onLogin }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [gmailLoading, setGmailLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = username.trim().toLowerCase();
    if (!cleaned) {
      setError('Please enter your Student ID or Username.');
      return;
    }
    const found = users.find(
      (u) => u.username.toLowerCase() === cleaned || u.email.toLowerCase() === cleaned
    );
    if (!found) {
      setError('Account not found. Try student1, canteen1–canteen4, or admin1.');
      return;
    }
    if (!found.active) {
      setError('This account has been suspended by the College Admin.');
      return;
    }
    setError(null);
    onLogin(found);
  };

  const handleQuickFill = (demoUsername: string) => {
    setUsername(demoUsername);
    setError(null);
  };

  const handleGmailDemo = () => {
    setGmailLoading(true);
    setError(null);
    const demoStudent = users.find((u) => u.username === 'student1' && u.active);
    window.setTimeout(() => {
      setGmailLoading(false);
      if (demoStudent) {
        onLogin(demoStudent);
      } else {
        setError('Student account is currently inactive.');
      }
    }, 260);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF8F0] dark:bg-[#14110F] text-[#1C1917] dark:text-[#FFFBF5] theme-surface">
      {/* Clean Top Bar matching QuickBite Campus reference */}
      <header className="w-full px-5 sm:px-8 py-5">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <BrandLogo variant="inline" />
          <ThemeToggle darkMode={darkMode} onToggle={onToggleDark} />
        </div>
      </header>

      {/* Centered Spacious Sign-In Card */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 sm:px-6 pb-12 pt-2">
        <section
          aria-labelledby="login-heading"
          className="w-full max-w-[920px] rounded-[28px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 sm:p-10 shadow-[0_10px_36px_rgba(28,25,23,0.04)] theme-surface"
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#78716C] dark:text-[#A8A29E]">
              SIGN IN
            </p>
            <h1
              id="login-heading"
              className="mt-2 font-display text-3xl sm:text-[36px] font-extrabold tracking-[-0.03em] leading-[1.12] text-[#1C1917] dark:text-[#FFFBF5]"
            >
              Skip the canteen queue.
            </h1>
            <p className="mt-2 text-sm sm:text-[15px] text-[#6B625B] dark:text-[#A8A29E]">
              Enter your campus ID to open your dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-username"
                className="block text-[11px] font-bold uppercase tracking-[0.15em] text-[#6B625B] dark:text-[#A8A29E] mb-2"
              >
                STUDENT ID / USERNAME
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#78716C] dark:text-[#A8A29E]"
                  aria-hidden="true"
                />
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="student1"
                  autoComplete="username"
                  className="w-full rounded-2xl border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] pl-11 pr-4 py-3.5 text-sm sm:text-[15px] font-medium text-[#1C1917] dark:text-[#FFFBF5] placeholder:text-[#9A9086] dark:placeholder:text-[#78716C] focus:border-[#BC3D0A] dark:focus:border-[#FB923C] focus:outline-none focus:ring-2 focus:ring-[#BC3D0A]/15"
                />
              </div>
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] dark:hover:bg-[#C2410C] px-5 py-3.5 text-sm sm:text-[15px] font-bold text-white transition-colors cursor-pointer shadow-[0_4px_14px_rgba(188,61,10,0.22)]"
            >
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* OR Divider */}
          <div className="my-6 flex items-center gap-4 text-[11px] font-bold uppercase tracking-[0.18em] text-[#78716C] dark:text-[#A8A29E]">
            <span className="h-px flex-1 bg-[#EFE2D5] dark:bg-[#332B26]" />
            <span>OR</span>
            <span className="h-px flex-1 bg-[#EFE2D5] dark:bg-[#332B26]" />
          </div>

          {/* Continue with Gmail (Demo) */}
          <button
            type="button"
            onClick={handleGmailDemo}
            disabled={gmailLoading}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] hover:bg-[#FFF1E1] dark:hover:bg-[#26201C] px-5 py-3.5 text-sm sm:text-[15px] font-bold text-[#1C1917] dark:text-[#FFFBF5] transition-colors cursor-pointer disabled:opacity-60"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>{gmailLoading ? 'Signing in with Google...' : 'Continue with Google'}</span>
          </button>

          {/* Quick Sign-In IDs */}
          <div className="mt-7">
            <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#6B625B] dark:text-[#A8A29E] mb-3">
              QUICK SIGN-IN
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PRIMARY_DEMO_CARDS.map((card) => {
                const Icon = card.icon;
                const selected = username.trim().toLowerCase() === card.username;
                return (
                  <button
                    key={card.username}
                    type="button"
                    onClick={() => handleQuickFill(card.username)}
                    className={`flex flex-col items-start rounded-2xl border px-4 py-3.5 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-[#BC3D0A] bg-[#FFF1E3] dark:border-[#FB923C] dark:bg-[#2B1D14] ring-1 ring-[#BC3D0A]/25'
                        : 'border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] hover:border-[#BC3D0A]/50'
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[#6B625B] dark:text-[#A8A29E] mb-2" />
                    <span className="font-mono-num text-sm font-bold text-[#1C1917] dark:text-[#FFFBF5]">
                      {card.username}
                    </span>
                    <span className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A8A29E]">
                      {card.roleTag}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Additional Campus Accounts */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-[#78716C] dark:text-[#A8A29E] mr-1">
                More campus accounts:
              </span>
              {EXTRA_CANTEEN_ACCOUNTS.map((acc) => {
                const selected = username.trim().toLowerCase() === acc.username;
                return (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => handleQuickFill(acc.username)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#BC3D0A] bg-[#BC3D0A] text-white'
                        : 'border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] text-[#57534E] dark:text-[#A8A29E] hover:border-[#BC3D0A]/60'
                    }`}
                  >
                    {acc.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-6 text-xs text-[#78716C] dark:text-[#A8A29E]">
            Instant campus sign-in — switch seamlessly across student, canteen staff, and admin portals.
          </p>
        </section>
      </main>
    </div>
  );
}
