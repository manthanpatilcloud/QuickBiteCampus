import { useMemo, useState } from 'react';
import { Clock, QrCode, RotateCcw, Search, Star, Ticket, Volume2, VolumeX } from 'lucide-react';
import type { Canteen, Order } from '../../types/quickbite';
import {
  ORDER_PROGRESS_STAGES,
  canCancelOrder,
  formatCurrency,
  formatTimeShort,
} from '../../utils/quickbiteLogic';
import { QrCodeSvg } from '../QrCodeSvg';

interface TokenBoardViewProps {
  allCampusOrders: Order[];
  myOrders: Order[];
  canteens: Canteen[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onReorder: (order: Order) => void;
  onCancelOrder: (orderId: string) => void;
  onSubmitFeedback: (payload: {
    orderId: string;
    canteenId: string;
    rating: number;
    comment: string;
    type: 'review' | 'complaint';
  }) => void;
  onShowNotice: (notice: { tone: 'success' | 'warn'; text: string }) => void;
  onOpenOrderPass?: (order: Order) => void;
}

const SHORT_STAGE_LABELS = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'COLLECTED'] as const;

function shortCanteenName(name: string): string {
  const upper = name.toUpperCase();
  if (upper.includes('MAIN')) return 'MAIN';
  if (upper.includes('FOOD COURT')) return 'FOOD COURT';
  if (upper.includes('HOSTEL')) return 'HOSTEL';
  if (upper.includes('CAFE')) return 'CAFE';
  return upper;
}

function TokenCard({
  order,
  isMine,
  onOpenOrderPass,
}: {
  order: Order;
  isMine: boolean;
  onOpenOrderPass?: (order: Order) => void;
}) {
  const stageIdx = Math.max(0, ORDER_PROGRESS_STAGES.indexOf(order.stage));
  const isExpress = order.items.every((i) => i.prepMinutes <= 5);

  return (
    <article className="rounded-[22px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5 space-y-4 shadow-[0_2px_12px_rgba(28,25,23,0.03)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono-num text-xl font-bold tracking-tight text-[#1C1917] dark:text-[#FFFBF5]">
            {order.token}
          </p>
          <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A8A29E]">
            {shortCanteenName(order.canteenName)}
          </p>
          <p className="mt-1 text-xs sm:text-sm text-[#57534E] dark:text-[#A8A29E]">
            {order.items.map((i) => `${i.quantity}× ${i.name}`).join(' · ')}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isMine && onOpenOrderPass ? (
            <button
              type="button"
              onClick={() => onOpenOrderPass(order)}
              className="inline-flex items-center gap-1 rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-white cursor-pointer"
            >
              {order.paymentMethod === 'ONLINE' ? (
                <>
                  <QrCode className="h-3 w-3" />
                  <span>Show QR</span>
                </>
              ) : (
                <>
                  <Ticket className="h-3 w-3" />
                  <span>Show Token</span>
                </>
              )}
            </button>
          ) : null}
          {isExpress ? (
            <span className="inline-flex items-center rounded-full border border-[#F6C8A0] dark:border-amber-700/60 bg-[#FFF5EB] dark:bg-amber-950/35 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#BC3D0A] dark:text-[#FB923C]">
              EXPRESS
            </span>
          ) : null}
        </div>
      </div>

      {/* 5-Stage Horizontal Segmented Progress Bar */}
      <div className="grid grid-cols-5 gap-1.5" aria-label={`Order stage: ${order.stage}`}>
        {SHORT_STAGE_LABELS.map((label, idx) => {
          const filled = idx <= stageIdx;
          return (
            <div key={label} className="space-y-1.5">
              <div
                className={`h-1.5 w-full rounded-full transition-colors ${
                  filled
                    ? 'bg-[#BC3D0A] dark:bg-[#EA580C]'
                    : 'bg-[#E9DDD1] dark:bg-[#332B26]'
                }`}
              />
              <p
                className={`text-[9px] sm:text-[10px] font-bold tracking-[0.06em] truncate ${
                  filled
                    ? 'text-[#BC3D0A] dark:text-[#FB923C]'
                    : 'text-[#A0968C] dark:text-[#78716C]'
                }`}
              >
                {label}
              </p>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        {order.paymentMethod === 'ONLINE' ? (
          <span className="inline-flex items-center rounded-full border border-[#A7F3D0] dark:border-emerald-800/70 bg-[#ECFDF5] dark:bg-emerald-950/40 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#047857] dark:text-emerald-300">
            PAID · UPI
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full border border-[#FDE68A] dark:border-amber-800/70 bg-[#FEF3C7] dark:bg-amber-950/40 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#B45309] dark:text-amber-300">
            PAY AT COUNTER · COD
          </span>
        )}
        <span className="font-mono-num text-sm font-bold text-[#1C1917] dark:text-[#FFFBF5]">
          {formatCurrency(order.totalAmount)}
        </span>
      </div>
    </article>
  );
}

export function TokenBoardView({
  allCampusOrders,
  myOrders,
  canteens,
  soundEnabled,
  onToggleSound,
  onReorder,
  onCancelOrder,
  onSubmitFeedback,
  onShowNotice,
  onOpenOrderPass,
}: TokenBoardViewProps) {
  const [tokenQuery, setTokenQuery] = useState('');
  const [canteenFilter, setCanteenFilter] = useState<string>('all');
  const [feedbackDrafts, setFeedbackDrafts] = useState<
    Record<string, { rating: number; comment: string; type: 'review' | 'complaint' }>
  >({});
  const myOrderIds = useMemo(() => new Set(myOrders.map((o) => o.id)), [myOrders]);

  // Public anonymized live queue (never exposes other students' personal data)
  const liveQueueOrders = useMemo(() => {
    const q = tokenQuery.trim().toLowerCase();
    return allCampusOrders.filter((o) => {
      if (o.stage === 'Collected' || o.stage === 'Cancelled' || o.stage === 'Rejected') return false;
      if (canteenFilter !== 'all' && o.canteenId !== canteenFilter) return false;
      if (
        q &&
        !o.token.toLowerCase().includes(q) &&
        !o.canteenName.toLowerCase().includes(q) &&
        !o.items.some((i) => i.name.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [allCampusOrders, canteenFilter, tokenQuery]);

  const readyColumn = useMemo(
    () => liveQueueOrders.filter((o) => o.stage === 'Ready for Pickup'),
    [liveQueueOrders]
  );
  const preparingColumn = useMemo(
    () =>
      liveQueueOrders.filter(
        (o) => o.stage === 'Preparing' || o.stage === 'Accepted' || o.stage === 'Order Placed'
      ),
    [liveQueueOrders]
  );

  return (
    <div className="space-y-10">
      {/* Live Campus Token Board matching Screenshot 3 */}
      <section aria-labelledby="token-board-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#78716C] dark:text-[#A8A29E]">
              LIVE TOKEN BOARD
            </p>
            <h1
              id="token-board-heading"
              className="mt-2 font-display text-3xl sm:text-[38px] font-extrabold tracking-[-0.03em] leading-[1.1]"
            >
              Every token in the queue, right now.
            </h1>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex items-center gap-2 self-start rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] px-4 py-2 text-xs font-semibold cursor-pointer hover:border-[#BC3D0A]"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#BC3D0A] dark:text-[#FB923C]" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
            <span>Ready Chime: {soundEnabled ? 'On' : 'Off'}</span>
          </button>
        </div>

        {/* Rounded Search Input */}
        <div className="relative max-w-2xl">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#78716C] dark:text-[#A8A29E]"
            aria-hidden="true"
          />
          <label htmlFor="token-search" className="sr-only">
            Search a token
          </label>
          <input
            id="token-search"
            type="search"
            value={tokenQuery}
            onChange={(e) => setTokenQuery(e.target.value)}
            placeholder="Search a token, e.g. MC-103"
            className="w-full rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] pl-11 pr-5 py-3 text-sm font-medium placeholder:text-[#9A9086] focus:border-[#BC3D0A] dark:focus:border-[#FB923C] focus:outline-none shadow-[0_2px_10px_rgba(28,25,23,0.03)]"
          />
        </div>

        {/* Canteen Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCanteenFilter('all')}
            className={`rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              canteenFilter === 'all'
                ? 'bg-[#BC3D0A] dark:bg-[#EA580C] text-white'
                : 'border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] text-[#57534E] dark:text-[#A8A29E] hover:border-[#BC3D0A]/50'
            }`}
          >
            All canteens
          </button>
          {canteens.map((c) => {
            const active = canteenFilter === c.id;
            const shortLabel =
              c.name === 'Main Canteen'
                ? 'Main'
                : c.name === 'Hostel Canteen'
                ? 'Hostel'
                : c.name === 'Cafe Corner'
                ? 'Cafe'
                : c.name;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCanteenFilter(c.id)}
                className={`rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#BC3D0A] dark:bg-[#EA580C] text-white'
                    : 'border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] text-[#57534E] dark:text-[#A8A29E] hover:border-[#BC3D0A]/50'
                }`}
              >
                {shortLabel}
              </button>
            );
          })}
        </div>

        {/* Two-Column Kanban Token Board */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Column 1: READY FOR PICKUP */}
          <div className="rounded-[28px] border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFFDF9] dark:bg-[#1A1613] p-5 space-y-4">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
                <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#1C1917] dark:text-[#FFFBF5]">
                  READY FOR PICKUP
                </h2>
              </div>
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] px-2 font-mono-num text-xs font-bold text-[#1C1917] dark:text-[#FFFBF5]">
                {readyColumn.length}
              </span>
            </div>

            {readyColumn.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E6D6C5] dark:border-[#332B26] p-8 text-center text-xs text-[#78716C] dark:text-[#A8A29E]">
                No tokens waiting at the pickup counter right now.
              </div>
            ) : (
              <div className="space-y-3.5">
                {readyColumn.map((order) => (
                  <TokenCard
                    key={order.id}
                    order={order}
                    isMine={myOrderIds.has(order.id)}
                    onOpenOrderPass={onOpenOrderPass}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Column 2: PREPARING & IN QUEUE */}
          <div className="rounded-[28px] border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFFDF9] dark:bg-[#1A1613] p-5 space-y-4">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#BC3D0A] dark:bg-[#FB923C]" aria-hidden="true" />
                <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#1C1917] dark:text-[#FFFBF5]">
                  PREPARING &amp; IN QUEUE
                </h2>
              </div>
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] px-2 font-mono-num text-xs font-bold text-[#1C1917] dark:text-[#FFFBF5]">
                {preparingColumn.length}
              </span>
            </div>

            {preparingColumn.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E6D6C5] dark:border-[#332B26] p-8 text-center text-xs text-[#78716C] dark:text-[#A8A29E]">
                Kitchen queue is currently clear.
              </div>
            ) : (
              <div className="space-y-3.5">
                {preparingColumn.map((order) => (
                  <TokenCard
                    key={order.id}
                    order={order}
                    isMine={myOrderIds.has(order.id)}
                    onOpenOrderPass={onOpenOrderPass}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Private Student Pickup Passes, Cancellation, Reorder & Ratings */}
      <section aria-labelledby="my-orders-heading" className="space-y-5 pt-4 border-t border-[#EFE2D5] dark:border-[#332B26]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#78716C] dark:text-[#A8A29E]">
            YOUR PERSONAL PASSES
          </p>
          <h2
            id="my-orders-heading"
            className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.03em]"
          >
            My Pickup QRs, Order History &amp; Reviews
          </h2>
          <p className="mt-1 text-sm text-[#6B625B] dark:text-[#A8A29E]">
            Present your Pickup QR or COD token at the counter, cancel newly placed orders, or reorder in one tap.
          </p>
        </div>

        {myOrders.length === 0 ? (
          <div className="rounded-[26px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-10 text-center">
            <p className="font-display text-lg font-bold">No orders placed yet</p>
            <p className="mt-1 text-sm text-[#6B625B] dark:text-[#A8A29E]">
              Place an order from your nearest canteen to see your Pickup QR and live status log here.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {myOrders.map((order) => {
              const stageIdx = ORDER_PROGRESS_STAGES.indexOf(order.stage);
              const cancellable = canCancelOrder(order);
              const draft = feedbackDrafts[order.id] ?? {
                rating: 5,
                comment: '',
                type: 'review' as const,
              };

              return (
                <article
                  key={order.id}
                  className="rounded-[26px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5 sm:p-6 space-y-5 shadow-[0_2px_12px_rgba(28,25,23,0.03)] theme-surface"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#EFE2D5] dark:border-[#332B26]">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6B625B] dark:text-[#A8A29E]">
                        <span className="font-mono-num text-base font-bold text-[#BC3D0A] dark:text-[#FB923C]">
                          Token {order.token}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-[#1C1917] dark:text-[#FFFBF5]">
                          {order.canteenName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">
                          {order.paymentStatus === 'PAID' ? 'PAID · UPI' : 'PAY AT COUNTER · COD'}
                        </span>
                        {order.isGroupOrder ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Group ({order.groupMembers?.join(', ')})</span>
                          </>
                        ) : null}
                      </div>

                      <p className="text-xs text-[#6B625B] dark:text-[#A8A29E]">
                        Placed {formatTimeShort(order.createdAt)} · Stage:{' '}
                        <strong className="text-[#1C1917] dark:text-[#FFFBF5]">{order.stage}</strong>
                        {order.freeGiftClaimed ? ` · Free Gift: ${order.freeGiftClaimed}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-lg font-bold mr-2">
                        {formatCurrency(order.totalAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onReorder(order)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] hover:border-[#BC3D0A] px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reorder</span>
                      </button>

                      {order.stage !== 'Collected' &&
                      order.stage !== 'Cancelled' &&
                      order.stage !== 'Rejected' ? (
                        <button
                          type="button"
                          disabled={!cancellable}
                          onClick={() => onCancelOrder(order.id)}
                          className={`rounded-full px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
                            cancellable
                              ? 'border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer'
                              : 'border border-[#EFE2D5] dark:border-[#332B26] text-[#78716C] dark:text-[#A8A29E] opacity-55 cursor-not-allowed'
                          }`}
                        >
                          {cancellable ? 'Cancel Order' : 'Cancel Locked'}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {/* 5-Stage Progress Bar */}
                  {order.stage !== 'Cancelled' && order.stage !== 'Rejected' ? (
                    <div className="grid grid-cols-5 gap-2">
                      {SHORT_STAGE_LABELS.map((label, idx) => {
                        const completed = stageIdx >= idx;
                        return (
                          <div key={label} className="space-y-1.5">
                            <div
                              className={`h-2 w-full rounded-full ${
                                completed
                                  ? 'bg-[#BC3D0A] dark:bg-[#EA580C]'
                                  : 'bg-[#E9DDD1] dark:bg-[#332B26]'
                              }`}
                            />
                            <p
                              className={`text-[10px] font-bold tracking-[0.08em] ${
                                completed
                                  ? 'text-[#BC3D0A] dark:text-[#FB923C]'
                                  : 'text-[#A0968C] dark:text-[#78716C]'
                              }`}
                            >
                              {label}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      This order was {order.stage.toLowerCase()}.
                    </p>
                  )}

                  {/* Details + Status Log + Pickup QR */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-5 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A8A29E]">
                        Ordered Items
                      </p>
                      <ul className="space-y-1.5 text-sm">
                        {order.items.map((item) => (
                          <li key={item.menuItemId} className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium">
                              {item.quantity}× {item.name}
                              {item.assignedTo ? ` (${item.assignedTo})` : ''}
                            </span>
                            <span className="font-mono-num text-xs text-[#6B625B] dark:text-[#A8A29E]">
                              {formatCurrency(item.price * item.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {order.freeGiftClaimed ? (
                        <p className="text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                          + {order.freeGiftClaimed} (50 pts Redeemed)
                        </p>
                      ) : null}
                    </div>

                    <div className="lg:col-span-4 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A8A29E]">
                        Status Log
                      </p>
                      <ul className="space-y-1.5 text-xs">
                        {order.statusLog.map((entry, i) => (
                          <li key={`${entry.stage}-${i}`} className="flex items-start gap-2">
                            <Clock className="h-3.5 w-3.5 text-[#BC3D0A] dark:text-[#FB923C] mt-0.5 shrink-0" />
                            <div>
                              <span className="font-semibold">{entry.stage}</span>{' '}
                              <span className="font-mono-num text-[#6B625B] dark:text-[#A8A29E]">
                                {formatTimeShort(entry.timestamp)}
                              </span>
                              {entry.note ? (
                                <p className="text-[#6B625B] dark:text-[#A8A29E]">{entry.note}</p>
                              ) : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="lg:col-span-3 flex flex-col items-center justify-center rounded-2xl border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] p-4 text-center">
                      {order.paymentMethod === 'ONLINE' && order.qrPayload ? (
                        <>
                          <QrCodeSvg
                            payload={order.qrPayload}
                            size={112}
                            label={`PICKUP QR · ${order.token}`}
                          />
                          <p className="mt-1.5 text-[11px] text-[#047857] dark:text-emerald-400 font-bold">
                            PAID · Scan at Counter
                          </p>
                        </>
                      ) : (
                        <div className="py-3 space-y-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#B45309] dark:text-[#FBBF24]">
                            PAY AT COUNTER · COD
                          </p>
                          <p className="font-mono-num text-2xl font-bold text-[#BC3D0A] dark:text-[#FB923C]">
                            {order.token}
                          </p>
                          <p className="text-xs text-[#6B625B] dark:text-[#A8A29E]">
                            Pay {formatCurrency(order.totalAmount)} when collecting
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Post-Order Rating & Feedback */}
                  {order.stage === 'Collected' && !order.ratingSubmitted ? (
                    <div className="pt-4 border-t border-[#EFE2D5] dark:border-[#332B26] space-y-3">
                      <p className="text-xs font-bold">Rate your {order.canteenName} experience</p>
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-1" role="group" aria-label="Star rating">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              aria-label={`Rate ${star} stars`}
                              onClick={() =>
                                setFeedbackDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: { ...draft, rating: star },
                                }))
                              }
                              className="p-1 cursor-pointer"
                            >
                              <Star
                                className={`h-4 w-4 ${
                                  star <= draft.rating
                                    ? 'fill-[#F59E0B] text-[#F59E0B]'
                                    : 'text-[#78716C]/40'
                                }`}
                              />
                            </button>
                          ))}
                        </div>

                        <select
                          aria-label="Feedback type"
                          value={draft.type}
                          onChange={(e) =>
                            setFeedbackDrafts((prev) => ({
                              ...prev,
                              [order.id]: {
                                ...draft,
                                type: e.target.value as 'review' | 'complaint',
                              },
                            }))
                          }
                          className="rounded-xl border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] px-3 py-1.5 text-xs"
                        >
                          <option value="review">Review</option>
                          <option value="complaint">Complaint</option>
                        </select>

                        <input
                          type="text"
                          value={draft.comment}
                          onChange={(e) =>
                            setFeedbackDrafts((prev) => ({
                              ...prev,
                              [order.id]: { ...draft, comment: e.target.value },
                            }))
                          }
                          placeholder="Share taste, wait time, or hygiene feedback..."
                          className="flex-1 min-w-[200px] rounded-xl border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] px-3.5 py-2 text-xs focus:border-[#BC3D0A] focus:outline-none"
                        />

                        <button
                          type="button"
                          onClick={() => {
                            if (!draft.comment.trim()) {
                              onShowNotice({
                                tone: 'warn',
                                text: 'Please write a brief comment before submitting feedback.',
                              });
                              return;
                            }
                            onSubmitFeedback({
                              orderId: order.id,
                              canteenId: order.canteenId,
                              rating: draft.rating,
                              comment: draft.comment.trim(),
                              type: draft.type,
                            });
                            onShowNotice({
                              tone: 'success',
                              text: `Thank you! Feedback submitted for ${order.canteenName}.`,
                            });
                          }}
                          className="rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                        >
                          Submit Rating
                        </button>
                      </div>
                    </div>
                  ) : order.ratingSubmitted ? (
                    <p className="pt-3 border-t border-[#EFE2D5] dark:border-[#332B26] text-xs text-[#047857] dark:text-emerald-400 font-semibold">
                      Feedback submitted — thank you for helping improve campus dining.
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
