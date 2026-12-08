import type {
  CampusLocation,
  Canteen,
  CanteenExpense,
  CanteenSafeOrder,
  CartItem,
  MenuItem,
  Order,
  OrderStage,
  UserAccount,
} from '../types/quickbite';

export const ORDER_PROGRESS_STAGES: OrderStage[] = [
  'Order Placed',
  'Accepted',
  'Preparing',
  'Ready for Pickup',
  'Collected',
];

export const FREE_GIFT_THRESHOLD = 50;

export const FREE_GIFT_OPTIONS = [
  'Free Cold Coffee',
  'Free Masala Chai',
  'Free Crispy Samosa (2 pcs)',
  'Free Warm Gulab Jamun',
];

export function getWalkTimeLabel(meters: number): string {
  if (meters < 100) return '1–2 min';
  if (meters <= 200) return '2–3 min';
  if (meters <= 300) return '3–4 min';
  if (meters <= 400) return '4–5 min';
  if (meters <= 500) return '5–7 min';
  if (meters <= 650) return '7–9 min';
  return '9–12 min';
}

export interface CanteenWithDistance {
  canteen: Canteen;
  distanceMeters: number;
  walkTimeLabel: string;
}

export function sortCanteensByLocation(
  canteens: Canteen[],
  location: CampusLocation | undefined
): CanteenWithDistance[] {
  const mapped = canteens.map((canteen) => {
    const distanceMeters = location?.distances[canteen.id] ?? 400;
    return {
      canteen,
      distanceMeters,
      walkTimeLabel: getWalkTimeLabel(distanceMeters),
    };
  });
  return mapped.sort((a, b) => a.distanceMeters - b.distanceMeters);
}

export function calculateOrderPoints(totalAmount: number): number {
  if (!Number.isFinite(totalAmount) || totalAmount < 100) return 0;
  if (totalAmount >= 500) return 50;
  return Math.floor(totalAmount / 100) * 5;
}

export function canClaimFreeGift(points: number): boolean {
  return points >= FREE_GIFT_THRESHOLD;
}

export interface RushHourInfo {
  level: 'Low' | 'Moderate' | 'Peak Rush';
  activeOrders: number;
  summary: string;
}

export function getRushHourStatus(orders: Order[], canteens: Canteen[]): RushHourInfo {
  const activeOrders = orders.filter(
    (o) => o.stage === 'Order Placed' || o.stage === 'Accepted' || o.stage === 'Preparing'
  ).length;
  const totalCounters = Math.max(
    1,
    canteens.filter((c) => c.status === 'active').reduce((sum, c) => sum + c.parallelCounters, 0)
  );
  const ratio = activeOrders / totalCounters;

  if (ratio >= 0.75 || activeOrders >= 8) {
    return {
      level: 'Peak Rush',
      activeOrders,
      summary: 'High campus queue — pre-order now or use Express Lane items.',
    };
  }
  if (ratio >= 0.35 || activeOrders >= 4) {
    return {
      level: 'Moderate',
      activeOrders,
      summary: 'Steady lunchtime pace — counters moving smoothly.',
    };
  }
  return {
    level: 'Low',
    activeOrders,
    summary: 'Short wait times across campus counters right now.',
  };
}

export function calculateEstimatedPrepMinutes(
  canteen: Canteen,
  items: { prepMinutes: number; quantity: number }[],
  activeQueueCount: number
): number {
  const maxItemPrep = items.length > 0 ? Math.max(...items.map((i) => i.prepMinutes)) : canteen.basePrepMinutes;
  const counters = Math.max(1, Math.min(4, canteen.parallelCounters));
  const queuePenalty = Math.ceil(activeQueueCount / counters) * 2;
  return Math.max(3, maxItemPrep + queuePenalty + canteen.delayBufferMinutes);
}

export function canCancelOrder(order: Pick<Order, 'stage'>): boolean {
  return order.stage === 'Order Placed';
}

export function getNextOrderStage(current: OrderStage): OrderStage | null {
  const idx = ORDER_PROGRESS_STAGES.indexOf(current);
  if (idx === -1 || idx >= ORDER_PROGRESS_STAGES.length - 1) return null;
  return ORDER_PROGRESS_STAGES[idx + 1];
}

export interface OrderValidationResult {
  valid: boolean;
  error?: string;
}

export function validateOrderSubmission(
  cart: CartItem[],
  canteen: Canteen | undefined,
  menuItems: MenuItem[]
): OrderValidationResult {
  if (!cart.length) {
    return { valid: false, error: 'Your cart is empty. Add at least one item before ordering.' };
  }
  if (!canteen) {
    return { valid: false, error: 'Selected canteen could not be found.' };
  }
  if (canteen.status !== 'active') {
    return { valid: false, error: `${canteen.name} is currently unavailable for orders.` };
  }
  const uniqueCanteens = new Set(cart.map((c) => c.canteenId));
  if (uniqueCanteens.size > 1) {
    return { valid: false, error: 'Please place separate orders for different canteens.' };
  }
  for (const item of cart) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      return { valid: false, error: `Invalid quantity for ${item.name}.` };
    }
    const catalogItem = menuItems.find((m) => m.id === item.menuItemId);
    if (!catalogItem) {
      return { valid: false, error: `${item.name} is no longer on the menu.` };
    }
    if (!catalogItem.inStock) {
      return { valid: false, error: `${catalogItem.name} is currently out of stock.` };
    }
  }
  return { valid: true };
}

export function canAccessCanteen(user: UserAccount | null, canteenId: string): boolean {
  if (!user || !user.active) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'canteen_staff') {
    return user.assignedCanteenId === canteenId;
  }
  return false;
}

export function toCanteenSafeOrder(order: Order): CanteenSafeOrder {
  return {
    id: order.id,
    token: order.token,
    canteenId: order.canteenId,
    canteenName: order.canteenName,
    items: order.items,
    totalAmount: order.totalAmount,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    codCollected: order.codCollected,
    qrPayload: order.qrPayload,
    stage: order.stage,
    createdAt: order.createdAt,
    estimatedReadyAt: order.estimatedReadyAt,
    statusLog: order.statusLog,
    freeGiftClaimed: order.freeGiftClaimed,
    isGroupOrder: order.isGroupOrder,
  };
}

export function getVisibleOrdersForStudent(user: UserAccount | null, orders: Order[]): Order[] {
  if (!user || user.role !== 'student') return [];
  return orders.filter((o) => o.studentId === user.id);
}

export function getVisibleOrdersForCanteenStaff(
  user: UserAccount | null,
  orders: Order[]
): CanteenSafeOrder[] {
  if (!user || user.role !== 'canteen_staff' || !user.assignedCanteenId) return [];
  return orders
    .filter((o) => o.canteenId === user.assignedCanteenId)
    .map(toCanteenSafeOrder);
}

export function getVisibleMenuForCanteenStaff(
  user: UserAccount | null,
  menuItems: MenuItem[]
): MenuItem[] {
  if (!user || user.role !== 'canteen_staff' || !user.assignedCanteenId) return [];
  return menuItems.filter((item) => item.canteenId === user.assignedCanteenId);
}

export interface CanteenFinanceSummary {
  totalOrders: number;
  activeKitchenLoad: number;
  onlineRevenue: number;
  cashCollectedCod: number;
  pendingCod: number;
  manualCashExpenses: number;
  netCanteenBalance: number;
}

export function computeCanteenFinance(
  canteenId: string,
  orders: Array<Order | CanteenSafeOrder>,
  expenses: CanteenExpense[]
): CanteenFinanceSummary {
  const canteenOrders = orders.filter(
    (o) => o.canteenId === canteenId && o.stage !== 'Cancelled' && o.stage !== 'Rejected'
  );
  const canteenExpenses = expenses.filter((e) => e.canteenId === canteenId);

  const activeKitchenLoad = canteenOrders.filter(
    (o) => o.stage === 'Order Placed' || o.stage === 'Accepted' || o.stage === 'Preparing'
  ).length;

  const onlineRevenue = canteenOrders
    .filter((o) => o.paymentMethod === 'ONLINE' && o.paymentStatus === 'PAID')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const cashCollectedCod = canteenOrders
    .filter((o) => o.paymentMethod === 'COD' && o.codCollected)
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const pendingCod = canteenOrders
    .filter((o) => o.paymentMethod === 'COD' && !o.codCollected)
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const manualCashExpenses = canteenExpenses.reduce((sum, e) => sum + e.amount, 0);

  const netCanteenBalance = onlineRevenue + cashCollectedCod - manualCashExpenses;

  return {
    totalOrders: canteenOrders.length,
    activeKitchenLoad,
    onlineRevenue,
    cashCollectedCod,
    pendingCod,
    manualCashExpenses,
    netCanteenBalance,
  };
}

export interface PriceComparisonRow {
  sharedKey: string;
  itemName: string;
  category: string;
  lowestPrice: number;
  highestPrice: number;
  entries: {
    canteenId: string;
    canteenName: string;
    menuItemId: string;
    price: number;
    inStock: boolean;
    prepMinutes: number;
    isLowest: boolean;
  }[];
}

export function buildPriceComparisonMatrix(
  canteens: Canteen[],
  menuItems: MenuItem[]
): PriceComparisonRow[] {
  const grouped = new Map<string, MenuItem[]>();
  for (const item of menuItems) {
    if (!item.sharedKey) continue;
    const list = grouped.get(item.sharedKey) ?? [];
    list.push(item);
    grouped.set(item.sharedKey, list);
  }

  const rows: PriceComparisonRow[] = [];
  for (const [sharedKey, items] of grouped.entries()) {
    const activeItems = items.filter((item) =>
      canteens.some((c) => c.id === item.canteenId && c.status === 'active')
    );
    if (activeItems.length < 2) continue;
    const lowestPrice = Math.min(...activeItems.map((i) => i.price));
    const highestPrice = Math.max(...activeItems.map((i) => i.price));

    const entries = activeItems
      .map((item) => {
        const canteen = canteens.find((c) => c.id === item.canteenId)!;
        return {
          canteenId: canteen.id,
          canteenName: canteen.name,
          menuItemId: item.id,
          price: item.price,
          inStock: item.inStock,
          prepMinutes: item.prepMinutes,
          isLowest: item.price === lowestPrice,
        };
      })
      .sort((a, b) => a.price - b.price);

    rows.push({
      sharedKey,
      itemName: activeItems[0].name,
      category: activeItems[0].category,
      lowestPrice,
      highestPrice,
      entries,
    });
  }

  return rows;
}

export interface StudentExpenseStats {
  thisWeekSpend: number;
  thisMonthSpend: number;
  totalOrdersCount: number;
  byCanteen: { canteenId: string; canteenName: string; amount: number; percentage: number }[];
}

export function computeStudentExpenseStats(
  orders: Order[],
  nowMs: number = Date.now()
): StudentExpenseStats {
  const valid = orders.filter((o) => o.stage !== 'Cancelled' && o.stage !== 'Rejected');
  const sevenDaysAgo = nowMs - 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgo = nowMs - 30 * 24 * 60 * 60 * 1000;

  let thisWeekSpend = 0;
  let thisMonthSpend = 0;
  const canteenMap = new Map<string, { canteenName: string; amount: number }>();

  for (const order of valid) {
    const ts = new Date(order.createdAt).getTime();
    if (ts >= sevenDaysAgo) thisWeekSpend += order.totalAmount;
    if (ts >= thirtyDaysAgo) {
      thisMonthSpend += order.totalAmount;
      const existing = canteenMap.get(order.canteenId) ?? {
        canteenName: order.canteenName,
        amount: 0,
      };
      existing.amount += order.totalAmount;
      canteenMap.set(order.canteenId, existing);
    }
  }

  const byCanteen = Array.from(canteenMap.entries())
    .map(([canteenId, info]) => ({
      canteenId,
      canteenName: info.canteenName,
      amount: info.amount,
      percentage: thisMonthSpend > 0 ? Math.round((info.amount / thisMonthSpend) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    thisWeekSpend,
    thisMonthSpend,
    totalOrdersCount: valid.length,
    byCanteen,
  };
}

export function generateQrMatrix(payload: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isCenter;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0;
        continue;
      }
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 0) % 3 !== 0;
    }
  }

  return grid;
}

export function formatCurrency(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}
