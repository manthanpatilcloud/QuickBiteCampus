import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  ImagePlus,
  Plus,
  QrCode,
  Receipt,
  Search,
  Star,
  X,
} from 'lucide-react';
import type {
  AppState,
  Canteen,
  CanteenExpense,
  CanteenSafeOrder,
  DietaryType,
  ExpenseCategory,
  FoodCategory,
  MenuItem,
  OrderStage,
  UserAccount,
} from '../../types/quickbite';
import { IMAGE_PRESET_OPTIONS } from '../../data/seedData';
import {
  canAccessCanteen,
  computeCanteenFinance,
  formatCurrency,
  formatTimeShort,
  getNextOrderStage,
  getVisibleMenuForCanteenStaff,
  getVisibleOrdersForCanteenStaff,
} from '../../utils/quickbiteLogic';
import { AppTopBar } from '../AppTopBar';
import { DietaryMark } from '../DietaryMark';
import { QrCodeSvg } from '../QrCodeSvg';

interface CanteenStaffDashboardProps {
  staffUser: UserAccount;
  state: AppState;
  darkMode: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
  onAdvanceOrderStage: (orderId: string, nextStage: OrderStage, collectCod?: boolean) => void;
  onUpdateCanteenConfig: (
    canteenId: string,
    patch: Partial<Pick<Canteen, 'parallelCounters' | 'delayBufferMinutes' | 'openHours' | 'expressSlot' | 'upiId'>>
  ) => void;
  onAddMenuItem: (item: Omit<MenuItem, 'id'>) => void;
  onUpdateMenuItem: (itemId: string, patch: Partial<MenuItem>) => void;
  onAddCashExpense: (expense: Omit<CanteenExpense, 'id' | 'createdAt'>) => void;
}

const CATEGORIES: FoodCategory[] = ['Snacks', 'Meals', 'Beverages', 'Desserts', 'Fast Food'];
const EXPENSE_CATEGORIES: ExpenseCategory[] = ['Ingredients', 'Supplies', 'Utilities', 'Staff', 'Maintenance'];

export function CanteenStaffDashboard({
  staffUser,
  state,
  darkMode,
  onToggleDark,
  onLogout,
  onAdvanceOrderStage,
  onUpdateCanteenConfig,
  onAddMenuItem,
  onUpdateMenuItem,
  onAddCashExpense,
}: CanteenStaffDashboardProps) {
  const [activeTab, setActiveTab] = useState<'queue' | 'menu' | 'verify' | 'finance'>('queue');
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [notice, setNotice] = useState<{ tone: 'success' | 'warn'; text: string } | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<CanteenSafeOrder | null>(null);

  // Verify QR / Token state
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyFeedback, setVerifyFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  // Add menu item state
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState<FoodCategory>('Snacks');
  const [itemDietary, setItemDietary] = useState<DietaryType>('veg');
  const [itemIsSweet, setItemIsSweet] = useState(false);
  const [itemPrice, setItemPrice] = useState('');
  const [itemPrep, setItemPrep] = useState('5');
  const [itemDesc, setItemDesc] = useState('');
  const [itemImage, setItemImage] = useState<string>(IMAGE_PRESET_OPTIONS[0].url);
  const [menuError, setMenuError] = useState<string | null>(null);

  // Schedule & UPI state
  const myCanteen = useMemo(
    () => state.canteens.find((c) => c.id === staffUser.assignedCanteenId),
    [state.canteens, staffUser.assignedCanteenId]
  );

  const [upiDraft, setUpiDraft] = useState(myCanteen?.upiId ?? '');
  const [openHoursDraft, setOpenHoursDraft] = useState(myCanteen?.openHours ?? '');
  const [expressSlotDraft, setExpressSlotDraft] = useState(myCanteen?.expressSlot ?? '');

  // Cash Expense form state
  const [expDesc, setExpDesc] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Ingredients');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expError, setExpError] = useState<string | null>(null);
  const [txFilter, setTxFilter] = useState<'all' | 'online' | 'cod' | 'expense'>('all');
  const [txSearch, setTxSearch] = useState('');

  // Tick live countdown timers every 10 seconds
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, []);

  // Strict authorization guard
  if (!myCanteen || !canAccessCanteen(staffUser, myCanteen.id)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFFBF5] dark:bg-[#14110F] p-6">
        <div className="max-w-md rounded-2xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-[#1F1A17] p-6 text-center space-y-3">
          <h1 className="font-display text-xl font-bold">Access Denied</h1>
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
            Your account does not have permission to manage this canteen.
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
          >
            Return to Sign In
          </button>
        </div>
      </div>
    );
  }

  // Strictly isolated canteen data projections (zero student spend/loyalty data)
  const myOrders = useMemo(
    () => getVisibleOrdersForCanteenStaff(staffUser, state.orders),
    [staffUser, state.orders]
  );

  const myMenu = useMemo(
    () => getVisibleMenuForCanteenStaff(staffUser, state.menuItems),
    [staffUser, state.menuItems]
  );

  const myExpenses = useMemo(
    () => state.canteenExpenses.filter((e) => e.canteenId === myCanteen.id),
    [state.canteenExpenses, myCanteen.id]
  );

  const myFeedback = useMemo(
    () => state.feedback.filter((f) => f.canteenId === myCanteen.id),
    [state.feedback, myCanteen.id]
  );

  const finance = useMemo(
    () => computeCanteenFinance(myCanteen.id, myOrders, myExpenses),
    [myCanteen.id, myOrders, myExpenses]
  );

  const activeQueueOrders = useMemo(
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

  const popularItems = useMemo(() => {
    const counts = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const order of myOrders) {
      if (order.stage === 'Cancelled' || order.stage === 'Rejected') continue;
      for (const item of order.items) {
        const prev = counts.get(item.name) ?? { name: item.name, qty: 0, revenue: 0 };
        prev.qty += item.quantity;
        prev.revenue += item.price * item.quantity;
        counts.set(item.name, prev);
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [myOrders]);

  const periodSales = useMemo(() => {
    const dayMs = 86400_000;
    let daily = 0;
    let weekly = 0;
    let monthly = 0;
    for (const o of myOrders) {
      if (o.stage === 'Cancelled' || o.stage === 'Rejected') continue;
      const age = nowTick - new Date(o.createdAt).getTime();
      if (age <= dayMs) daily += o.totalAmount;
      if (age <= 7 * dayMs) weekly += o.totalAmount;
      if (age <= 30 * dayMs) monthly += o.totalAmount;
    }
    return { daily, weekly, monthly };
  }, [myOrders, nowTick]);

  const combinedTransactions = useMemo(() => {
    const rows: {
      id: string;
      date: string;
      ref: string;
      description: string;
      kind: 'online' | 'cod' | 'expense';
      status: string;
      amount: number;
    }[] = [];

    for (const o of myOrders) {
      if (o.stage === 'Cancelled' || o.stage === 'Rejected') continue;
      rows.push({
        id: o.id,
        date: o.createdAt,
        ref: o.token,
        description: o.items.map((i) => `${i.quantity}× ${i.name}`).join(', '),
        kind: o.paymentMethod === 'ONLINE' ? 'online' : 'cod',
        status:
          o.paymentMethod === 'ONLINE'
            ? 'Online PAID'
            : o.codCollected
            ? 'COD Collected'
            : 'COD Pending',
        amount: o.totalAmount,
      });
    }

    for (const exp of myExpenses) {
      rows.push({
        id: exp.id,
        date: exp.createdAt,
        ref: exp.category,
        description: exp.description,
        kind: 'expense',
        status: `Cash Expense (${exp.date})`,
        amount: -exp.amount,
      });
    }

    const q = txSearch.trim().toLowerCase();
    return rows
      .filter((r) => (txFilter === 'all' ? true : r.kind === txFilter))
      .filter(
        (r) =>
          !q ||
          r.ref.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.status.toLowerCase().includes(q)
      )
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [myOrders, myExpenses, txFilter, txSearch]);

  const handleImageFileUpload = (file: File | undefined, onLoaded: (dataUrl: string) => void) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMenuError('Please choose a valid image file (PNG, JPG, WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoaded(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddMenuSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(itemPrice);
    const prepNum = Number(itemPrep);
    if (!itemName.trim()) {
      setMenuError('Item name is required.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 5) {
      setMenuError('Enter a valid price (₹5 or higher).');
      return;
    }
    if (!Number.isFinite(prepNum) || prepNum < 1 || prepNum > 45) {
      setMenuError('Prep time should be between 1 and 45 minutes.');
      return;
    }
    setMenuError(null);
    onAddMenuItem({
      canteenId: myCanteen.id,
      name: itemName.trim(),
      category: itemCategory,
      dietary: itemDietary,
      isSweet: itemIsSweet || itemCategory === 'Desserts',
      price: Math.round(priceNum),
      prepMinutes: Math.round(prepNum),
      inStock: true,
      description: itemDesc.trim() || `Freshly prepared ${itemName.trim()} at ${myCanteen.name}.`,
      imageUrl: itemImage || IMAGE_PRESET_OPTIONS[0].url,
    });
    setItemName('');
    setItemPrice('');
    setItemDesc('');
    setItemIsSweet(false);
    setNotice({ tone: 'success', text: `Added "${itemName.trim()}" to ${myCanteen.name} menu.` });
  };

  const handleVerifyPickup = (rawInput: string) => {
    const query = rawInput.trim().toUpperCase();
    if (!query) {
      setVerifyFeedback({ tone: 'error', text: 'Enter an Order Token or scan a Pickup QR code.' });
      return;
    }
    const match = myOrders.find(
      (o) =>
        o.token.toUpperCase() === query ||
        (o.qrPayload && o.qrPayload.toUpperCase() === query)
    );
    if (!match) {
      setVerifyFeedback({
        tone: 'error',
        text: `Token "${rawInput.trim()}" not found in ${myCanteen.name} queue (other canteens are strictly isolated).`,
      });
      return;
    }
    if (match.stage === 'Collected') {
      setVerifyFeedback({ tone: 'error', text: `Order ${match.token} was already collected.` });
      return;
    }
    if (match.stage === 'Cancelled' || match.stage === 'Rejected') {
      setVerifyFeedback({
        tone: 'error',
        text: `Order ${match.token} is ${match.stage.toLowerCase()} and cannot be dispensed.`,
      });
      return;
    }

    onAdvanceOrderStage(match.id, 'Collected', match.paymentMethod === 'COD');
    const verifiedOrder: CanteenSafeOrder = {
      ...match,
      stage: 'Collected',
      codCollected: match.paymentMethod === 'COD' ? true : match.codCollected,
    };
    setInvoiceOrder(verifiedOrder);
    setVerifyInput('');
    setVerifyFeedback({
      tone: 'success',
      text:
        match.paymentMethod === 'COD'
          ? `Verified Token ${match.token} & collected ${formatCurrency(match.totalAmount)} COD cash!`
          : `Verified Pickup QR for ${match.token} (PAID Online) — marked Collected.`,
    });
  };

  const handleAddExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expDesc.trim()) {
      setExpError('Enter an expense description.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setExpError('Enter a valid expense amount greater than ₹0.');
      return;
    }
    setExpError(null);
    onAddCashExpense({
      canteenId: myCanteen.id,
      description: expDesc.trim(),
      category: expCategory,
      amount: Math.round(amt),
      date: expDate,
    });
    setExpDesc('');
    setExpAmount('');
    setNotice({
      tone: 'success',
      text: `Logged manual cash expense of ${formatCurrency(amt)} under ${expCategory}.`,
    });
  };

  return (
    <div className="min-h-screen bg-[#FFF8F0] dark:bg-[#14110F] text-[#1C1917] dark:text-[#FFFBF5] theme-surface">
      <AppTopBar
        navItems={[
          { id: 'queue', label: 'Order Queue', count: activeQueueOrders.length, icon: <Clock className="h-4 w-4" /> },
          { id: 'menu', label: 'Menu & Images', icon: <ImagePlus className="h-4 w-4" /> },
          { id: 'verify', label: 'Verify QR & UPI', icon: <QrCode className="h-4 w-4" /> },
          { id: 'finance', label: 'Finance', icon: <Receipt className="h-4 w-4" /> },
        ]}
        activeNav={activeTab}
        onSelectNav={(id) => {
          setActiveTab(id as typeof activeTab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        darkMode={darkMode}
        onToggleDark={onToggleDark}
        userName={staffUser.name}
        roleLabel="CANTEEN STAFF"
        onLogout={onLogout}
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Canteen Isolation Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 rounded-[26px] border border-[#F0DFCE] dark:border-[#382C25] bg-gradient-to-br from-[#FFFDF9] via-[#FFF4E5] to-[#FFE6C7] dark:from-[#231B16] dark:via-[#221914] dark:to-[#2D1D13] p-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#BC3D0A] dark:text-[#FB923C]">
              ISOLATED CANTEEN STAFF WORKSPACE · {myCanteen.shortCode}
            </p>
            <h1 className="font-display text-3xl font-extrabold mt-1.5">{myCanteen.name} Dashboard</h1>
            <p className="text-sm text-[#6B625B] dark:text-[#A8A29E] mt-1">
              Showing only {myCanteen.name} orders, menu, and sales. Student personal expenses and loyalty balances are strictly hidden.
            </p>
          </div>
          <div className="rounded-full border border-[#EFE2D5] dark:border-[#3A2E27] bg-white/90 dark:bg-[#1F1A17]/90 px-4 py-2 text-xs text-[#6B625B] dark:text-[#A8A29E] font-mono-num shrink-0">
            Status: <strong className="text-[#1C1917] dark:text-[#FFFBF5] uppercase">{myCanteen.status}</strong> · Counters:{' '}
            <strong>{myCanteen.parallelCounters}</strong> · Delay: <strong>+{myCanteen.delayBufferMinutes}m</strong>
          </div>
        </section>

        {notice ? (
          <div
            role="status"
            className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm ${
              notice.tone === 'success'
                ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
                : 'border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200'
            }`}
          >
            <span className="font-medium">{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Live 7-Metric Summary Bar */}
        <section
          aria-label="Live Canteen Metrics"
          className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3"
        >
          {[
            { label: 'Total Orders', value: String(finance.totalOrders), tone: 'default' },
            { label: 'Active Load', value: `${finance.activeKitchenLoad} in prep`, tone: 'accent' },
            { label: 'Online Revenue', value: formatCurrency(finance.onlineRevenue), tone: 'green' },
            { label: 'Cash Collected', value: formatCurrency(finance.cashCollectedCod), tone: 'green' },
            { label: 'Pending COD', value: formatCurrency(finance.pendingCod), tone: 'amber' },
            { label: 'Cash Expenses', value: formatCurrency(finance.manualCashExpenses), tone: 'red' },
            { label: 'Net Balance', value: formatCurrency(finance.netCanteenBalance), tone: 'accent' },
          ].map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] px-3.5 py-3"
            >
              <p className="text-[11px] font-medium text-[#57534E] dark:text-[#A8A29E] truncate">
                {metric.label}
              </p>
              <p
                className={`mt-1 font-mono-num text-base font-bold ${
                  metric.tone === 'accent'
                    ? 'text-[#F97316] dark:text-[#FB923C]'
                    : metric.tone === 'green'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : metric.tone === 'amber'
                    ? 'text-amber-700 dark:text-amber-400'
                    : metric.tone === 'red'
                    ? 'text-rose-700 dark:text-rose-400'
                    : ''
                }`}
              >
                {metric.value}
              </p>
            </div>
          ))}
        </section>

        {/* ===================== TAB 1: LIVE ORDER QUEUE ===================== */}
        {activeTab === 'queue' ? (
          <div className="space-y-6">
            {/* Kitchen Counters & Delay Buffer Controls */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5">
              <div>
                <h2 className="font-display text-lg font-bold">Kitchen Capacity &amp; Wait-Time Controls</h2>
                <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-0.5">
                  Adjust parallel kitchen counters (1–4) or add a delay buffer to recalculate student wait times immediately.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E] mr-1">
                    Counters:
                  </span>
                  {[1, 2, 3, 4].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        onUpdateCanteenConfig(myCanteen.id, { parallelCounters: num });
                        setNotice({
                          tone: 'success',
                          text: `Updated ${myCanteen.name} parallel counters to ${num}.`,
                        });
                      }}
                      className={`h-9 w-9 rounded-lg font-mono-num text-xs font-semibold cursor-pointer transition-colors ${
                        myCanteen.parallelCounters === num
                          ? 'bg-[#F97316] text-white'
                          : 'border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F]'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateCanteenConfig(myCanteen.id, {
                        delayBufferMinutes: myCanteen.delayBufferMinutes + 5,
                      });
                      setNotice({ tone: 'warn', text: 'Added +5 min delay buffer to active orders.' });
                    }}
                    className="rounded-lg border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] hover:border-[#F97316] px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    +5 min Delay
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateCanteenConfig(myCanteen.id, {
                        delayBufferMinutes: myCanteen.delayBufferMinutes + 10,
                      });
                      setNotice({ tone: 'warn', text: 'Added +10 min delay buffer to active orders.' });
                    }}
                    className="rounded-lg border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] hover:border-[#F97316] px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    +10 min Delay
                  </button>
                  {myCanteen.delayBufferMinutes > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateCanteenConfig(myCanteen.id, { delayBufferMinutes: 0 });
                        setNotice({ tone: 'success', text: 'Cleared kitchen delay buffer.' });
                      }}
                      className="rounded-lg px-2.5 py-2 text-xs font-semibold text-[#F97316] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Order Queue Cards */}
            {myOrders.length === 0 ? (
              <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-10 text-center">
                <p className="font-display text-lg font-semibold">No orders in {myCanteen.name} queue</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {myOrders.map((order) => {
                  const remainingMs = new Date(order.estimatedReadyAt).getTime() - nowTick;
                  const remainingMins = Math.ceil(remainingMs / 60_000);
                  const isActive =
                    order.stage === 'Order Placed' ||
                    order.stage === 'Accepted' ||
                    order.stage === 'Preparing';
                  const isOverdue = isActive && remainingMs < 0;
                  const nextStage = getNextOrderStage(order.stage);

                  return (
                    <article
                      key={order.id}
                      className={`flex flex-col justify-between rounded-2xl border bg-white dark:bg-[#1F1A17] p-5 space-y-4 ${
                        isOverdue
                          ? 'border-rose-500 dark:border-rose-500/80 ring-1 ring-rose-500/25'
                          : 'border-[#F3E8DC] dark:border-[#332B26]'
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Header row */}
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                              <span className="font-mono-num text-xl font-bold text-[#F97316] dark:text-[#FB923C]">
                                {order.token}
                              </span>
                              <span className="text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
                                · {order.stage}
                              </span>
                              <span
                                className={`font-mono-num text-xs font-bold ${
                                  order.paymentStatus === 'PAID'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                · {order.paymentStatus}
                              </span>
                            </div>
                            <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-0.5">
                              Ordered {formatTimeShort(order.createdAt)} · Total{' '}
                              <strong className="font-mono-num text-[#1C1917] dark:text-[#FFFBF5]">
                                {formatCurrency(order.totalAmount)}
                              </strong>
                            </p>
                          </div>

                          {/* Countdown timer */}
                          {isActive ? (
                            <div
                              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono-num text-xs font-bold shrink-0 ${
                                isOverdue
                                  ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                  : 'border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F]'
                              }`}
                            >
                              <Clock className="h-3.5 w-3.5" />
                              <span>
                                {isOverdue
                                  ? `OVERDUE ${Math.abs(remainingMins)}m`
                                  : `${Math.max(1, remainingMins)}m left`}
                              </span>
                            </div>
                          ) : null}
                        </div>

                        {/* COD Cash Collection Reminder */}
                        {order.paymentMethod === 'COD' && !order.codCollected && order.stage !== 'Cancelled' && order.stage !== 'Rejected' ? (
                          <div className="rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/35 px-3.5 py-2.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                            COLLECT {formatCurrency(order.totalAmount)} (COD) BEFORE DISPENSING
                          </div>
                        ) : null}

                        {/* Free Gift Loyalty Tag */}
                        {order.freeGiftClaimed ? (
                          <div className="rounded-xl border border-[#F59E0B]/40 bg-[#FFF6EA] dark:bg-[#2A2018] px-3.5 py-2 text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                            Include Free Loyalty Gift: {order.freeGiftClaimed}
                          </div>
                        ) : null}

                        {/* Ordered items list */}
                        <ul className="divide-y divide-[#F3E8DC] dark:divide-[#332B26] rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3.5 py-1 text-sm">
                          {order.items.map((item) => (
                            <li key={item.menuItemId} className="flex items-center justify-between py-2 gap-2">
                              <span className="flex items-center gap-2 min-w-0">
                                <DietaryMark dietary={item.dietary} showLabel={false} />
                                <span className="font-medium truncate">
                                  {item.quantity}× {item.name}
                                </span>
                              </span>
                              <span className="font-mono-num text-xs text-[#57534E] dark:text-[#A8A29E]">
                                {formatCurrency(item.price * item.quantity)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Stage Action Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F3E8DC] dark:border-[#332B26]">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(order)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] px-3 py-2 text-xs font-semibold hover:border-[#F97316] cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>Invoice</span>
                        </button>

                        <div className="flex flex-wrap items-center gap-2">
                          {order.stage === 'Order Placed' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onAdvanceOrderStage(order.id, 'Rejected');
                                  setNotice({ tone: 'warn', text: `Rejected order ${order.token}.` });
                                }}
                                className="rounded-xl border border-rose-300 dark:border-rose-800 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              >
                                Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onAdvanceOrderStage(order.id, 'Accepted');
                                  setNotice({ tone: 'success', text: `Accepted order ${order.token}.` });
                                }}
                                className="rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                              >
                                Accept Order
                              </button>
                            </>
                          ) : nextStage ? (
                            <button
                              type="button"
                              onClick={() => {
                                const collectCod = nextStage === 'Collected' && order.paymentMethod === 'COD';
                                onAdvanceOrderStage(order.id, nextStage, collectCod);
                                setNotice({
                                  tone: 'success',
                                  text:
                                    collectCod
                                      ? `Order ${order.token} marked Collected & ${formatCurrency(order.totalAmount)} COD recorded.`
                                      : `Order ${order.token} moved to ${nextStage}.`,
                                });
                              }}
                              className="rounded-full bg-[#BC3D0A] hover:bg-[#9E3207] dark:bg-[#EA580C] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                            >
                              {nextStage === 'Collected' && order.paymentMethod === 'COD'
                                ? `Collect ${formatCurrency(order.totalAmount)} & Mark Collected`
                                : `Mark ${nextStage}`}
                            </button>
                          ) : (
                            <span className="text-xs font-bold text-[#047857] dark:text-emerald-400">
                              {order.stage}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {/* ===================== TAB 2: MENU, IMAGES & SCHEDULE ===================== */}
        {activeTab === 'menu' ? (
          <div className="space-y-6">
            {/* Pickup Schedule Editor */}
            <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-5">
              <h2 className="font-display text-lg font-bold mb-3">Pickup Schedule &amp; Express Hours</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label htmlFor="open-hours-input" className="block text-xs font-medium mb-1">
                    Counter Open Hours
                  </label>
                  <input
                    id="open-hours-input"
                    type="text"
                    value={openHoursDraft}
                    onChange={(e) => setOpenHoursDraft(e.target.value)}
                    className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="express-slot-input" className="block text-xs font-medium mb-1">
                    Express Lane Slot
                  </label>
                  <input
                    id="express-slot-input"
                    type="text"
                    value={expressSlotDraft}
                    onChange={(e) => setExpressSlotDraft(e.target.value)}
                    className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateCanteenConfig(myCanteen.id, {
                      openHours: openHoursDraft.trim() || myCanteen.openHours,
                      expressSlot: expressSlotDraft.trim() || myCanteen.expressSlot,
                    });
                    setNotice({ tone: 'success', text: 'Updated pickup schedule.' });
                  }}
                  className="rounded-xl bg-[#F97316] hover:bg-[#EA580C] px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Save Schedule
                </button>
              </div>
            </div>

            {/* Add New Menu Item (with Image Picker & Veg/Non-Veg/Sweet) */}
            <form
              onSubmit={handleAddMenuSubmit}
              className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Plus className="h-4 w-4 text-[#F97316]" />
                <span>Add New Item to {myCanteen.name} Menu</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label htmlFor="new-item-name" className="block text-xs font-medium mb-1">
                    Dish Name
                  </label>
                  <input
                    id="new-item-name"
                    type="text"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="e.g. Kaju Katli or Egg Roll"
                    className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="new-item-category" className="block text-xs font-medium mb-1">
                    Category
                  </label>
                  <select
                    id="new-item-category"
                    value={itemCategory}
                    onChange={(e) => setItemCategory(e.target.value as FoodCategory)}
                    className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="new-item-dietary" className="block text-xs font-medium mb-1">
                    Dietary Type
                  </label>
                  <select
                    id="new-item-dietary"
                    value={itemDietary}
                    onChange={(e) => setItemDietary(e.target.value as DietaryType)}
                    className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-sm"
                  >
                    <option value="veg">Veg</option>
                    <option value="non-veg">Non-Veg</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="new-item-price" className="block text-xs font-medium mb-1">
                      Price (₹)
                    </label>
                    <input
                      id="new-item-price"
                      type="number"
                      min={5}
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      placeholder="45"
                      className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label htmlFor="new-item-prep" className="block text-xs font-medium mb-1">
                      Prep (min)
                    </label>
                    <input
                      id="new-item-prep"
                      type="number"
                      min={1}
                      max={45}
                      value={itemPrep}
                      onChange={(e) => setItemPrep(e.target.value)}
                      className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-sm font-mono-num"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                <div className="lg:col-span-5">
                  <label htmlFor="new-item-desc" className="block text-xs font-medium mb-1">
                    Short Description
                  </label>
                  <input
                    id="new-item-desc"
                    type="text"
                    value={itemDesc}
                    onChange={(e) => setItemDesc(e.target.value)}
                    placeholder="Freshly prepared ingredients, portion size..."
                    className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-sm"
                  />
                </div>
                <div className="lg:col-span-4">
                  <label htmlFor="new-item-image" className="block text-xs font-medium mb-1">
                    Dish Photo (Preset or Upload)
                  </label>
                  <div className="flex gap-2">
                    <select
                      id="new-item-image"
                      value={IMAGE_PRESET_OPTIONS.some((p) => p.url === itemImage) ? itemImage : ''}
                      onChange={(e) => {
                        if (e.target.value) setItemImage(e.target.value);
                      }}
                      className="flex-1 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-xs"
                    >
                      {IMAGE_PRESET_OPTIONS.map((opt) => (
                        <option key={opt.url} value={opt.url}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] hover:border-[#F97316] px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap">
                      <ImagePlus className="h-3.5 w-3.5 text-[#F97316]" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) =>
                          handleImageFileUpload(e.target.files?.[0], (url) => setItemImage(url))
                        }
                      />
                    </label>
                  </div>
                </div>
                <div className="lg:col-span-3 flex items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={itemIsSweet}
                      onChange={(e) => setItemIsSweet(e.target.checked)}
                      className="h-4 w-4 accent-[#F97316]"
                    />
                    <span>Mark as Sweet</span>
                  </label>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#F97316] hover:bg-[#EA580C] px-4 py-2.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    Add Item
                  </button>
                </div>
              </div>

              {menuError ? (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {menuError}
                </p>
              ) : null}
            </form>

            {/* Existing Menu Table / Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {myMenu.map((item) => (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] flex flex-col"
                >
                  <div className="relative aspect-[4/3] w-full bg-[#FDF4E7] dark:bg-[#29221E]">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover ${!item.inStock ? 'grayscale opacity-60' : ''}`}
                    />
                    <label className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-black/70 px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer hover:bg-black/85">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>Change Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) =>
                          handleImageFileUpload(e.target.files?.[0], (url) => {
                            onUpdateMenuItem(item.id, { imageUrl: url });
                            setNotice({ tone: 'success', text: `Updated photo for ${item.name}.` });
                          })
                        }
                      />
                    </label>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#A8A29E]">
                        <DietaryMark dietary={item.dietary} isSweet={item.isSweet} />
                        <span>{item.category}</span>
                      </div>
                      <h3 className="font-semibold text-base mt-1">{item.name}</h3>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <label className="flex flex-col gap-1">
                        <span className="text-[#57534E] dark:text-[#A8A29E]">Price (₹)</span>
                        <input
                          type="number"
                          min={5}
                          value={item.price}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isFinite(val) && val >= 5) {
                              onUpdateMenuItem(item.id, { price: Math.round(val) });
                            }
                          }}
                          className="rounded-lg border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-2.5 py-1.5 font-mono-num font-semibold"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[#57534E] dark:text-[#A8A29E]">Prep (min)</span>
                        <input
                          type="number"
                          min={1}
                          max={45}
                          value={item.prepMinutes}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isFinite(val) && val >= 1 && val <= 45) {
                              onUpdateMenuItem(item.id, { prepMinutes: Math.round(val) });
                            }
                          }}
                          className="rounded-lg border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-2.5 py-1.5 font-mono-num font-semibold"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateMenuItem(item.id, { inStock: !item.inStock })
                      }
                      className={`w-full rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        item.inStock
                          ? 'border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-300'
                          : 'border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 text-rose-800 dark:text-rose-300'
                      }`}
                    >
                      {item.inStock ? 'In Stock (Click to Mark Out)' : 'Out of Stock (Click to Restock)'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* ===================== TAB 3: VERIFY QR / TOKEN & COUNTER UPI ===================== */}
        {activeTab === 'verify' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Simulated QR Scanner & Token Verifier */}
            <div className="lg:col-span-7 rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold flex items-center gap-2">
                  <Camera className="h-5 w-5 text-[#F97316]" />
                  <span>Verify / Scan Pickup QR &amp; COD Token</span>
                </h2>
                <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
                  Scan student pickup QR (Online PAID) or verify COD counter token to confirm pickup and issue a digital invoice.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleVerifyPickup(verifyInput);
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <label htmlFor="verify-token-input" className="sr-only">
                  Order Token or QR Payload
                </label>
                <input
                  id="verify-token-input"
                  type="text"
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value)}
                  placeholder={`Enter token (e.g. ${myCanteen.shortCode}-103) or paste QR payload`}
                  className="flex-1 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-4 py-2.5 text-sm font-mono-num focus:border-[#F97316] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#F97316] hover:bg-[#EA580C] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  Verify &amp; Confirm Pickup
                </button>
              </form>

              {verifyFeedback ? (
                <div
                  role="status"
                  className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
                    verifyFeedback.tone === 'success'
                      ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200'
                      : 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/35 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  {verifyFeedback.text}
                </div>
              ) : null}

              {/* Quick Simulated Camera Scan Triggers for Active Orders */}
              <div className="space-y-2.5 pt-2">
                <p className="text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
                  Simulated Scanner — Active {myCanteen.name} Orders Awaiting Pickup
                </p>
                {activeQueueOrders.length === 0 ? (
                  <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                    All active orders for {myCanteen.name} have been collected.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeQueueOrders.map((order) => (
                      <div
                        key={order.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-4 py-3"
                      >
                        <div>
                          <p className="font-mono-num text-sm font-bold">
                            {order.token} · {formatCurrency(order.totalAmount)}{' '}
                            <span className="text-xs font-semibold text-[#F97316] dark:text-[#FB923C]">
                              ({order.paymentStatus})
                            </span>
                          </p>
                          <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                            {order.stage} · {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleVerifyPickup(order.qrPayload ?? order.token)
                          }
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] px-3 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          <span>
                            {order.paymentMethod === 'ONLINE'
                              ? 'Simulate QR Scan'
                              : `Collect ${formatCurrency(order.totalAmount)} & Verify`}
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Canteen Counter UPI ID & Live QR Preview */}
            <div className="lg:col-span-5 rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold">Counter UPI QR Display</h2>
                <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
                  Update your canteen UPI handle and preview the counter payment QR code.
                </p>
              </div>

              <div className="flex flex-col items-center rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] p-5">
                <QrCodeSvg
                  payload={`upi://pay?pa=${myCanteen.upiId}&pn=${encodeURIComponent(myCanteen.name)}`}
                  size={164}
                  label={myCanteen.upiId}
                />
                <p className="mt-2 text-xs font-semibold">{myCanteen.name} Official Counter QR</p>
              </div>

              <div className="flex gap-2">
                <label htmlFor="canteen-upi-input" className="sr-only">
                  Canteen UPI ID
                </label>
                <input
                  id="canteen-upi-input"
                  type="text"
                  value={upiDraft}
                  onChange={(e) => setUpiDraft(e.target.value)}
                  placeholder="canteen.quickbite@upi"
                  className="flex-1 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3.5 py-2 text-sm font-mono-num"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!upiDraft.trim() || !upiDraft.includes('@')) {
                      setNotice({ tone: 'warn', text: 'Enter a valid UPI ID containing @.' });
                      return;
                    }
                    onUpdateCanteenConfig(myCanteen.id, { upiId: upiDraft.trim() });
                    setNotice({ tone: 'success', text: `Updated UPI ID to ${upiDraft.trim()}.` });
                  }}
                  className="rounded-xl bg-[#F97316] hover:bg-[#EA580C] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  Save UPI
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* ===================== TAB 4: FINANCE & ANALYTICS ===================== */}
        {activeTab === 'finance' ? (
          <div className="space-y-6">
            {/* Manual Cash Expense Form + Sales Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleAddExpenseSubmit}
                className="lg:col-span-5 rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-4"
              >
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-[#F97316]" />
                  <span>Log Manual Cash Expense</span>
                </h2>

                <div>
                  <label htmlFor="exp-desc-input" className="block text-xs font-medium mb-1">
                    Description
                  </label>
                  <input
                    id="exp-desc-input"
                    type="text"
                    value={expDesc}
                    onChange={(e) => setExpDesc(e.target.value)}
                    placeholder="e.g. Fresh paneer, oil, disposable plates"
                    className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="exp-cat-select" className="block text-xs font-medium mb-1">
                      Category
                    </label>
                    <select
                      id="exp-cat-select"
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                      className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-2.5 py-2 text-xs"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="exp-amount-input" className="block text-xs font-medium mb-1">
                      Amount (₹)
                    </label>
                    <input
                      id="exp-amount-input"
                      type="number"
                      min={1}
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      placeholder="150"
                      className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-3 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label htmlFor="exp-date-input" className="block text-xs font-medium mb-1">
                      Date
                    </label>
                    <input
                      id="exp-date-input"
                      type="date"
                      value={expDate}
                      onChange={(e) => setExpDate(e.target.value)}
                      className="w-full rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] px-2.5 py-2 text-xs font-mono-num"
                    />
                  </div>
                </div>

                {expError ? (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {expError}
                  </p>
                ) : null}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#F97316] hover:bg-[#EA580C] py-2.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Record Cash Expense
                </button>
              </form>

              {/* Daily / Weekly / Monthly Sales & Popular Items */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold">Sales Summary</h2>
                  <div className="space-y-3">
                    {[
                      { label: 'Daily Sales (24h)', value: periodSales.daily },
                      { label: 'Weekly Sales (7d)', value: periodSales.weekly },
                      { label: 'Monthly Sales (30d)', value: periodSales.monthly },
                    ].map((row) => {
                      const pct = Math.min(
                        100,
                        Math.round((row.value / Math.max(1, periodSales.monthly)) * 100)
                      );
                      return (
                        <div key={row.label} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-[#57534E] dark:text-[#A8A29E]">{row.label}</span>
                            <span className="font-mono-num font-bold">{formatCurrency(row.value)}</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#FDF4E7] dark:bg-[#29221E]">
                            <div
                              className="h-full rounded-full bg-[#F97316]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-3">
                  <h2 className="font-display text-lg font-bold">Popular Items</h2>
                  {popularItems.length === 0 ? (
                    <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">No sales yet.</p>
                  ) : (
                    <ul className="divide-y divide-[#F3E8DC] dark:divide-[#332B26] text-xs">
                      {popularItems.map((item) => (
                        <li key={item.name} className="flex items-center justify-between py-2">
                          <span className="font-medium truncate">{item.name}</span>
                          <span className="font-mono-num text-[#57534E] dark:text-[#A8A29E] shrink-0">
                            {item.qty} sold · <strong className="text-[#1C1917] dark:text-[#FFFBF5]">{formatCurrency(item.revenue)}</strong>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {/* Filterable Transaction Log */}
            <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-[#F3E8DC] dark:border-[#332B26]">
                <h2 className="font-display text-lg font-bold">Filterable Transaction Log</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] p-1">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'online', label: 'Online' },
                        { id: 'cod', label: 'COD' },
                        { id: 'expense', label: 'Expenses' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setTxFilter(f.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                          txFilter === f.id
                            ? 'bg-[#F97316] text-white'
                            : 'text-[#57534E] dark:text-[#A8A29E]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#57534E]" />
                    <input
                      type="search"
                      aria-label="Filter transactions"
                      value={txSearch}
                      onChange={(e) => setTxSearch(e.target.value)}
                      placeholder="Search token or item..."
                      className="rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] pl-8 pr-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] text-xs text-[#57534E] dark:text-[#A8A29E]">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Ref</th>
                      <th className="px-6 py-3 font-semibold">Details</th>
                      <th className="px-6 py-3 font-semibold">Status</th>
                      <th className="px-6 py-3 font-semibold text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3E8DC] dark:divide-[#332B26]">
                    {combinedTransactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-6 py-3 font-mono-num font-semibold">{tx.ref}</td>
                        <td className="px-6 py-3 max-w-md truncate">{tx.description}</td>
                        <td className="px-6 py-3 text-xs text-[#57534E] dark:text-[#A8A29E]">{tx.status}</td>
                        <td
                          className={`px-6 py-3 text-right font-mono-num font-semibold ${
                            tx.amount < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {tx.amount < 0 ? `-${formatCurrency(Math.abs(tx.amount))}` : `+${formatCurrency(tx.amount)}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Customer Feedback for this Canteen */}
            <div className="rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-3">
              <h2 className="font-display text-lg font-bold">Customer Feedback for {myCanteen.name}</h2>
              {myFeedback.length === 0 ? (
                <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                  No reviews submitted for {myCanteen.name} yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {myFeedback.map((fb) => (
                    <div
                      key={fb.id}
                      className="rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-[#FFFBF5] dark:bg-[#14110F] p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold capitalize">{fb.type}</span>
                        <span className="inline-flex items-center gap-1 font-mono-num font-bold">
                          <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                          {fb.rating}/5
                        </span>
                      </div>
                      <p className="text-sm">{fb.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </main>

      {/* Digital Invoice Modal */}
      {invoiceOrder ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Digital Invoice for ${invoiceOrder.token}`}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#F3E8DC] dark:border-[#332B26] bg-white dark:bg-[#1F1A17] p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-[#F97316] dark:text-[#FB923C]">
                  QuickBite Digital Invoice
                </p>
                <h3 className="font-display text-xl font-bold mt-0.5">{myCanteen.name}</h3>
                <p className="font-mono-num text-xs text-[#57534E] dark:text-[#A8A29E]">
                  Token {invoiceOrder.token} · {formatTimeShort(invoiceOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                aria-label="Close invoice"
                className="rounded-lg p-1.5 text-[#57534E] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="divide-y divide-[#F3E8DC] dark:divide-[#332B26] border-y border-[#F3E8DC] dark:border-[#332B26] py-2 text-sm">
              {invoiceOrder.items.map((item) => (
                <div key={item.menuItemId} className="flex justify-between py-1.5">
                  <span>
                    {item.quantity}× {item.name}
                  </span>
                  <span className="font-mono-num">{formatCurrency(item.price * item.quantity)}</span>
                </div>
              ))}
              {invoiceOrder.freeGiftClaimed ? (
                <div className="flex justify-between py-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                  <span>{invoiceOrder.freeGiftClaimed} (Loyalty)</span>
                  <span className="font-mono-num">₹0</span>
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-between font-semibold">
              <span>Total ({invoiceOrder.paymentStatus})</span>
              <span className="font-mono-num text-lg">{formatCurrency(invoiceOrder.totalAmount)}</span>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                UPI: {myCanteen.upiId} · Status: {invoiceOrder.stage}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setInvoiceOrder(null)}
              className="w-full rounded-xl bg-[#F97316] hover:bg-[#EA580C] py-2.5 text-xs font-semibold text-white cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
