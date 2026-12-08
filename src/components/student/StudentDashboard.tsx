import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  Flame,
  Gift,
  MapPin,
  MessageSquare,
  Minus,
  Plus,
  Radio,
  Scale,
  Search,
  ShoppingBag,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  Zap,
} from 'lucide-react';
import type {
  AppState,
  CartItem,
  FoodCategory,
  MenuItem,
  Order,
  PaymentMethod,
  UserAccount,
} from '../../types/quickbite';
import {
  buildPriceComparisonMatrix,
  calculateEstimatedPrepMinutes,
  canClaimFreeGift,
  computeStudentExpenseStats,
  formatCurrency,
  getRushHourStatus,
  getVisibleOrdersForStudent,
  sortCanteensByLocation,
} from '../../utils/quickbiteLogic';
import { playPaymentSuccessChime, playReadyChime } from '../../utils/soundChime';
import { AppTopBar } from '../AppTopBar';
import { DietaryMark } from '../DietaryMark';
import { CartDrawer } from './CartDrawer';
import { ComparePricesView } from './ComparePricesView';
import { FoodReviewsSection } from './FoodReviewsSection';
import { OrderConfirmationModal } from './OrderConfirmationModal';
import { TokenBoardView } from './TokenBoardView';

interface StudentDashboardProps {
  student: UserAccount;
  state: AppState;
  darkMode: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
  onPlaceOrder: (payload: {
    canteenId: string;
    items: CartItem[];
    paymentMethod: PaymentMethod;
    claimFreeGift?: string;
    isGroupOrder: boolean;
    groupMembers: string[];
  }) => { order?: Order; error?: string };
  onCancelOrder: (orderId: string) => { ok: boolean; error?: string };
  onUpdateBudget: (monthlyBudget: number) => void;
  onSubmitFeedback: (payload: {
    orderId?: string;
    dishName?: string;
    canteenId: string;
    rating: number;
    comment: string;
    type: 'review' | 'complaint';
  }) => void;
}

const SPREAD_CATEGORIES: Array<{ id: 'All' | FoodCategory; label: string }> = [
  { id: 'All', label: 'POPULAR' },
  { id: 'Snacks', label: 'SNACKS' },
  { id: 'Meals', label: 'MEALS' },
  { id: 'Beverages', label: 'DRINKS' },
  { id: 'Desserts', label: 'DESSERTS' },
  { id: 'Fast Food', label: 'FAST FOOD' },
];

type DietaryFilter = 'all' | 'veg' | 'non-veg' | 'sweets';

export function StudentDashboard({
  student,
  state,
  darkMode,
  onToggleDark,
  onLogout,
  onPlaceOrder,
  onCancelOrder,
  onUpdateBudget,
  onSubmitFeedback,
}: StudentDashboardProps) {
  const [activeTab, setActiveTab] = useState<'order' | 'compare' | 'tokens' | 'reviews' | 'expenses'>('order');
  const [locationId, setLocationId] = useState(
    student.defaultLocationId ?? state.locations[0]?.id ?? 'loc_boys_a'
  );
  const [selectedCanteenId, setSelectedCanteenId] = useState<string>('canteen1');
  const [categoryFilter, setCategoryFilter] = useState<'All' | FoodCategory>('All');
  const [dietaryFilter, setDietaryFilter] = useState<DietaryFilter>('all');
  const [expressOnly, setExpressOnly] = useState(false);
  const [easyOrderMode, setEasyOrderMode] = useState(false);
  const [easyPayMethod, setEasyPayMethod] = useState<PaymentMethod>('ONLINE');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [celebratePass, setCelebratePass] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [bannerNotice, setBannerNotice] = useState<{ tone: 'success' | 'warn'; text: string } | null>(
    null
  );
  const [budgetInput, setBudgetInput] = useState(String(student.monthlyBudget ?? 2500));
  const [budgetError, setBudgetError] = useState<string | null>(null);

  const spreadSectionRef = useRef<HTMLElement | null>(null);

  // Scroll cleanly to top when switching top-level tabs
  const handleTabChange = (nextTab: 'order' | 'compare' | 'tokens' | 'reviews' | 'expenses') => {
    setActiveTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Strictly isolated student orders
  const myOrders = useMemo(
    () => getVisibleOrdersForStudent(student, state.orders),
    [student, state.orders]
  );

  const activeOrders = useMemo(
    () =>
      myOrders.filter(
        (o) =>
          o.stage === 'Order Placed' ||
          o.stage === 'Accepted' ||
          o.stage === 'Preparing' ||
          o.stage === 'Ready for Pickup'
      ),
    [myOrders]
  );

  const readyOrders = useMemo(
    () => myOrders.filter((o) => o.stage === 'Ready for Pickup'),
    [myOrders]
  );

  const prevReadyCountRef = useRef(readyOrders.length);
  useEffect(() => {
    if (readyOrders.length > prevReadyCountRef.current && soundEnabled) {
      playReadyChime();
    }
    prevReadyCountRef.current = readyOrders.length;
  }, [readyOrders.length, soundEnabled]);

  const currentLocation = useMemo(
    () => state.locations.find((l) => l.id === locationId) ?? state.locations[0],
    [state.locations, locationId]
  );

  const sortedCanteens = useMemo(
    () => sortCanteensByLocation(state.canteens, currentLocation),
    [state.canteens, currentLocation]
  );

  const selectedCanteen = useMemo(
    () => state.canteens.find((c) => c.id === selectedCanteenId) ?? sortedCanteens[0]?.canteen,
    [state.canteens, selectedCanteenId, sortedCanteens]
  );

  // Live queue stats for the selected canteen (for hero EST. WAIT, IN QUEUE, RUSH cards)
  const selectedCanteenStats = useMemo(() => {
    if (!selectedCanteen) {
      return { waitMinutes: 6, inQueue: 0, rushLevel: 'Low' as const };
    }
    const queueOrders = state.orders.filter(
      (o) =>
        o.canteenId === selectedCanteen.id &&
        (o.stage === 'Order Placed' || o.stage === 'Accepted' || o.stage === 'Preparing')
    );
    const waitMinutes = calculateEstimatedPrepMinutes(selectedCanteen, [], queueOrders.length);
    const campusRush = getRushHourStatus(state.orders, state.canteens);
    const ratio = queueOrders.length / Math.max(1, selectedCanteen.parallelCounters);
    const rushLevel =
      ratio >= 1.5 || campusRush.level === 'Peak Rush'
        ? ('Peak Rush' as const)
        : ratio >= 0.75 || campusRush.level === 'Moderate'
        ? ('Moderate' as const)
        : ('Low Rush' as const);

    return { waitMinutes, inQueue: queueOrders.length, rushLevel };
  }, [selectedCanteen, state.orders, state.canteens]);

  const priceMatrix = useMemo(
    () => buildPriceComparisonMatrix(state.canteens, state.menuItems),
    [state.canteens, state.menuItems]
  );

  const expenseStats = useMemo(() => computeStudentExpenseStats(myOrders), [myOrders]);

  const cartCanteen = useMemo(() => {
    const cid = cart[0]?.canteenId;
    return cid ? state.canteens.find((c) => c.id === cid) : selectedCanteen;
  }, [cart, state.canteens, selectedCanteen]);

  const canteenAllItems = useMemo(
    () => state.menuItems.filter((item) => item.canteenId === selectedCanteen?.id),
    [state.menuItems, selectedCanteen]
  );

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return canteenAllItems.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (dietaryFilter === 'veg' && item.dietary !== 'veg') return false;
      if (dietaryFilter === 'non-veg' && item.dietary !== 'non-veg') return false;
      if (dietaryFilter === 'sweets' && !item.isSweet && item.category !== 'Desserts') return false;
      if (expressOnly && item.prepMinutes > 5) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [canteenAllItems, categoryFilter, dietaryFilter, expressOnly, searchQuery]);

  const handleAddItem = (item: MenuItem) => {
    const canteen = state.canteens.find((c) => c.id === item.canteenId);
    if (!canteen || canteen.status !== 'active') {
      setBannerNotice({
        tone: 'warn',
        text: `${canteen?.name ?? 'This canteen'} is currently closed or suspended.`,
      });
      return;
    }
    if (!item.inStock) {
      setBannerNotice({ tone: 'warn', text: `${item.name} is currently out of stock.` });
      return;
    }

    setCart((prev) => {
      const differentCanteen = prev.length > 0 && prev[0].canteenId !== item.canteenId;
      const base = differentCanteen ? [] : prev;
      if (differentCanteen) {
        setBannerNotice({
          tone: 'warn',
          text: `Switched tray to ${canteen.name} (orders are placed per canteen).`,
        });
      }
      const existing = base.find((c) => c.menuItemId === item.id);
      if (existing) {
        return base.map((c) => (c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...base,
        {
          menuItemId: item.id,
          canteenId: item.canteenId,
          name: item.name,
          price: item.price,
          quantity: 1,
          dietary: item.dietary,
          prepMinutes: item.prepMinutes,
        },
      ];
    });
  };

  const handleUpdateQty = (menuItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.menuItemId === menuItemId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const handleAssignFriend = (menuItemId: string, friendName: string) => {
    setCart((prev) =>
      prev.map((c) => (c.menuItemId === menuItemId ? { ...c, assignedTo: friendName } : c))
    );
  };

  const handlePlaceOrderSubmit = (options: {
    paymentMethod: PaymentMethod;
    claimFreeGift?: string;
    isGroupOrder: boolean;
    groupMembers: string[];
  }) => {
    if (!cartCanteen) return;
    const result = onPlaceOrder({
      canteenId: cartCanteen.id,
      items: cart,
      paymentMethod: options.paymentMethod,
      claimFreeGift: options.claimFreeGift,
      isGroupOrder: options.isGroupOrder,
      groupMembers: options.groupMembers,
    });
    if (result.error) {
      setBannerNotice({ tone: 'warn', text: result.error });
      return;
    }
    if (result.order) {
      const updatedMonthly = expenseStats.thisMonthSpend + result.order.totalAmount;
      const budgetCap = student.monthlyBudget ?? 0;
      const budgetNote =
        budgetCap > 0 && updatedMonthly >= budgetCap
          ? ` Monthly budget (${formatCurrency(budgetCap)}) reached.`
          : budgetCap > 0
          ? ` Monthly spend: ${formatCurrency(updatedMonthly)} / ${formatCurrency(budgetCap)}.`
          : '';
      setBannerNotice({
        tone: 'success',
        text: `Order ${result.order.token} placed for ${formatCurrency(result.order.totalAmount)} (+${result.order.pointsEarned} pts).${budgetNote}`,
      });
      setCart([]);
      setCartOpen(false);
      setCelebratePass(true);
      setConfirmedOrder(result.order);
      if (soundEnabled) {
        playPaymentSuccessChime(result.order.pointsEarned > 0);
      }
    }
  };

  const handleQuickOneTapOrder = (item: MenuItem) => {
    const canteen = state.canteens.find((c) => c.id === item.canteenId);
    if (!canteen || canteen.status !== 'active') {
      setBannerNotice({
        tone: 'warn',
        text: `${canteen?.name ?? 'This canteen'} is currently unavailable.`,
      });
      return;
    }
    if (!item.inStock) {
      setBannerNotice({ tone: 'warn', text: `${item.name} is currently out of stock.` });
      return;
    }

    const result = onPlaceOrder({
      canteenId: canteen.id,
      items: [
        {
          menuItemId: item.id,
          canteenId: item.canteenId,
          name: item.name,
          price: item.price,
          quantity: 1,
          dietary: item.dietary,
          prepMinutes: item.prepMinutes,
        },
      ],
      paymentMethod: easyPayMethod,
      isGroupOrder: false,
      groupMembers: [],
    });

    if (result.error) {
      setBannerNotice({ tone: 'warn', text: result.error });
      return;
    }

    if (result.order) {
      const payLabel = easyPayMethod === 'ONLINE' ? 'PAID via UPI · QR Ready' : 'Pay at Canteen · Token Ready';
      setBannerNotice({
        tone: 'success',
        text: `Easy Order placed! Token ${result.order.token} · 1× ${item.name} (${formatCurrency(result.order.totalAmount)} · ${payLabel}).`,
      });
      setCelebratePass(true);
      setConfirmedOrder(result.order);
      if (soundEnabled) {
        playPaymentSuccessChime(result.order.pointsEarned > 0);
      }
    }
  };

  const handleQuickPlaceCart = () => {
    if (!cartCanteen || cart.length === 0) return;
    handlePlaceOrderSubmit({
      paymentMethod: easyPayMethod,
      isGroupOrder: false,
      groupMembers: [],
    });
  };

  const handleReorder = (order: Order) => {
    const canteen = state.canteens.find((c) => c.id === order.canteenId);
    if (!canteen || canteen.status !== 'active') {
      setBannerNotice({ tone: 'warn', text: `${order.canteenName} is currently unavailable.` });
      return;
    }
    const availableItems: CartItem[] = [];
    const skipped: string[] = [];
    for (const item of order.items) {
      const latest = state.menuItems.find((m) => m.id === item.menuItemId);
      if (latest && latest.inStock) {
        availableItems.push({
          ...item,
          price: latest.price,
          prepMinutes: latest.prepMinutes,
        });
      } else {
        skipped.push(item.name);
      }
    }
    if (!availableItems.length) {
      setBannerNotice({ tone: 'warn', text: 'Items from this past order are currently out of stock.' });
      return;
    }
    setCart(availableItems);
    setSelectedCanteenId(order.canteenId);
    setCartOpen(true);
    if (skipped.length) {
      setBannerNotice({
        tone: 'warn',
        text: `Loaded available items. Skipped out-of-stock: ${skipped.join(', ')}.`,
      });
    }
  };

  const handleCancelOrderClick = (orderId: string) => {
    const res = onCancelOrder(orderId);
    setBannerNotice({
      tone: res.ok ? 'success' : 'warn',
      text: res.ok
        ? 'Order cancelled and any loyalty points adjusted.'
        : res.error ?? 'Order can no longer be cancelled.',
    });
  };

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(budgetInput);
    if (!Number.isFinite(parsed) || parsed < 100) {
      setBudgetError('Enter a valid monthly budget of at least ₹100.');
      return;
    }
    setBudgetError(null);
    onUpdateBudget(Math.round(parsed));
    setBannerNotice({
      tone: 'success',
      text: `Monthly canteen budget updated to ${formatCurrency(parsed)}.`,
    });
  };

  const totalCartItems = cart.reduce((s, c) => s + c.quantity, 0);
  const monthlyBudget = student.monthlyBudget ?? 2500;
  const budgetPct = Math.min(
    100,
    Math.round((expenseStats.thisMonthSpend / Math.max(1, monthlyBudget)) * 100)
  );

  return (
    <div className="min-h-screen bg-[#FFF8F0] dark:bg-[#14110F] text-[#1C1917] dark:text-[#FFFBF5] theme-surface">
      <AppTopBar
        navItems={[
          { id: 'order', label: 'Order', icon: <ShoppingBag className="h-4 w-4" /> },
          { id: 'compare', label: 'Compare', icon: <Scale className="h-4 w-4" /> },
          {
            id: 'tokens',
            label: 'Token Board',
            count: activeOrders.length,
            icon: <Radio className="h-4 w-4" />,
          },
          {
            id: 'reviews',
            label: 'Reviews',
            count: state.feedback.length,
            icon: <MessageSquare className="h-4 w-4" />,
          },
          { id: 'expenses', label: 'Expenses', icon: <Wallet className="h-4 w-4" /> },
        ]}
        activeNav={activeTab}
        onSelectNav={(id) => handleTabChange(id as typeof activeTab)}
        darkMode={darkMode}
        onToggleDark={onToggleDark}
        userName={student.name}
        roleLabel="STUDENT"
        onLogout={onLogout}
        cartCount={totalCartItems}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-8 space-y-7">
        {/* Global Spend / Action Notice */}
        {bannerNotice ? (
          <div
            role="status"
            className={`flex items-center justify-between gap-4 rounded-2xl border px-5 py-3.5 text-sm ${
              bannerNotice.tone === 'success'
                ? 'border-[#A7F3D0] dark:border-emerald-900/60 bg-[#ECFDF5] dark:bg-emerald-950/35 text-[#065F46] dark:text-emerald-200'
                : 'border-[#FDE68A] dark:border-amber-900/60 bg-[#FEF3C7] dark:bg-amber-950/35 text-[#92400E] dark:text-amber-200'
            }`}
          >
            <span className="font-medium">{bannerNotice.text}</span>
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="text-xs font-bold underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Ready for Pickup Banner */}
        {readyOrders.length > 0 && activeTab !== 'tokens' ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-[22px] border border-[#F5C59A] dark:border-[#BC3D0A]/50 bg-[#FFF1E3] dark:bg-[#2A1B12] px-5 py-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#BC3D0A] dark:bg-[#EA580C] text-white">
                <Bell className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-base font-extrabold text-[#1C1917] dark:text-[#FFFBF5]">
                  Ready for Pickup — Token {readyOrders.map((o) => o.token).join(', ')}
                </p>
                <p className="text-xs text-[#6B625B] dark:text-[#A8A29E] mt-0.5">
                  Show your Pickup QR or Verification Token at {readyOrders[0].canteenName} counter now.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) playReadyChime();
                }}
                aria-label={soundEnabled ? 'Mute ready alert chime' : 'Enable ready alert chime'}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-[#BC3D0A] dark:text-[#FB923C]" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span>{soundEnabled ? 'Chime On' : 'Chime Off'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleTabChange('tokens')}
                className="rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] px-4 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              >
                View Token Pass
              </button>
            </div>
          </div>
        ) : null}

        {/* ===================== ORDER TAB (MATCHING SCREENSHOT 2) ===================== */}
        {activeTab === 'order' ? (
          <div className="space-y-8">
            {/* Warm Peach-Cream Hero Card */}
            <section
              aria-labelledby="hero-heading"
              className="rounded-[28px] border border-[#F0DFCE] dark:border-[#382C25] bg-gradient-to-br from-[#FFFDF9] via-[#FFF4E5] to-[#FFE4C4] dark:from-[#231B16] dark:via-[#221914] dark:to-[#2D1D13] p-6 sm:p-9 shadow-[0_6px_28px_rgba(188,61,10,0.06)] theme-surface"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                <div className="space-y-4 max-w-2xl">
                  {/* Live Pill */}
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#EFE2D5] dark:border-[#3D3129] bg-white/90 dark:bg-[#1F1A17]/90 px-3.5 py-1.5 shadow-[0_1px_4px_rgba(28,25,23,0.04)]">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#BC3D0A] dark:text-[#FB923C]">
                      LIVE FROM THE CANTEEN
                    </span>
                  </div>

                  <h1
                    id="hero-heading"
                    className="font-display text-3xl sm:text-[44px] font-extrabold tracking-[-0.035em] leading-[1.08] text-[#1C1917] dark:text-[#FFFBF5]"
                  >
                    Your next meal, right on time.
                  </h1>
                  <p className="text-sm sm:text-base leading-relaxed text-[#6B625B] dark:text-[#B5AEA7] max-w-xl">
                    Pre-order from the campus canteen, pay however you like, and pick up the moment
                    your token is called.
                  </p>

                  {/* 3 Stat Cards: EST. WAIT, IN QUEUE, RUSH */}
                  <div className="flex flex-wrap items-stretch gap-3 pt-1">
                    <div className="min-w-[140px] flex-1 sm:flex-none rounded-2xl border border-[#F1E2D3] dark:border-[#3A2E27] bg-white/92 dark:bg-[#1F1A17]/90 px-4 py-3.5 shadow-[0_2px_10px_rgba(28,25,23,0.03)]">
                      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#9A4E2A] dark:text-[#FB923C]">
                        <Clock className="h-3.5 w-3.5" />
                        <span>EST. WAIT</span>
                      </p>
                      <p className="mt-1.5 font-mono-num text-xl font-bold text-[#1C1917] dark:text-[#FFFBF5]">
                        {selectedCanteenStats.waitMinutes} min
                      </p>
                    </div>

                    <div className="min-w-[140px] flex-1 sm:flex-none rounded-2xl border border-[#F1E2D3] dark:border-[#3A2E27] bg-white/92 dark:bg-[#1F1A17]/90 px-4 py-3.5 shadow-[0_2px_10px_rgba(28,25,23,0.03)]">
                      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#9A4E2A] dark:text-[#FB923C]">
                        <Users className="h-3.5 w-3.5" />
                        <span>IN QUEUE</span>
                      </p>
                      <p className="mt-1.5 font-mono-num text-xl font-bold text-[#1C1917] dark:text-[#FFFBF5]">
                        {selectedCanteenStats.inQueue}
                      </p>
                    </div>

                    <div className="min-w-[155px] flex-1 sm:flex-none rounded-2xl border border-[#F1E2D3] dark:border-[#3A2E27] bg-white/92 dark:bg-[#1F1A17]/90 px-4 py-3.5 shadow-[0_2px_10px_rgba(28,25,23,0.03)]">
                      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#9A4E2A] dark:text-[#FB923C]">
                        <Flame className="h-3.5 w-3.5" />
                        <span>RUSH</span>
                      </p>
                      <div className="mt-1.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                            selectedCanteenStats.rushLevel === 'Peak Rush'
                              ? 'border-[#FECDD3] dark:border-rose-800 bg-[#FFF1F2] dark:bg-rose-950/45 text-[#BE123C] dark:text-rose-300'
                              : selectedCanteenStats.rushLevel === 'Moderate'
                              ? 'border-[#FDE68A] dark:border-amber-800 bg-[#FFFBEB] dark:bg-amber-950/45 text-[#B45309] dark:text-amber-300'
                              : 'border-[#A7F3D0] dark:border-emerald-800 bg-[#ECFDF5] dark:bg-emerald-950/45 text-[#047857] dark:text-emerald-300'
                          }`}
                        >
                          {selectedCanteenStats.rushLevel}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Express Lane Strip */}
                  <button
                    type="button"
                    onClick={() => {
                      setExpressOnly(true);
                      spreadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-[#1C1917]/[0.06] dark:bg-white/[0.08] hover:bg-[#1C1917]/[0.1] dark:hover:bg-white/[0.12] px-4 py-2 text-xs font-semibold text-[#57493E] dark:text-[#E7DDD0] transition-colors cursor-pointer"
                  >
                    <Zap className="h-3.5 w-3.5 text-[#BC3D0A] dark:text-[#FB923C] shrink-0" />
                    <span>Express lane: samosa, chai and coffee are served in about 2 minutes.</span>
                  </button>
                </div>

                {/* Right Utility Stack: Hostel Distance Selector + Loyalty Card */}
                <div className="w-full lg:w-[300px] shrink-0 space-y-3">
                  <div className="rounded-2xl border border-[#F1E2D3] dark:border-[#3A2E27] bg-white/92 dark:bg-[#1F1A17]/90 p-4 shadow-[0_2px_10px_rgba(28,25,23,0.03)]">
                    <label
                      htmlFor="campus-location-select"
                      className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#78716C] dark:text-[#A8A29E] mb-2"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[#BC3D0A] dark:text-[#FB923C]" />
                      <span>YOUR HOSTEL / BUILDING</span>
                    </label>
                    <select
                      id="campus-location-select"
                      value={locationId}
                      onChange={(e) => setLocationId(e.target.value)}
                      className="w-full rounded-xl border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] px-3 py-2 text-xs font-semibold focus:border-[#BC3D0A] focus:outline-none"
                    >
                      {state.locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name} ({loc.type})
                        </option>
                      ))}
                    </select>
                    <p className="mt-2 text-[11px] text-[#6B625B] dark:text-[#A8A29E]">
                      Canteens below are auto-sorted nearest-first from {currentLocation?.name}.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#F1E2D3] dark:border-[#3A2E27] bg-white/92 dark:bg-[#1F1A17]/90 p-4 shadow-[0_2px_10px_rgba(28,25,23,0.03)]">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#78716C] dark:text-[#A8A29E]">
                        <Gift className="h-3.5 w-3.5 text-[#F59E0B]" />
                        <span>LOYALTY REWARDS</span>
                      </span>
                      <span className="font-mono-num text-sm font-bold text-[#BC3D0A] dark:text-[#FB923C]">
                        {student.loyaltyPoints} pts
                      </span>
                    </div>
                    {canClaimFreeGift(student.loyaltyPoints) ? (
                      <p className="mt-1.5 text-xs font-semibold text-[#047857] dark:text-emerald-400">
                        Gift Unlocked: Claim Free Coffee or Snack at checkout (-50 pts)!
                      </p>
                    ) : (
                      <p className="mt-1.5 text-xs text-[#6B625B] dark:text-[#A8A29E]">
                        {50 - student.loyaltyPoints} pts away from a Free Coffee or Snack (₹100 = 5 pts · ₹500+ = 50 pts).
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* CHOOSE YOUR CANTEEN (Sorted Nearest-First) */}
            <section aria-labelledby="choose-canteen-heading" className="space-y-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2
                  id="choose-canteen-heading"
                  className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#57534E] dark:text-[#A8A29E]"
                >
                  CHOOSE YOUR CANTEEN · NEAREST FROM {currentLocation?.name.toUpperCase()}
                </h2>
                <p className="text-xs font-medium text-[#78716C] dark:text-[#A8A29E]">
                  {selectedCanteen?.tagline}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {sortedCanteens.map(({ canteen, distanceMeters, walkTimeLabel }, idx) => {
                  const activeQueue = state.orders.filter(
                    (o) =>
                      o.canteenId === canteen.id &&
                      (o.stage === 'Order Placed' || o.stage === 'Accepted' || o.stage === 'Preparing')
                  ).length;
                  const waitMins = calculateEstimatedPrepMinutes(canteen, [], activeQueue);
                  const isSelected = selectedCanteen?.id === canteen.id;
                  const isOpen = canteen.status === 'active';

                  return (
                    <button
                      key={canteen.id}
                      type="button"
                      disabled={!isOpen}
                      onClick={() => {
                        setSelectedCanteenId(canteen.id);
                      }}
                      className={`flex flex-col items-start rounded-2xl border px-5 py-4 text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        isSelected
                          ? 'border-[#BC3D0A] dark:border-[#EA580C] bg-[#BC3D0A] dark:bg-[#EA580C] text-white shadow-[0_6px_18px_rgba(188,61,10,0.22)]'
                          : 'border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] hover:border-[#BC3D0A]/50 text-[#1C1917] dark:text-[#FFFBF5]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-display text-base font-extrabold truncate">
                          {canteen.name}
                        </span>
                        {idx === 0 ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] shrink-0 ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-[#FFF3E6] dark:bg-[#2B1F16] text-[#BC3D0A] dark:text-[#FB923C]'
                            }`}
                          >
                            Nearest
                          </span>
                        ) : null}
                      </div>
                      <p
                        className={`mt-1.5 font-mono-num text-xs ${
                          isSelected ? 'text-white/90' : 'text-[#6B625B] dark:text-[#A8A29E]'
                        }`}
                      >
                        {isOpen ? `${waitMins} min · ${activeQueue} in queue` : 'Temporarily Closed'}
                      </p>
                      <p
                        className={`mt-1 text-[11px] font-medium ${
                          isSelected ? 'text-white/80' : 'text-[#78716C] dark:text-[#A8A29E]'
                        }`}
                      >
                        {distanceMeters}m · {walkTimeLabel} walk · ★ {canteen.rating.toFixed(1)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* TODAY'S SPREAD MENU CONTAINER (MATCHING SCREENSHOT 2) */}
            <section
              ref={spreadSectionRef}
              aria-labelledby="spread-heading"
              className="rounded-[28px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5 sm:p-8 space-y-6 shadow-[0_6px_28px_rgba(28,25,23,0.03)] theme-surface"
            >
              {/* Spread Header */}
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#78716C] dark:text-[#A8A29E]">
                    {selectedCanteen?.name.toUpperCase()} · {canteenAllItems.length} DISHES
                  </p>
                  <h2
                    id="spread-heading"
                    className="mt-1 font-display text-3xl sm:text-[34px] font-extrabold tracking-[-0.03em]"
                  >
                    Today&apos;s spread
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Easy Order (1-Tap) Toggle */}
                  <div
                    className={`inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 transition-colors ${
                      easyOrderMode
                        ? 'border-[#BC3D0A] dark:border-[#EA580C] bg-[#FFF2E4] dark:bg-[#2B1D14]'
                        : 'border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F]'
                    }`}
                  >
                    <Zap
                      className={`h-3.5 w-3.5 ${
                        easyOrderMode
                          ? 'text-[#BC3D0A] dark:text-[#FB923C]'
                          : 'text-[#78716C] dark:text-[#A8A29E]'
                      }`}
                    />
                    <span className="text-xs font-bold text-[#1C1917] dark:text-[#FFFBF5]">
                      Easy Order
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={easyOrderMode}
                      aria-label="Toggle Easy Order 1-tap mode"
                      onClick={() => setEasyOrderMode((v) => !v)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        easyOrderMode ? 'bg-[#BC3D0A] dark:bg-[#EA580C]' : 'bg-[#DDD1C4] dark:bg-[#3A312B]'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                          easyOrderMode ? 'translate-x-4.5' : 'translate-x-1'
                        }`}
                      />
                    </button>

                    {easyOrderMode ? (
                      <div className="inline-flex items-center gap-1 border-l border-[#E7D4C0] dark:border-[#46362C] pl-2">
                        <button
                          type="button"
                          onClick={() => setEasyPayMethod('ONLINE')}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold cursor-pointer transition-colors ${
                            easyPayMethod === 'ONLINE'
                              ? 'bg-[#BC3D0A] dark:bg-[#EA580C] text-white'
                              : 'text-[#6B625B] dark:text-[#A8A29E]'
                          }`}
                        >
                          UPI
                        </button>
                        <button
                          type="button"
                          onClick={() => setEasyPayMethod('COD')}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold cursor-pointer transition-colors ${
                            easyPayMethod === 'COD'
                              ? 'bg-[#BC3D0A] dark:bg-[#EA580C] text-white'
                              : 'text-[#6B625B] dark:text-[#A8A29E]'
                          }`}
                        >
                          COD
                        </button>
                      </div>
                    ) : null}
                  </div>

                  <span className="inline-flex items-center gap-2 rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] px-4 py-2 font-mono-num text-xs font-bold text-[#1C1917] dark:text-[#FFFBF5]">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                    <span>{selectedCanteenStats.waitMinutes} min wait</span>
                  </span>
                </div>
              </div>

              {easyOrderMode ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F4CFA9] dark:border-[#5C3A24] bg-[#FFF5EA] dark:bg-[#271B13] px-4 py-2.5 text-xs">
                  <p className="font-semibold text-[#9A3412] dark:text-[#FDBA74]">
                    Easy Order is active — tap <span className="font-extrabold">Order Now</span> on any dish to get your pickup token in 1 tap ({easyPayMethod === 'ONLINE' ? 'Instant UPI' : 'Pay at Counter COD'}).
                  </p>
                  <button
                    type="button"
                    onClick={() => handleTabChange('tokens')}
                    className="font-bold text-[#BC3D0A] dark:text-[#FB923C] underline cursor-pointer shrink-0"
                  >
                    Open Token Board
                  </button>
                </div>
              ) : null}

              {/* Bold Category Tiles (POPULAR, SNACKS, MEALS, DRINKS, DESSERTS, FAST FOOD) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {SPREAD_CATEGORIES.map((cat) => {
                  const active = categoryFilter === cat.id;
                  const count =
                    cat.id === 'All'
                      ? canteenAllItems.length
                      : canteenAllItems.filter((i) => i.category === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`flex flex-col items-center justify-center rounded-2xl border px-3 py-3.5 text-center transition-all cursor-pointer ${
                        active
                          ? 'border-[#BC3D0A] dark:border-[#EA580C] bg-[#BC3D0A] dark:bg-[#EA580C] text-white shadow-[0_4px_14px_rgba(188,61,10,0.22)]'
                          : 'border-[#EFE2D5] dark:border-[#332B26] bg-[#FFFDF9] dark:bg-[#14110F] text-[#1C1917] dark:text-[#FFFBF5] hover:border-[#BC3D0A]/50'
                      }`}
                    >
                      <span className="text-xs sm:text-[13px] font-extrabold tracking-[0.06em]">
                        {cat.label}
                      </span>
                      <span
                        className={`mt-0.5 font-mono-num text-[11px] ${
                          active ? 'text-white/85' : 'text-[#78716C] dark:text-[#A8A29E]'
                        }`}
                      >
                        {count} {count === 1 ? 'item' : 'items'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Search, Dietary (Veg / Non-Veg / Sweets) & Express 5-Min Filter Row */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] p-1">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'veg', label: 'Veg' },
                        { id: 'non-veg', label: 'Non-Veg' },
                        { id: 'sweets', label: 'Sweets' },
                      ] as const
                    ).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDietaryFilter(d.id)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                          dietaryFilter === d.id
                            ? 'bg-white dark:bg-[#29221E] text-[#BC3D0A] dark:text-[#FB923C] shadow-xs'
                            : 'text-[#6B625B] dark:text-[#A8A29E]'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpressOnly((v) => !v)}
                    aria-pressed={expressOnly}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      expressOnly
                        ? 'border-[#BC3D0A] bg-[#BC3D0A] text-white'
                        : 'border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] text-[#57534E] dark:text-[#A8A29E] hover:border-[#BC3D0A]/50'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>Ready in 5 Min</span>
                  </button>
                </div>

                <div className="relative w-full md:w-64">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#78716C] dark:text-[#A8A29E]"
                    aria-hidden="true"
                  />
                  <label htmlFor="menu-search" className="sr-only">
                    Search dishes
                  </label>
                  <input
                    id="menu-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search samosa, dosa, sweets..."
                    className="w-full rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] pl-10 pr-4 py-2 text-xs font-medium focus:border-[#BC3D0A] focus:outline-none"
                  />
                </div>
              </div>

              {/* Dishes Grid */}
              {filteredMenu.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#E6D6C5] dark:border-[#332B26] p-10 text-center">
                  <p className="font-display text-lg font-bold">No matching dishes found</p>
                  <p className="mt-1 text-sm text-[#6B625B] dark:text-[#A8A29E]">
                    Clear filters to view the full {selectedCanteen?.name} menu.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('All');
                      setDietaryFilter('all');
                      setExpressOnly(false);
                      setSearchQuery('');
                    }}
                    className="mt-4 rounded-full bg-[#BC3D0A] px-5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredMenu.map((item) => {
                    const inCart = cart.find((c) => c.menuItemId === item.id);
                    const isExpress = item.prepMinutes <= 5;
                    return (
                      <article
                        key={item.id}
                        className="flex flex-col overflow-hidden rounded-[22px] border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFFDF9] dark:bg-[#181411] theme-surface hover:border-[#BC3D0A]/50"
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#FFF4E6] dark:bg-[#29221E]">
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className={`h-full w-full object-cover ${!item.inStock ? 'grayscale opacity-60' : ''}`}
                          />
                          {item.dealLabel ? (
                            <span className="absolute left-3 top-3 rounded-full bg-[#1C1917]/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#FFD460]">
                              {item.dealLabel}
                            </span>
                          ) : isExpress ? (
                            <span className="absolute left-3 top-3 rounded-full border border-[#F6C8A0] bg-[#FFF5EB]/95 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#BC3D0A]">
                              EXPRESS · {item.prepMinutes}m
                            </span>
                          ) : null}
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs text-[#6B625B] dark:text-[#A8A29E]">
                              <DietaryMark dietary={item.dietary} isSweet={item.isSweet} />
                              <span className="font-mono-num text-[11px]">
                                ~{item.prepMinutes} min
                              </span>
                            </div>

                            <div className="flex items-baseline justify-between gap-2">
                              <h3 className="font-display font-bold text-base text-[#1C1917] dark:text-[#FFFBF5]">
                                {item.name}
                              </h3>
                              <span className="font-mono-num text-base font-bold text-[#BC3D0A] dark:text-[#FB923C] shrink-0">
                                {formatCurrency(item.price)}
                              </span>
                            </div>

                            <p className="text-xs leading-relaxed text-[#6B625B] dark:text-[#A8A29E] line-clamp-2">
                              {item.description}
                            </p>
                          </div>

                          <div className="flex items-center justify-between pt-3 border-t border-[#EFE2D5] dark:border-[#332B26]">
                            <span
                              className={`text-[11px] font-bold uppercase tracking-[0.1em] ${
                                item.inStock
                                  ? 'text-[#047857] dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {item.inStock ? 'Available' : 'Out of Stock'}
                            </span>

                            {!item.inStock ? (
                              <button
                                type="button"
                                disabled
                                className="rounded-full border border-[#EFE2D5] dark:border-[#332B26] px-3.5 py-1.5 text-xs font-semibold text-[#78716C] opacity-60 cursor-not-allowed"
                              >
                                Unavailable
                              </button>
                            ) : easyOrderMode ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleAddItem(item)}
                                  aria-label={`Add ${item.name} to tray`}
                                  className="rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] hover:border-[#BC3D0A] px-2.5 py-2 text-[11px] font-bold text-[#57534E] dark:text-[#D6D3D1] transition-colors cursor-pointer"
                                >
                                  + Tray
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleQuickOneTapOrder(item)}
                                  aria-label={`Order ${item.name} now in 1 tap`}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] dark:hover:bg-[#C2410C] px-3.5 py-2 text-xs font-bold text-white transition-colors cursor-pointer shadow-[0_3px_10px_rgba(188,61,10,0.2)]"
                                >
                                  <Zap className="h-3.5 w-3.5" />
                                  <span>Order Now · {formatCurrency(item.price)}</span>
                                </button>
                              </div>
                            ) : inCart ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateQty(item.id, -1)}
                                  aria-label={`Remove one ${item.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] hover:border-[#BC3D0A] cursor-pointer"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="w-5 text-center font-mono-num text-sm font-bold">
                                  {inCart.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateQty(item.id, 1)}
                                  aria-label={`Add one more ${item.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#BC3D0A] dark:bg-[#EA580C] text-white hover:bg-[#9E3207] cursor-pointer"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAddItem(item)}
                                aria-label={`Add ${item.name} from ${selectedCanteen?.name}`}
                                className="rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] dark:hover:bg-[#C2410C] px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
                              >
                                Add to Tray
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* FOOD REVIEWS SECTION DIRECTLY BELOW TODAY'S SPREAD */}
            <FoodReviewsSection
              canteens={state.canteens}
              menuItems={state.menuItems}
              feedback={state.feedback}
              selectedCanteenId={selectedCanteen?.id ?? 'canteen1'}
              onSubmitFeedback={onSubmitFeedback}
              onShowNotice={setBannerNotice}
            />
          </div>
        ) : null}

        {/* ===================== COMPARE PRICES TAB (MATCHING SCREENSHOT 4) ===================== */}
        {activeTab === 'compare' ? (
          <ComparePricesView
            priceMatrix={priceMatrix}
            menuItems={state.menuItems}
            onOrderItem={(item) => {
              handleAddItem(item);
              setCartOpen(true);
            }}
          />
        ) : null}

        {/* ===================== LIVE TOKEN BOARD & MY ORDERS TAB (MATCHING SCREENSHOT 3) ===================== */}
        {activeTab === 'tokens' ? (
          <TokenBoardView
            allCampusOrders={state.orders}
            myOrders={myOrders}
            canteens={state.canteens}
            soundEnabled={soundEnabled}
            onToggleSound={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playReadyChime();
            }}
            onReorder={handleReorder}
            onCancelOrder={handleCancelOrderClick}
            onSubmitFeedback={onSubmitFeedback}
            onShowNotice={setBannerNotice}
            onOpenOrderPass={(order) => {
              setCelebratePass(false);
              setConfirmedOrder(order);
            }}
          />
        ) : null}

        {/* ===================== FOOD REVIEWS TAB ===================== */}
        {activeTab === 'reviews' ? (
          <FoodReviewsSection
            canteens={state.canteens}
            menuItems={state.menuItems}
            feedback={state.feedback}
            selectedCanteenId={selectedCanteen?.id ?? 'canteen1'}
            onSubmitFeedback={onSubmitFeedback}
            onShowNotice={setBannerNotice}
            standalone
          />
        ) : null}

        {/* ===================== EXPENSES & REWARDS TAB ===================== */}
        {activeTab === 'expenses' ? (
          <section aria-labelledby="expenses-heading" className="space-y-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#78716C] dark:text-[#A8A29E]">
                PERSONAL SPEND &amp; LOYALTY
              </p>
              <h1
                id="expenses-heading"
                className="mt-2 font-display text-3xl sm:text-[38px] font-extrabold tracking-[-0.03em]"
              >
                Your canteen expenses, kept private.
              </h1>
              <p className="mt-1.5 text-sm text-[#6B625B] dark:text-[#A8A29E]">
                Visible only to {student.username} — canteen staff can never view your personal spend or reward balance.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-[22px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A8A29E]">
                  This Week Spend
                </p>
                <p className="mt-2 font-mono-num text-2xl font-bold">
                  {formatCurrency(expenseStats.thisWeekSpend)}
                </p>
              </div>
              <div className="rounded-[22px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A8A29E]">
                  This Month Spend
                </p>
                <p className="mt-2 font-mono-num text-2xl font-bold">
                  {formatCurrency(expenseStats.thisMonthSpend)}
                </p>
              </div>
              <div className="rounded-[22px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A8A29E]">
                  Total Orders
                </p>
                <p className="mt-2 font-mono-num text-2xl font-bold">{expenseStats.totalOrdersCount}</p>
              </div>
              <div className="rounded-[22px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A8A29E]">
                  Loyalty Balance
                </p>
                <p className="mt-2 font-mono-num text-2xl font-bold text-[#BC3D0A] dark:text-[#FB923C]">
                  {student.loyaltyPoints} pts
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-[26px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-extrabold">Monthly Budget Guard</h2>
                  <span className="font-mono-num text-xs font-bold text-[#6B625B] dark:text-[#A8A29E]">
                    {budgetPct}% used
                  </span>
                </div>

                <div className="h-3 w-full overflow-hidden rounded-full bg-[#FFF2E4] dark:bg-[#29221E]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      budgetPct >= 100
                        ? 'bg-rose-600'
                        : budgetPct >= 80
                        ? 'bg-amber-500'
                        : 'bg-[#BC3D0A] dark:bg-[#EA580C]'
                    }`}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>

                {budgetPct >= 80 ? (
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                    {budgetPct >= 100
                      ? 'Gentle heads-up: You have reached your monthly campus food budget.'
                      : 'Gentle heads-up: You have used over 80% of your monthly food budget.'}
                  </p>
                ) : (
                  <p className="text-xs text-[#6B625B] dark:text-[#A8A29E]">
                    Remaining this month:{' '}
                    <strong className="font-mono-num text-[#1C1917] dark:text-[#FFFBF5]">
                      {formatCurrency(Math.max(0, monthlyBudget - expenseStats.thisMonthSpend))}
                    </strong>
                  </p>
                )}

                <form onSubmit={handleSaveBudget} className="flex flex-wrap items-end gap-2.5 pt-2">
                  <div className="flex-1 min-w-[160px]">
                    <label
                      htmlFor="monthly-budget-input"
                      className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#78716C] mb-1.5"
                    >
                      Monthly Limit (₹)
                    </label>
                    <input
                      id="monthly-budget-input"
                      type="number"
                      min={100}
                      step={50}
                      value={budgetInput}
                      onChange={(e) => setBudgetInput(e.target.value)}
                      className="w-full rounded-xl border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] px-3.5 py-2 text-sm font-mono-num focus:border-[#BC3D0A] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Update Budget
                  </button>
                </form>
                {budgetError ? (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{budgetError}</p>
                ) : null}
              </div>

              <div className="rounded-[26px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-4">
                <h2 className="font-display text-lg font-extrabold">Spend Breakdown by Canteen</h2>
                {expenseStats.byCanteen.length === 0 ? (
                  <p className="text-sm text-[#6B625B] dark:text-[#A8A29E]">
                    No canteen spending recorded in the past 30 days.
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {expenseStats.byCanteen.map((row) => (
                      <div key={row.canteenId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold">{row.canteenName}</span>
                          <span className="font-mono-num">
                            {formatCurrency(row.amount)} ({row.percentage}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#FFF2E4] dark:bg-[#29221E]">
                          <div
                            className="h-full rounded-full bg-[#BC3D0A] dark:bg-[#EA580C]"
                            style={{ width: `${row.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-[26px] border border-[#EFE2D5] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EFE2D5] dark:border-[#332B26]">
                <h2 className="font-display text-lg font-extrabold">Past Transactions</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] text-[11px] uppercase tracking-[0.12em] text-[#78716C] dark:text-[#A8A29E]">
                    <tr>
                      <th className="px-6 py-3 font-bold">Token</th>
                      <th className="px-6 py-3 font-bold">Canteen</th>
                      <th className="px-6 py-3 font-bold">Payment</th>
                      <th className="px-6 py-3 font-bold">Stage</th>
                      <th className="px-6 py-3 font-bold text-right">Points</th>
                      <th className="px-6 py-3 font-bold text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE2D5] dark:divide-[#332B26]">
                    {myOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-[#FFF8F0] dark:hover:bg-[#241E1A]">
                        <td className="px-6 py-3 font-mono-num font-bold text-[#BC3D0A] dark:text-[#FB923C]">
                          {order.token}
                        </td>
                        <td className="px-6 py-3 font-medium">{order.canteenName}</td>
                        <td className="px-6 py-3 font-mono-num text-xs">{order.paymentStatus}</td>
                        <td className="px-6 py-3 text-xs">{order.stage}</td>
                        <td className="px-6 py-3 text-right font-mono-num text-xs font-bold text-[#047857] dark:text-emerald-400">
                          +{order.pointsEarned}
                        </td>
                        <td className="px-6 py-3 text-right font-mono-num font-bold">
                          {formatCurrency(order.totalAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : null}
      </main>

      {/* Sticky Quick-Checkout Bar whenever items are in the tray */}
      {cart.length > 0 && !cartOpen ? (
        <div className="fixed bottom-4 inset-x-4 z-40 mx-auto max-w-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-full border border-[#F1D5B8] dark:border-[#49372B] bg-white/96 dark:bg-[#1F1A17]/96 backdrop-blur-md px-4 sm:px-5 py-2.5 shadow-[0_12px_32px_rgba(28,25,23,0.16)]">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF2E4] dark:bg-[#2B1F16] font-mono-num text-xs font-extrabold text-[#BC3D0A] dark:text-[#FB923C]">
                {totalCartItems}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate text-[#1C1917] dark:text-[#FFFBF5]">
                  {cartCanteen?.name} ·{' '}
                  <span className="font-mono-num text-[#BC3D0A] dark:text-[#FB923C]">
                    {formatCurrency(cart.reduce((s, i) => s + i.price * i.quantity, 0))}
                  </span>
                </p>
                <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] truncate">
                  {cart.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-0.5 rounded-full border border-[#EFE2D5] dark:border-[#332B26] bg-[#FFF8F0] dark:bg-[#14110F] p-0.5">
                <button
                  type="button"
                  onClick={() => setEasyPayMethod('ONLINE')}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                    easyPayMethod === 'ONLINE'
                      ? 'bg-[#BC3D0A] dark:bg-[#EA580C] text-white'
                      : 'text-[#6B625B] dark:text-[#A8A29E]'
                  }`}
                >
                  UPI QR
                </button>
                <button
                  type="button"
                  onClick={() => setEasyPayMethod('COD')}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                    easyPayMethod === 'COD'
                      ? 'bg-[#BC3D0A] dark:bg-[#EA580C] text-white'
                      : 'text-[#6B625B] dark:text-[#A8A29E]'
                  }`}
                >
                  Pay at Canteen
                </button>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="rounded-full border border-[#EFE2D5] dark:border-[#332B26] px-3 py-2 text-xs font-bold text-[#57534E] dark:text-[#D6D3D1] hover:border-[#BC3D0A] cursor-pointer"
              >
                Edit Tray
              </button>
              <button
                type="button"
                onClick={handleQuickPlaceCart}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] dark:hover:bg-[#C2410C] px-4 py-2 text-xs font-bold text-white cursor-pointer shadow-[0_4px_12px_rgba(188,61,10,0.24)]"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>{easyPayMethod === 'ONLINE' ? 'Pay UPI · Get QR' : 'Get Counter Token'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        canteen={cartCanteen}
        menuItems={state.menuItems}
        student={student}
        onUpdateQty={handleUpdateQty}
        onAssignFriend={handleAssignFriend}
        onClearCart={() => setCart([])}
        onPlaceOrder={handlePlaceOrderSubmit}
      />

      <OrderConfirmationModal
        order={confirmedOrder}
        currentLoyaltyPoints={student.loyaltyPoints}
        celebrate={celebratePass}
        onClose={() => setConfirmedOrder(null)}
        onViewTokenBoard={() => {
          setConfirmedOrder(null);
          handleTabChange('tokens');
        }}
      />
    </div>
  );
}
