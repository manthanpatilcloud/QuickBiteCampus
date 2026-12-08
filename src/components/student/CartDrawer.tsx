import { useState } from 'react';
import { CreditCard, Gift, Minus, Plus, Trash2, Users, Wallet, X } from 'lucide-react';
import type { Canteen, CartItem, MenuItem, PaymentMethod, UserAccount } from '../../types/quickbite';
import {
  FREE_GIFT_OPTIONS,
  calculateOrderPoints,
  canClaimFreeGift,
  formatCurrency,
  validateOrderSubmission,
} from '../../utils/quickbiteLogic';
import { DietaryMark } from '../DietaryMark';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  canteen: Canteen | undefined;
  menuItems: MenuItem[];
  student: UserAccount;
  onUpdateQty: (menuItemId: string, delta: number) => void;
  onAssignFriend: (menuItemId: string, friendName: string) => void;
  onClearCart: () => void;
  onPlaceOrder: (options: {
    paymentMethod: PaymentMethod;
    claimFreeGift?: string;
    isGroupOrder: boolean;
    groupMembers: string[];
  }) => void;
}

export function CartDrawer({
  open,
  onClose,
  cart,
  canteen,
  menuItems,
  student,
  onUpdateQty,
  onAssignFriend,
  onClearCart,
  onPlaceOrder,
}: CartDrawerProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('ONLINE');
  const [isGroupOrder, setIsGroupOrder] = useState(false);
  const [friends, setFriends] = useState<string[]>([student.name.split(' ')[0], 'Riya']);
  const [newFriend, setNewFriend] = useState('');
  const [friendError, setFriendError] = useState<string | null>(null);
  const [claimGiftActive, setClaimGiftActive] = useState(false);
  const [selectedGift, setSelectedGift] = useState(FREE_GIFT_OPTIONS[0]);
  const [gatewayModalOpen, setGatewayModalOpen] = useState(false);
  const [upiHandle, setUpiHandle] = useState('student1@okcampus');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  if (!open) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const projectedPoints = calculateOrderPoints(subtotal);
  const giftEligible = canClaimFreeGift(student.loyaltyPoints);

  const handleAddFriend = () => {
    const trimmed = newFriend.trim();
    if (!trimmed) {
      setFriendError('Enter a friend name to add to this group order.');
      return;
    }
    if (friends.some((f) => f.toLowerCase() === trimmed.toLowerCase())) {
      setFriendError(`${trimmed} is already in this group order.`);
      return;
    }
    setFriends((prev) => [...prev, trimmed]);
    setNewFriend('');
    setFriendError(null);
  };

  const splitByFriend = friends.map((friend) => {
    const amount = cart
      .filter((item) => (item.assignedTo || friends[0]) === friend)
      .reduce((sum, item) => sum + item.price * item.quantity, 0);
    return { friend, amount };
  });

  const handleCheckoutAttempt = () => {
    const check = validateOrderSubmission(cart, canteen, menuItems);
    if (!check.valid) {
      setCheckoutError(check.error ?? 'Unable to place order.');
      return;
    }
    if (claimGiftActive && !giftEligible) {
      setCheckoutError('You need at least 50 reward points to claim a free gift.');
      return;
    }
    setCheckoutError(null);

    if (paymentMethod === 'ONLINE') {
      setGatewayModalOpen(true);
    } else {
      onPlaceOrder({
        paymentMethod: 'COD',
        claimFreeGift: claimGiftActive ? selectedGift : undefined,
        isGroupOrder,
        groupMembers: isGroupOrder ? friends : [],
      });
      setClaimGiftActive(false);
    }
  };

  const handleConfirmOnlineGateway = (e: React.FormEvent) => {
    e.preventDefault();
    if (!upiHandle.trim() || !upiHandle.includes('@')) {
      setCheckoutError('Please enter a valid UPI ID (e.g. student1@okcampus).');
      return;
    }
    setCheckoutError(null);
    setGatewayModalOpen(false);
    onPlaceOrder({
      paymentMethod: 'ONLINE',
      claimFreeGift: claimGiftActive ? selectedGift : undefined,
      isGroupOrder,
      groupMembers: isGroupOrder ? friends : [],
    });
    setClaimGiftActive(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Order Cart and Checkout"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] text-[#1C1917] dark:text-[#FFFBF5]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-extrabold">Your Order Tray</h2>
            <p className="text-xs text-[#6B625B] dark:text-[#A8A29E] mt-0.5">
              {canteen ? `${canteen.name} · Pickup Counter` : 'No canteen selected yet'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {cart.length > 0 ? (
              <button
                type="button"
                onClick={onClearCart}
                aria-label="Clear cart"
                className="inline-flex items-center gap-1 rounded-lg border border-[#F3E8DC] dark:border-[#332B26] px-2.5 py-1.5 text-xs font-medium text-[#57534E] dark:text-[#A8A29E] hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cart drawer"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F3E8DC] dark:border-[#332B26] hover:bg-[#FDF4E7] dark:hover:bg-[#29221E] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {cart.length === 0 ? (
            <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-8 text-center">
              <p className="font-display text-lg font-semibold">Your tray is empty</p>
              <p className="mt-1.5 text-sm text-[#57534E] dark:text-[#A8A29E]">
                Add snacks, meals, beverages, or sweets from any campus canteen to skip the counter line.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
              >
                Browse Campus Menus
              </button>
            </div>
          ) : (
            <>
              {/* Group Order Toggle */}
              <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Users className="h-4 w-4 text-[#F97316] dark:text-[#FB923C]" />
                    <div>
                      <p className="text-sm font-semibold">Group Order with Friends</p>
                      <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Assign items to friends and split the tray automatically
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isGroupOrder}
                    onClick={() => setIsGroupOrder((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      isGroupOrder ? 'bg-[#F97316]' : 'bg-[#E7DDD0] dark:bg-[#332B26]'
                    }`}
                  >
                    <span className="sr-only">Toggle Group Order</span>
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                        isGroupOrder ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {isGroupOrder ? (
                  <div className="mt-4 pt-3 border-t border-[#F3E8DC] dark:border-[#332B26] space-y-3">
                    <div className="flex gap-2">
                      <label htmlFor="group-friend-input" className="sr-only">
                        Friend name
                      </label>
                      <input
                        id="group-friend-input"
                        type="text"
                        value={newFriend}
                        onChange={(e) => {
                          setNewFriend(e.target.value);
                          if (friendError) setFriendError(null);
                        }}
                        placeholder="Add friend (e.g. Kabir)"
                        className="flex-1 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-xs focus:border-[#F97316] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddFriend}
                        className="rounded-xl bg-[#F97316] hover:bg-[#EA580C] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                      >
                        Add Friend
                      </button>
                    </div>
                    {friendError ? (
                      <p className="text-xs text-rose-600 dark:text-rose-400">{friendError}</p>
                    ) : null}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
                      {splitByFriend.map((row) => (
                        <span key={row.friend} className="font-mono-num">
                          {row.friend}: <strong className="text-[#1C1917] dark:text-[#FFFBF5]">{formatCurrency(row.amount)}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Cart Items */}
              <div className="divide-y divide-[#F3E8DC] dark:divide-[#332B26] rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17]">
                {cart.map((item) => {
                  const catalog = menuItems.find((m) => m.id === item.menuItemId);
                  const outOfStock = catalog ? !catalog.inStock : true;
                  return (
                    <div key={item.menuItemId} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <DietaryMark dietary={item.dietary} showLabel={false} />
                            <p className="font-semibold text-sm truncate">{item.name}</p>
                          </div>
                          <p className="mt-0.5 text-xs text-[#57534E] dark:text-[#A8A29E] font-mono-num">
                            {formatCurrency(item.price)} each · ~{item.prepMinutes} min
                          </p>
                          {outOfStock ? (
                            <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                              Out of Stock — remove to continue
                            </p>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.menuItemId, -1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#F3E8DC] dark:border-[#332B26] hover:bg-[#FDF4E7] dark:hover:bg-[#29221E] cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center font-mono-num text-sm font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.menuItemId, 1)}
                            aria-label={`Increase quantity of ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#F3E8DC] dark:border-[#332B26] hover:bg-[#FDF4E7] dark:hover:bg-[#29221E] cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isGroupOrder ? (
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor={`assign-${item.menuItemId}`}
                            className="text-[#57534E] dark:text-[#A8A29E]"
                          >
                            Ordered for
                          </label>
                          <select
                            id={`assign-${item.menuItemId}`}
                            value={item.assignedTo || friends[0]}
                            onChange={(e) => onAssignFriend(item.menuItemId, e.target.value)}
                            className="rounded-lg border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-2.5 py-1 text-xs"
                          >
                            {friends.map((f) => (
                              <option key={f} value={f}>
                                {f}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {/* Loyalty Reward & Free Gift Claim */}
              <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold flex items-center gap-2">
                      <Gift className="h-4 w-4 text-[#F59E0B]" />
                      <span>Loyalty Rewards · {student.loyaltyPoints} pts</span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#57534E] dark:text-[#A8A29E]">
                      This order earns <strong className="font-mono-num text-[#F97316] dark:text-[#FB923C]">+{projectedPoints} pts</strong>
                      {subtotal >= 500
                        ? ' (₹500+ bonus — instant Free Gift unlock!)'
                        : subtotal >= 100
                        ? ' (5 pts per ₹100; reach ₹500 for 50 pts!)'
                        : ` (add ${formatCurrency(100 - subtotal)} more to earn 5 pts)`}
                    </p>
                  </div>
                </div>

                {giftEligible ? (
                  <div className="rounded-xl bg-[#FFF6EA] dark:bg-[#2A2018] border border-[#F59E0B]/40 p-3.5 space-y-2.5">
                    <p className="text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                      Gift Unlocked: Free Coffee or Snack! (Redeemable at Mess & all Canteens)
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <label htmlFor="free-gift-select" className="sr-only">
                        Choose free reward gift
                      </label>
                      <select
                        id="free-gift-select"
                        value={selectedGift}
                        onChange={(e) => setSelectedGift(e.target.value)}
                        className="flex-1 rounded-lg border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] px-3 py-2 text-xs"
                      >
                        {FREE_GIFT_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setClaimGiftActive((v) => !v)}
                        className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          claimGiftActive
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#F97316] hover:bg-[#EA580C] text-white'
                        }`}
                      >
                        {claimGiftActive ? 'Free Gift Applied (-50 pts)' : 'Claim Free Gift'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                    Collect {50 - student.loyaltyPoints} more points to unlock a Free Coffee or Snack at Mess & Canteens.
                  </p>
                )}
              </div>

              {/* Payment Method */}
              <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-4 space-y-3">
                <p className="text-sm font-semibold">Payment Method</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('ONLINE')}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      paymentMethod === 'ONLINE'
                        ? 'border-[#F97316] bg-[#FFF4E8] dark:bg-[#2E1E14]'
                        : 'border-[#F3E8DC] dark:border-[#332B26] hover:border-[#F97316]/50'
                    }`}
                  >
                    <CreditCard className="h-4 w-4 text-[#F97316] dark:text-[#FB923C] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold">Online Payment (UPI)</p>
                      <p className="text-[11px] text-[#57534E] dark:text-[#A8A29E] mt-0.5">
                        Instant Token + Pickup QR
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('COD')}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      paymentMethod === 'COD'
                        ? 'border-[#F97316] bg-[#FFF4E8] dark:bg-[#2E1E14]'
                        : 'border-[#F3E8DC] dark:border-[#332B26] hover:border-[#F97316]/50'
                    }`}
                  >
                    <Wallet className="h-4 w-4 text-[#F59E0B] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold">Pay at Canteen (COD)</p>
                      <p className="text-[11px] text-[#57534E] dark:text-[#A8A29E] mt-0.5">
                        Token marked Pay at Counter
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {checkoutError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  {checkoutError}
                </p>
              ) : null}
            </>
          )}
        </div>

        {/* Sticky Footer Checkout Summary */}
        {cart.length > 0 ? (
          <div className="border-t border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] px-6 py-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#57534E] dark:text-[#A8A29E]">
                Total ({cart.reduce((s, i) => s + i.quantity, 0)} items)
                {claimGiftActive ? ` + ${selectedGift}` : ''}
              </span>
              <span className="font-mono-num text-lg font-bold">{formatCurrency(subtotal)}</span>
            </div>
            <button
              type="button"
              onClick={handleCheckoutAttempt}
              className="w-full rounded-2xl bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] dark:hover:bg-[#C2410C] px-4 py-3.5 text-sm font-bold text-white transition-colors cursor-pointer shadow-[0_4px_14px_rgba(188,61,10,0.22)]"
            >
              {paymentMethod === 'ONLINE'
                ? `Pay ${formatCurrency(subtotal)} via UPI`
                : `Place COD Order · ${formatCurrency(subtotal)}`}
            </button>
          </div>
        ) : null}
      </div>

      {/* Simulated Online Payment Gateway Modal */}
      {gatewayModalOpen ? (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Simulated Online Payment Gateway"
        >
          <form
            onSubmit={handleConfirmOnlineGateway}
            className="w-full max-w-md rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-[#F97316] dark:text-[#FB923C]">
                  QuickBite Pay · Instant UPI Checkout
                </p>
                <h3 className="font-display text-xl font-bold mt-1">
                  Pay {formatCurrency(subtotal)} to {canteen?.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGatewayModalOpen(false)}
                aria-label="Cancel payment gateway"
                className="rounded-lg p-1.5 text-[#57534E] hover:text-[#1C1917] dark:text-[#A8A29E] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#FFFBF5] dark:bg-[#14110F] border border-[#F3E8DC] dark:border-[#332B26] p-3.5 text-xs space-y-1">
              <p className="text-[#57534E] dark:text-[#A8A29E]">
                Beneficiary UPI: <span className="font-mono-num text-[#1C1917] dark:text-[#FFFBF5]">{canteen?.upiId}</span>
              </p>
              <p className="text-[#57534E] dark:text-[#A8A29E]">
                Generates Order Token + Pickup Verification QR immediately.
              </p>
            </div>

            <div>
              <label htmlFor="upi-id-input" className="block text-xs font-medium mb-1.5">
                Your UPI ID
              </label>
              <input
                id="upi-id-input"
                type="text"
                value={upiHandle}
                onChange={(e) => setUpiHandle(e.target.value)}
                className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3.5 py-2.5 text-sm font-mono-num focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setGatewayModalOpen(false)}
                className="flex-1 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] px-4 py-2.5 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 rounded-2xl bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] px-4 py-2.5 text-sm font-bold text-white cursor-pointer"
              >
                Confirm Payment
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
