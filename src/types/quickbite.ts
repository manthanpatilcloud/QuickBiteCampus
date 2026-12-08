export type UserRole = 'student' | 'canteen_staff' | 'admin';

export type FoodCategory = 'Snacks' | 'Meals' | 'Beverages' | 'Desserts' | 'Fast Food';

export type DietaryType = 'veg' | 'non-veg';

export type OrderStage =
  | 'Order Placed'
  | 'Accepted'
  | 'Preparing'
  | 'Ready for Pickup'
  | 'Collected'
  | 'Cancelled'
  | 'Rejected';

export type PaymentMethod = 'ONLINE' | 'COD';
export type PaymentStatus = 'PAID' | 'COD';

export type CanteenStatus = 'active' | 'pending' | 'suspended';

export interface UserAccount {
  id: string;
  username: string;
  name: string;
  email: string;
  role: UserRole;
  assignedCanteenId?: string;
  active: boolean;
  permissions: string[];
  defaultLocationId?: string;
  loyaltyPoints: number;
  monthlyBudget?: number;
}

export interface Canteen {
  id: string;
  name: string;
  shortCode: string;
  tagline: string;
  imageUrl: string;
  rating: number;
  reviewCount: number;
  status: CanteenStatus;
  openHours: string;
  expressSlot: string;
  basePrepMinutes: number;
  parallelCounters: number;
  delayBufferMinutes: number;
  upiId: string;
  isMessRedeemable: boolean;
}

export interface CampusLocation {
  id: string;
  name: string;
  type: 'Hostel' | 'Academic' | 'Library' | 'Building';
  distances: Record<string, number>;
}

export interface MenuItem {
  id: string;
  canteenId: string;
  name: string;
  sharedKey?: string;
  category: FoodCategory;
  dietary: DietaryType;
  isSweet?: boolean;
  price: number;
  prepMinutes: number;
  inStock: boolean;
  description: string;
  imageUrl: string;
  isSpecial?: boolean;
  isStudentDeal?: boolean;
  dealLabel?: string;
}

export interface CartItem {
  menuItemId: string;
  canteenId: string;
  name: string;
  price: number;
  quantity: number;
  dietary: DietaryType;
  prepMinutes: number;
  assignedTo?: string;
}

export interface OrderStatusEntry {
  stage: OrderStage;
  timestamp: string;
  note?: string;
}

export interface Order {
  id: string;
  token: string;
  studentId: string;
  studentName: string;
  canteenId: string;
  canteenName: string;
  items: CartItem[];
  subtotal: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  codCollected: boolean;
  qrPayload?: string;
  stage: OrderStage;
  createdAt: string;
  estimatedReadyAt: string;
  statusLog: OrderStatusEntry[];
  pointsEarned: number;
  freeGiftClaimed?: string;
  isGroupOrder?: boolean;
  groupMembers?: string[];
  ratingSubmitted?: boolean;
}

export interface CanteenSafeOrder {
  id: string;
  token: string;
  canteenId: string;
  canteenName: string;
  items: CartItem[];
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  codCollected: boolean;
  qrPayload?: string;
  stage: OrderStage;
  createdAt: string;
  estimatedReadyAt: string;
  statusLog: OrderStatusEntry[];
  freeGiftClaimed?: string;
  isGroupOrder?: boolean;
}

export type ExpenseCategory = 'Ingredients' | 'Supplies' | 'Utilities' | 'Staff' | 'Maintenance';

export interface CanteenExpense {
  id: string;
  canteenId: string;
  description: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  createdAt: string;
}

export interface FeedbackEntry {
  id: string;
  orderId?: string;
  dishName?: string;
  studentId: string;
  studentName: string;
  canteenId: string;
  canteenName: string;
  rating: number;
  comment: string;
  type: 'review' | 'complaint';
  status: 'Open' | 'Reviewed' | 'Resolved';
  createdAt: string;
}

export interface AppState {
  users: UserAccount[];
  canteens: Canteen[];
  locations: CampusLocation[];
  menuItems: MenuItem[];
  orders: Order[];
  canteenExpenses: CanteenExpense[];
  feedback: FeedbackEntry[];
}
