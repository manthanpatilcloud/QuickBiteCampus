import type { MenuItem } from '../../types/quickbite';
import type { PriceComparisonRow } from '../../utils/quickbiteLogic';
import { formatCurrency } from '../../utils/quickbiteLogic';

interface ComparePricesViewProps {
  priceMatrix: PriceComparisonRow[];
  menuItems: MenuItem[];
  onOrderItem: (item: MenuItem) => void;
}

function getShortCanteenLabel(name: string): string {
  const upper = name.toUpperCase();
  if (upper.includes('MAIN')) return 'MAIN';
  if (upper.includes('FOOD COURT')) return 'FOOD COURT';
  if (upper.includes('HOSTEL')) return 'HOSTEL';
  if (upper.includes('CAFE')) return 'CAFE';
  return upper;
}

export function ComparePricesView({ priceMatrix, menuItems, onOrderItem }: ComparePricesViewProps) {
  return (
    <section aria-labelledby="compare-heading" className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#78716C] dark:text-[#A8A29E]">
          COMPARE PRICES
        </p>
        <h1
          id="compare-heading"
          className="mt-2 font-display text-3xl sm:text-[38px] font-extrabold tracking-[-0.03em] leading-[1.1]"
        >
          Same dish, four counters.
        </h1>
        <p className="mt-2 max-w-2xl text-sm sm:text-[15px] text-[#6B625B] dark:text-[#A8A29E]">
          Six dishes are served across the campus at different prices. The lowest counter for each is
          highlighted — the walk is usually worth it.
        </p>
      </div>

      <div className="space-y-4">
        {priceMatrix.map((row) => {
          const savings = Math.max(0, row.highestPrice - row.lowestPrice);
          return (
            <article
              key={row.sharedKey}
              className="rounded-[26px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5 sm:p-6 shadow-[0_4px_20px_rgba(28,25,23,0.03)] theme-surface"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1C1917] dark:text-[#FFFBF5]">
                    {row.itemName}
                  </h2>
                  <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A8A29E]">
                    SOLD AT {row.entries.length} CANTEENS
                  </p>
                </div>

                {savings > 0 ? (
                  <span className="inline-flex items-center rounded-full border border-[#A7F3D0] dark:border-emerald-800/70 bg-[#ECFDF5] dark:bg-emerald-950/40 px-3.5 py-1 font-mono-num text-xs font-bold text-[#047857] dark:text-emerald-300">
                    SAVE {formatCurrency(savings)}
                  </span>
                ) : null}
              </div>

              <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
                {row.entries.map((entry) => {
                  const fullItem = menuItems.find((m) => m.id === entry.menuItemId);
                  const canOrder = entry.inStock && Boolean(fullItem);
                  return (
                    <button
                      key={entry.menuItemId}
                      type="button"
                      disabled={!canOrder}
                      onClick={() => {
                        if (fullItem) onOrderItem(fullItem);
                      }}
                      aria-label={`Order ${row.itemName} from ${entry.canteenName} for ${formatCurrency(entry.price)}`}
                      className={`group flex flex-col items-center justify-center rounded-2xl border px-4 py-4 text-center transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        entry.isLowest
                          ? 'border-[#BC3D0A] dark:border-[#FB923C] bg-[#FFF2E6] dark:bg-[#2C1D13] shadow-[0_2px_12px_rgba(188,61,10,0.08)] hover:bg-[#FFE9D5] dark:hover:bg-[#382418]'
                          : 'border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] hover:border-[#BC3D0A]/50 hover:bg-[#FFF3E6] dark:hover:bg-[#26201C]'
                      }`}
                    >
                      <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B625B] dark:text-[#A8A29E]">
                        {getShortCanteenLabel(entry.canteenName)}
                      </span>
                      <span
                        className={`mt-1.5 font-mono-num text-xl font-bold ${
                          entry.isLowest
                            ? 'text-[#BC3D0A] dark:text-[#FB923C]'
                            : 'text-[#1C1917] dark:text-[#FFFBF5]'
                        }`}
                      >
                        {formatCurrency(entry.price)}
                      </span>
                      <span
                        className={`mt-1 text-[10px] font-bold uppercase tracking-[0.16em] ${
                          !entry.inStock
                            ? 'text-rose-600 dark:text-rose-400'
                            : entry.isLowest
                            ? 'text-[#BC3D0A] dark:text-[#FB923C]'
                            : 'text-[#78716C] dark:text-[#A8A29E]'
                        }`}
                      >
                        {!entry.inStock ? 'OUT OF STOCK' : entry.isLowest ? 'LOWEST' : 'AVAILABLE'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
