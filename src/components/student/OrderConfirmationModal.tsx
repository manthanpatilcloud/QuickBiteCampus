import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Clock, Gift, QrCode, Sparkles, Star, Ticket, X } from 'lucide-react';
import type { Order } from '../../types/quickbite';
import { canClaimFreeGift, formatCurrency, formatTimeShort } from '../../utils/quickbiteLogic';
import { QrCodeSvg } from '../QrCodeSvg';

interface OrderConfirmationModalProps {
  order: Order | null;
  currentLoyaltyPoints: number;
  celebrate?: boolean;
  onClose: () => void;
  onViewTokenBoard: () => void;
}

const CONFETTI_BURST = [
  { x: -135, y: -62, rotate: -48, color: '#F97316', size: 8, delay: 0.04 },
  { x: -95, y: -88, rotate: 32, color: '#F59E0B', size: 10, delay: 0.08 },
  { x: -46, y: -96, rotate: -22, color: '#10B981', size: 7, delay: 0.02 },
  { x: 0, y: -104, rotate: 45, color: '#BC3D0A', size: 9, delay: 0.06 },
  { x: 48, y: -95, rotate: 62, color: '#F59E0B', size: 8, delay: 0.03 },
  { x: 96, y: -86, rotate: -38, color: '#10B981', size: 10, delay: 0.09 },
  { x: 138, y: -58, rotate: 54, color: '#F97316', size: 8, delay: 0.05 },
  { x: -120, y: -18, rotate: 75, color: '#FBBF24', size: 7, delay: 0.11 },
  { x: 122, y: -14, rotate: -65, color: '#FBBF24', size: 7, delay: 0.1 },
  { x: -72, y: -50, rotate: 18, color: '#FB923C', size: 6, delay: 0.07 },
  { x: 74, y: -48, rotate: -28, color: '#34D399', size: 6, delay: 0.08 },
  { x: 16, y: -74, rotate: 82, color: '#F97316', size: 6, delay: 0.05 },
] as const;

export function OrderConfirmationModal({
  order,
  currentLoyaltyPoints,
  celebrate = true,
  onClose,
  onViewTokenBoard,
}: OrderConfirmationModalProps) {
  const [animatedPoints, setAnimatedPoints] = useState(0);

  useEffect(() => {
    if (!order) {
      setAnimatedPoints(0);
      return;
    }
    const target = order.pointsEarned;
    if (!celebrate || target <= 0) {
      setAnimatedPoints(target);
      return;
    }

    setAnimatedPoints(0);
    const totalSteps = Math.min(20, Math.max(8, target));
    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      const next = Math.round((target * step) / totalSteps);
      setAnimatedPoints(next);
      if (step >= totalSteps) {
        window.clearInterval(timer);
      }
    }, 32);

    return () => window.clearInterval(timer);
  }, [order, celebrate]);

  const isOnline = order?.paymentMethod === 'ONLINE';
  const qrPayload = order
    ? order.qrPayload ?? `QUICKBITE|${order.token}|${order.canteenId}|${order.totalAmount}|PAID`
    : '';
  const earnedPoints = order?.pointsEarned ?? 0;
  const giftUnlocked = canClaimFreeGift(currentLoyaltyPoints);

  return (
    <AnimatePresence>
      {order ? (
        <motion.div
          key="order-confirmation-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[3px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-pass-heading"
        >
          <motion.div
            key={`order-confirmation-card-${order.id}`}
            initial={{ opacity: 0, scale: 0.84, y: 28 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 16 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24, mass: 0.85 }}
            className="relative w-full max-w-md overflow-visible"
          >
            {/* Celebratory Confetti / Sparkle Burst when payment completes */}
            {celebrate ? (
              <div
                aria-hidden="true"
                data-testid="payment-celebration-burst"
                className="pointer-events-none absolute left-1/2 top-6 z-20"
              >
                {CONFETTI_BURST.map((p, idx) => (
                  <motion.span
                    key={idx}
                    initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
                    animate={{
                      x: p.x,
                      y: [0, p.y, p.y + 38],
                      scale: [0, 1.25, 0.7],
                      opacity: [1, 1, 0],
                      rotate: p.rotate,
                    }}
                    transition={{
                      duration: 1.05,
                      delay: p.delay,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{
                      width: p.size,
                      height: p.size,
                      backgroundColor: p.color,
                    }}
                    className="absolute block rounded-[3px] shadow-xs"
                  />
                ))}
              </div>
            ) : null}

            <div className="max-h-[90vh] overflow-y-auto rounded-[28px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] text-[#1C1917] dark:text-[#FFFBF5] shadow-[0_24px_64px_rgba(28,25,23,0.3)]">
              {/* Top Confirmation Banner */}
              <div
                className={`flex items-start justify-between gap-3 px-6 py-5 border-b ${
                  isOnline
                    ? 'border-emerald-200/80 dark:border-emerald-900/50 bg-[#ECFDF5] dark:bg-emerald-950/35'
                    : 'border-amber-200/80 dark:border-amber-900/50 bg-[#FFF8EB] dark:bg-amber-950/35'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="relative shrink-0">
                    {celebrate ? (
                      <motion.span
                        initial={{ scale: 0.7, opacity: 0.75 }}
                        animate={{ scale: 1.75, opacity: 0 }}
                        transition={{ duration: 0.9, ease: 'easeOut' }}
                        aria-hidden="true"
                        className={`absolute inset-0 rounded-2xl ${
                          isOnline ? 'bg-emerald-500/45' : 'bg-[#F97316]/45'
                        }`}
                      />
                    ) : null}
                    <motion.span
                      initial={celebrate ? { scale: 0, rotate: -25 } : false}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 440, damping: 18, delay: 0.08 }}
                      className={`relative flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-sm ${
                        isOnline ? 'bg-emerald-600' : 'bg-[#BC3D0A] dark:bg-[#EA580C]'
                      }`}
                    >
                      {isOnline ? <QrCode className="h-5 w-5" /> : <Ticket className="h-5 w-5" />}
                    </motion.span>
                  </div>
                  <div>
                    <p
                      className={`text-[10px] font-extrabold uppercase tracking-[0.16em] ${
                        isOnline
                          ? 'text-[#047857] dark:text-emerald-300'
                          : 'text-[#B45309] dark:text-amber-300'
                      }`}
                    >
                      {isOnline
                        ? 'UPI PAYMENT CONFIRMED · QR GENERATED'
                        : 'PAY AT CANTEEN · TOKEN GENERATED'}
                    </p>
                    <h2
                      id="order-pass-heading"
                      className="mt-0.5 font-display text-xl font-extrabold leading-tight"
                    >
                      {isOnline ? 'Payment Done! Pickup QR ready' : 'Order Placed! Token ready'}
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close order confirmation pass"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-white/80 dark:bg-[#1F1A17]/80 hover:border-[#BC3D0A] cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Animated Loyalty Points Earned Pop-Up Card */}
              {earnedPoints > 0 ? (
                <motion.div
                  data-testid="points-earned-banner"
                  initial={{ opacity: 0, y: -12, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 22, delay: 0.18 }}
                  className="mx-6 mt-5 rounded-2xl border border-[#F5C57A] dark:border-amber-700/60 bg-gradient-to-r from-[#FFF7E6] via-[#FFEDD5] to-[#FEF3C7] dark:from-[#2C2014] dark:via-[#322114] dark:to-[#2B2012] p-4 shadow-[0_6px_18px_rgba(245,158,11,0.16)]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <motion.span
                        initial={celebrate ? { scale: 0.4, rotate: -35 } : false}
                        animate={{ scale: [1, 1.16, 1], rotate: [0, 10, 0] }}
                        transition={{ duration: 0.65, delay: 0.25 }}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F59E0B] to-[#EA580C] text-white shadow-sm"
                      >
                        <Sparkles className="h-5 w-5" />
                      </motion.span>
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#B45309] dark:text-amber-300">
                          REWARD POINTS EARNED!
                        </p>
                        <p className="font-display text-base font-extrabold text-[#1C1917] dark:text-[#FFFBF5]">
                          You got{' '}
                          <span className="font-mono-num text-[#BC3D0A] dark:text-[#FBBF24]">
                            +{animatedPoints} pts
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#78716C] dark:text-[#A8A29E]">
                        Balance
                      </p>
                      <p className="inline-flex items-center gap-1 font-mono-num text-sm font-extrabold text-[#B45309] dark:text-amber-300">
                        <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                        <span>{currentLoyaltyPoints} pts</span>
                      </p>
                    </div>
                  </div>

                  {giftUnlocked ? (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.35 }}
                      className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-white/80 dark:bg-[#1F1A17]/80 px-3 py-1.5 text-[11px] font-bold text-[#047857] dark:text-emerald-300"
                    >
                      <Gift className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                      <span>
                        Gift Unlocked! Redeem a Free Coffee or Snack on your next order (-50 pts).
                      </span>
                    </motion.div>
                  ) : null}
                </motion.div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.16 }}
                  className="mx-6 mt-5 flex items-center justify-between gap-3 rounded-2xl border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#181411] px-4 py-3 text-xs"
                >
                  <div className="flex items-center gap-2 text-[#57534E] dark:text-[#D6D3D1]">
                    <Gift className="h-4 w-4 text-[#F59E0B] shrink-0" />
                    <span>
                      Spend ₹100+ on an order to earn <strong>+5 pts</strong> (₹500+ earns <strong>+50 pts</strong>).
                    </span>
                  </div>
                  <span className="font-mono-num font-bold text-[#BC3D0A] dark:text-[#FB923C] shrink-0">
                    {currentLoyaltyPoints} pts
                  </span>
                </motion.div>
              )}

              {/* Main Pass Body: QR Code (Online/UPI) OR Verification Token (Pay at Canteen/COD) */}
              <div className="px-6 py-5 space-y-4">
                {isOnline ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24, delay: 0.12 }}
                    className="flex flex-col items-center rounded-2xl border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] p-5 text-center"
                  >
                    <QrCodeSvg
                      payload={qrPayload}
                      size={172}
                      label={`PICKUP QR · ${order.token}`}
                    />
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] dark:border-emerald-800 bg-[#ECFDF5] dark:bg-emerald-950/50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#047857] dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>PAID · UPI</span>
                      </span>
                      <span className="font-mono-num text-sm font-extrabold text-[#BC3D0A] dark:text-[#FB923C]">
                        Token {order.token}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[#6B625B] dark:text-[#A8A29E]">
                      Scan this Pickup QR at the{' '}
                      <strong className="text-[#1C1917] dark:text-[#FFFBF5]">
                        {order.canteenName}
                      </strong>{' '}
                      express counter to collect your order.
                    </p>
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24, delay: 0.12 }}
                    className="flex flex-col items-center rounded-2xl border-2 border-dashed border-[#EAB676] dark:border-amber-700/70 bg-[#FFF8EB] dark:bg-[#221A13] p-6 text-center space-y-2.5"
                  >
                    <span className="inline-flex items-center rounded-full border border-[#FDE68A] dark:border-amber-800 bg-[#FEF3C7] dark:bg-amber-950/60 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#B45309] dark:text-amber-300">
                      PAY AT COUNTER · COD
                    </span>
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#78716C] dark:text-[#A8A29E] pt-1">
                      VERIFICATION TOKEN
                    </p>
                    <p
                      data-testid="cod-token-code"
                      className="font-mono-num text-4xl sm:text-5xl font-extrabold tracking-tight text-[#BC3D0A] dark:text-[#FB923C]"
                    >
                      {order.token}
                    </p>
                    <p className="text-xs text-[#6B625B] dark:text-[#A8A29E] max-w-xs">
                      Show token{' '}
                      <strong className="font-mono-num text-[#1C1917] dark:text-[#FFFBF5]">
                        {order.token}
                      </strong>{' '}
                      at the{' '}
                      <strong className="text-[#1C1917] dark:text-[#FFFBF5]">
                        {order.canteenName}
                      </strong>{' '}
                      counter and pay{' '}
                      <strong className="font-mono-num text-[#1C1917] dark:text-[#FFFBF5]">
                        {formatCurrency(order.totalAmount)}
                      </strong>{' '}
                      when collecting.
                    </p>
                  </motion.div>
                )}

                {/* Compact Order Receipt */}
                <div className="rounded-2xl border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFFDF9] dark:bg-[#181411] p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1C1917] dark:text-[#FFFBF5]">
                      {order.canteenName}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-num text-[#6B625B] dark:text-[#A8A29E]">
                      <Clock className="h-3.5 w-3.5 text-[#BC3D0A] dark:text-[#FB923C]" />
                      <span>Est. ready {formatTimeShort(order.estimatedReadyAt)}</span>
                    </span>
                  </div>

                  <ul className="space-y-1 border-t border-[#EFE2D5] dark:border-[#332B26] pt-2">
                    {order.items.map((item) => (
                      <li key={item.menuItemId} className="flex items-center justify-between gap-2">
                        <span className="truncate text-[#57534E] dark:text-[#D6D3D1]">
                          {item.quantity}× {item.name}
                        </span>
                        <span className="font-mono-num font-semibold">
                          {formatCurrency(item.price * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex items-center justify-between border-t border-[#EFE2D5] dark:border-[#332B26] pt-2 font-bold">
                    <span>{isOnline ? 'Total Paid (UPI)' : 'Amount Due at Counter'}</span>
                    <span className="font-mono-num text-sm text-[#BC3D0A] dark:text-[#FB923C]">
                      {formatCurrency(order.totalAmount)}
                    </span>
                  </div>

                  {order.freeGiftClaimed ? (
                    <p className="text-[11px] font-semibold text-[#B45309] dark:text-amber-300">
                      + Free Gift Claimed: {order.freeGiftClaimed} (-50 pts)
                    </p>
                  ) : null}
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 rounded-full border border-[#EFE2D5] dark:border-[#332B26] px-4 py-2.5 text-xs font-bold text-[#57534E] dark:text-[#D6D3D1] hover:border-[#BC3D0A] cursor-pointer"
                  >
                    Back to Menu
                  </button>
                  <button
                    type="button"
                    onClick={onViewTokenBoard}
                    className="flex-1 rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] dark:hover:bg-[#C2410C] px-4 py-2.5 text-xs font-bold text-white cursor-pointer shadow-[0_4px_14px_rgba(188,61,10,0.2)]"
                  >
                    View Token Board
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
