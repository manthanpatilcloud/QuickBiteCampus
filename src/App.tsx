import { useEffect, useMemo, useState } from 'react';
import { createSeedState } from './data/seedData';
import type {
  AppState,
  CampusLocation,
  Canteen,
  CanteenExpense,
  CanteenStatus,
  CartItem,
  FeedbackEntry,
  MenuItem,
  Order,
  OrderStage,
  PaymentMethod,
  UserAccount,
  UserRole,
} from './types/quickbite';
import {
  FREE_GIFT_THRESHOLD,
  calculateEstimatedPrepMinutes,
  calculateOrderPoints,
  canCancelOrder,
  canClaimFreeGift,
  validateOrderSubmission,
} from './utils/quickbiteLogic';
import { LoginView } from './components/LoginView';
import { StudentDashboard } from './components/student/StudentDashboard';
import { CanteenStaffDashboard } from './components/staff/CanteenStaffDashboard';
import { AdminDashboard } from './components/admin/AdminDashboard';

const STORAGE_KEY = 'quickbite_campus_state_v5';
const THEME_KEY = 'quickbite_theme_v1';

function loadInitialState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.canteens) && Array.isArray(parsed.menuItems)) {
        return parsed;
      }
    }
  } catch {
    // Fallback cleanly to fresh deterministic demo state
  }
  return createSeedState();
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const demoParam = params.get('demo') ?? (params.get('autostart') === '1' ? 'student1' : null);
      if (demoParam) {
        const seed = loadInitialState();
        const found = seed.users.find(
          (u) => u.username.toLowerCase() === demoParam.toLowerCase() && u.active
        );
        return found?.id ?? null;
      }
    } catch {
      // Ignore query errors
    }
    return null;
  });

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  // Persist app state in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === currentUserId) ?? null,
    [state.users, currentUserId]
  );

  // ================= STUDENT HANDLERS =================
  const handlePlaceOrder = (payload: {
    canteenId: string;
    items: CartItem[];
    paymentMethod: PaymentMethod;
    claimFreeGift?: string;
    isGroupOrder: boolean;
    groupMembers: string[];
  }): { order?: Order; error?: string } => {
    if (!currentUser || currentUser.role !== 'student') {
      return { error: 'Only signed-in students can place orders.' };
    }
    const canteen = state.canteens.find((c) => c.id === payload.canteenId);
    const check = validateOrderSubmission(payload.items, canteen, state.menuItems);
    if (!check.valid || !canteen) {
      return { error: check.error ?? 'Order validation failed.' };
    }
    if (payload.claimFreeGift && !canClaimFreeGift(currentUser.loyaltyPoints)) {
      return { error: 'At least 50 reward points are required to claim a free gift.' };
    }

    const subtotal = payload.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const pointsEarned = calculateOrderPoints(subtotal);
    const activeQueueCount = state.orders.filter(
      (o) =>
        o.canteenId === canteen.id &&
        (o.stage === 'Order Placed' || o.stage === 'Accepted' || o.stage === 'Preparing')
    ).length;
    const estPrepMins = calculateEstimatedPrepMinutes(canteen, payload.items, activeQueueCount);

    const now = Date.now();
    const tokenNum = 104 + state.orders.length;
    const token = `${canteen.shortCode}-${tokenNum}`;
    const paymentStatus = payload.paymentMethod === 'ONLINE' ? 'PAID' : 'COD';
    const qrPayload =
      payload.paymentMethod === 'ONLINE'
        ? `QUICKBITE|${token}|${canteen.id}|${subtotal}|PAID`
        : undefined;

    const newOrder: Order = {
      id: `ord_${now}`,
      token,
      studentId: currentUser.id,
      studentName: currentUser.name,
      canteenId: canteen.id,
      canteenName: canteen.name,
      items: payload.items,
      subtotal,
      totalAmount: subtotal,
      paymentMethod: payload.paymentMethod,
      paymentStatus,
      codCollected: false,
      qrPayload,
      stage: 'Order Placed',
      createdAt: new Date(now).toISOString(),
      estimatedReadyAt: new Date(now + estPrepMins * 60_000).toISOString(),
      statusLog: [
        {
          stage: 'Order Placed',
          timestamp: new Date(now).toISOString(),
          note:
            payload.paymentMethod === 'ONLINE'
              ? 'Paid online via QuickBite UPI'
              : 'Pay at Counter (COD)',
        },
      ],
      pointsEarned,
      freeGiftClaimed: payload.claimFreeGift,
      isGroupOrder: payload.isGroupOrder,
      groupMembers: payload.groupMembers,
    };

    const pointsDelta = pointsEarned - (payload.claimFreeGift ? FREE_GIFT_THRESHOLD : 0);

    setState((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders],
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? { ...u, loyaltyPoints: Math.max(0, u.loyaltyPoints + pointsDelta) }
          : u
      ),
    }));

    return { order: newOrder };
  };

  const handleCancelOrder = (orderId: string): { ok: boolean; error?: string } => {
    if (!currentUser || currentUser.role !== 'student') {
      return { ok: false, error: 'Unauthorized action.' };
    }
    const target = state.orders.find((o) => o.id === orderId && o.studentId === currentUser.id);
    if (!target) {
      return { ok: false, error: 'Order not found.' };
    }
    if (!canCancelOrder(target)) {
      return { ok: false, error: 'Orders can only be cancelled while status is Order Placed.' };
    }

    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              stage: 'Cancelled',
              statusLog: [...o.statusLog, { stage: 'Cancelled', timestamp: nowIso, note: 'Cancelled by student' }],
            }
          : o
      ),
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              loyaltyPoints: Math.max(
                0,
                u.loyaltyPoints - target.pointsEarned + (target.freeGiftClaimed ? FREE_GIFT_THRESHOLD : 0)
              ),
            }
          : u
      ),
    }));
    return { ok: true };
  };

  const handleUpdateBudget = (monthlyBudget: number) => {
    if (!currentUser || currentUser.role !== 'student') return;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, monthlyBudget } : u)),
    }));
  };

  const handleSubmitFeedback = (payload: {
    orderId?: string;
    dishName?: string;
    canteenId: string;
    rating: number;
    comment: string;
    type: 'review' | 'complaint';
  }) => {
    if (!currentUser || currentUser.role !== 'student') return;
    const canteen = state.canteens.find((c) => c.id === payload.canteenId);
    if (!canteen) return;

    const entry: FeedbackEntry = {
      id: `fb_${Date.now()}`,
      orderId: payload.orderId,
      dishName: payload.dishName,
      studentId: currentUser.id,
      studentName: currentUser.name,
      canteenId: canteen.id,
      canteenName: canteen.name,
      rating: payload.rating,
      comment: payload.comment,
      type: payload.type,
      status: 'Open',
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      feedback: [entry, ...prev.feedback],
      orders: payload.orderId
        ? prev.orders.map((o) =>
            o.id === payload.orderId ? { ...o, ratingSubmitted: true } : o
          )
        : prev.orders,
      canteens: prev.canteens.map((c) => {
        if (c.id !== canteen.id) return c;
        const newCount = c.reviewCount + 1;
        const newRating = Number(((c.rating * c.reviewCount + payload.rating) / newCount).toFixed(1));
        return { ...c, reviewCount: newCount, rating: newRating };
      }),
    }));
  };

  // ================= CANTEEN STAFF HANDLERS (STRICTLY SCOPED) =================
  const handleAdvanceOrderStage = (
    orderId: string,
    nextStage: OrderStage,
    collectCod: boolean = false
  ) => {
    if (!currentUser || currentUser.role !== 'canteen_staff' || !currentUser.assignedCanteenId) return;
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => {
        if (o.id !== orderId || o.canteenId !== currentUser.assignedCanteenId) return o;
        return {
          ...o,
          stage: nextStage,
          codCollected: collectCod ? true : o.codCollected,
          statusLog: [
            ...o.statusLog,
            {
              stage: nextStage,
              timestamp: nowIso,
              note: collectCod ? `Collected ₹${o.totalAmount} COD cash` : undefined,
            },
          ],
        };
      }),
    }));
  };

  const handleUpdateCanteenConfig = (
    canteenId: string,
    patch: Partial<
      Pick<Canteen, 'parallelCounters' | 'delayBufferMinutes' | 'openHours' | 'expressSlot' | 'upiId'>
    >
  ) => {
    if (!currentUser) return;
    if (currentUser.role === 'canteen_staff' && currentUser.assignedCanteenId !== canteenId) return;

    setState((prev) => {
      const target = prev.canteens.find((c) => c.id === canteenId);
      const bufferDelta =
        typeof patch.delayBufferMinutes === 'number' && target
          ? patch.delayBufferMinutes - target.delayBufferMinutes
          : 0;

      return {
        ...prev,
        canteens: prev.canteens.map((c) => (c.id === canteenId ? { ...c, ...patch } : c)),
        orders:
          bufferDelta !== 0
            ? prev.orders.map((o) => {
                if (
                  o.canteenId === canteenId &&
                  (o.stage === 'Order Placed' || o.stage === 'Accepted' || o.stage === 'Preparing')
                ) {
                  const updatedMs = new Date(o.estimatedReadyAt).getTime() + bufferDelta * 60_000;
                  return { ...o, estimatedReadyAt: new Date(updatedMs).toISOString() };
                }
                return o;
              })
            : prev.orders,
      };
    });
  };

  const handleAddMenuItem = (item: Omit<MenuItem, 'id'>) => {
    if (!currentUser || currentUser.role !== 'canteen_staff' || currentUser.assignedCanteenId !== item.canteenId) {
      return;
    }
    const created: MenuItem = { ...item, id: `item_${Date.now()}` };
    setState((prev) => ({ ...prev, menuItems: [created, ...prev.menuItems] }));
  };

  const handleUpdateMenuItem = (itemId: string, patch: Partial<MenuItem>) => {
    if (!currentUser || currentUser.role !== 'canteen_staff' || !currentUser.assignedCanteenId) return;
    setState((prev) => ({
      ...prev,
      menuItems: prev.menuItems.map((m) =>
        m.id === itemId && m.canteenId === currentUser.assignedCanteenId ? { ...m, ...patch } : m
      ),
    }));
  };

  const handleAddCashExpense = (expense: Omit<CanteenExpense, 'id' | 'createdAt'>) => {
    if (!currentUser || currentUser.role !== 'canteen_staff' || currentUser.assignedCanteenId !== expense.canteenId) {
      return;
    }
    const created: CanteenExpense = {
      ...expense,
      id: `exp_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, canteenExpenses: [created, ...prev.canteenExpenses] }));
  };

  // ================= ADMIN HANDLERS =================
  const handleRegisterCanteen = (canteen: Omit<Canteen, 'id'>) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const newId = `canteen_${Date.now()}`;
    const created: Canteen = { ...canteen, id: newId };
    setState((prev) => ({
      ...prev,
      canteens: [...prev.canteens, created],
      locations: prev.locations.map((loc, idx) => ({
        ...loc,
        distances: { ...loc.distances, [newId]: 260 + idx * 50 },
      })),
    }));
  };

  const handleSetCanteenStatus = (canteenId: string, status: CanteenStatus) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    setState((prev) => ({
      ...prev,
      canteens: prev.canteens.map((c) => (c.id === canteenId ? { ...c, status } : c)),
    }));
  };

  const handleToggleUserActive = (userId: string) => {
    if (!currentUser || currentUser.role !== 'admin' || userId === currentUser.id) return;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, active: !u.active } : u)),
    }));
  };

  const handleUpdateUserRole = (userId: string, role: UserRole) => {
    if (!currentUser || currentUser.role !== 'admin' || userId === currentUser.id) return;
    const defaultPerms: Record<UserRole, string[]> = {
      student: ['order:create', 'order:view_own', 'expenses:view_own', 'rewards:redeem'],
      canteen_staff: ['canteen:orders', 'canteen:menu', 'canteen:verify_qr', 'canteen:finance'],
      admin: ['admin:canteens', 'admin:users', 'admin:locations', 'admin:analytics', 'admin:feedback'],
    };
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId
          ? {
              ...u,
              role,
              permissions: defaultPerms[role],
              assignedCanteenId:
                role === 'canteen_staff' ? u.assignedCanteenId ?? prev.canteens[0]?.id : undefined,
            }
          : u
      ),
    }));
  };

  const handleAddLocation = (location: Omit<CampusLocation, 'id'>) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const created: CampusLocation = { ...location, id: `loc_${Date.now()}` };
    setState((prev) => ({ ...prev, locations: [...prev.locations, created] }));
  };

  const handleUpdateLocationDistance = (locationId: string, canteenId: string, meters: number) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    setState((prev) => ({
      ...prev,
      locations: prev.locations.map((loc) =>
        loc.id === locationId
          ? { ...loc, distances: { ...loc.distances, [canteenId]: meters } }
          : loc
      ),
    }));
  };

  const handleUpdateFeedbackStatus = (feedbackId: string, status: FeedbackEntry['status']) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    setState((prev) => ({
      ...prev,
      feedback: prev.feedback.map((f) => (f.id === feedbackId ? { ...f, status } : f)),
    }));
  };

  // ================= ROLE-GATED ROUTING =================
  if (!currentUser) {
    return (
      <LoginView
        users={state.users}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        onLogin={(user: UserAccount) => setCurrentUserId(user.id)}
      />
    );
  }

  if (currentUser.role === 'student') {
    return (
      <StudentDashboard
        student={currentUser}
        state={state}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        onLogout={() => setCurrentUserId(null)}
        onPlaceOrder={handlePlaceOrder}
        onCancelOrder={handleCancelOrder}
        onUpdateBudget={handleUpdateBudget}
        onSubmitFeedback={handleSubmitFeedback}
      />
    );
  }

  if (currentUser.role === 'canteen_staff') {
    return (
      <CanteenStaffDashboard
        staffUser={currentUser}
        state={state}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        onLogout={() => setCurrentUserId(null)}
        onAdvanceOrderStage={handleAdvanceOrderStage}
        onUpdateCanteenConfig={handleUpdateCanteenConfig}
        onAddMenuItem={handleAddMenuItem}
        onUpdateMenuItem={handleUpdateMenuItem}
        onAddCashExpense={handleAddCashExpense}
      />
    );
  }

  return (
    <AdminDashboard
      adminUser={currentUser}
      state={state}
      darkMode={darkMode}
      onToggleDark={() => setDarkMode((d) => !d)}
      onLogout={() => setCurrentUserId(null)}
      onRegisterCanteen={handleRegisterCanteen}
      onSetCanteenStatus={handleSetCanteenStatus}
      onToggleUserActive={handleToggleUserActive}
      onUpdateUserRole={handleUpdateUserRole}
      onAddLocation={handleAddLocation}
      onUpdateLocationDistance={handleUpdateLocationDistance}
      onUpdateFeedbackStatus={handleUpdateFeedbackStatus}
    />
  );
}
