export type NavTab =
  | 'pos'
  | 'transactions'
  | 'inventory'
  | 'customers'
  | 'shifts'
  | 'reports'
  | 'settings'
  | 'order';

export type DiscountType = 'nominal' | 'percent';

export type PaymentMethod = 'tunai' | 'qris' | 'debit' | 'transfer' | 'ewallet';

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  categoryId: string;
  costPrice: number; // HPP / Harga Beli
  price: number; // Harga Jual
  stock: number;
  minStock: number;
  unit: string;
  emoji: string;
  image?: string;
  isActive: boolean;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  price: number;
  costPrice: number;
  quantity: number;
  discountValue: number;
  discountType: DiscountType;
  note: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  points: number;
  totalSpent: number;
  visitCount: number;
  note: string;
  createdAt: string;
}

export interface HeldOrder {
  id: string;
  label: string;
  items: CartItem[];
  customerId: string | null;
  orderDiscountValue: number;
  orderDiscountType: DiscountType;
  note: string;
  createdAt: string;
  cashierName: string;
}

export interface TransactionItem {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  price: number;
  costPrice: number;
  quantity: number;
  discountValue: number;
  discountType: DiscountType;
  discountAmount: number;
  lineTotal: number;
  note: string;
}

export type TransactionStatus = 'completed' | 'void';

export interface Transaction {
  id: string;
  receiptNo: string;
  createdAt: string;
  items: TransactionItem[];
  subtotal: number;
  itemDiscountTotal: number;
  orderDiscountValue: number;
  orderDiscountType: DiscountType;
  orderDiscountAmount: number;
  taxRate: number;
  taxAmount: number;
  serviceCharge: number;
  grandTotal: number;
  totalCost: number;
  profit: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  changeAmount: number;
  paymentReference: string;
  customerId: string | null;
  customerName: string;
  cashierId: string;
  cashierName: string;
  shiftId: string | null;
  status: TransactionStatus;
  voidReason?: string;
  voidAt?: string;
  note: string;
}

export type StockMutationType = 'restock' | 'sale' | 'void_return' | 'adjustment' | 'damage';

export interface StockMutation {
  id: string;
  productId: string;
  productName: string;
  type: StockMutationType;
  quantityChange: number; // positive or negative
  stockBefore: number;
  stockAfter: number;
  reason: string;
  actorName: string;
  createdAt: string;
}

export type CashMovementType = 'in' | 'out';

export interface CashMovement {
  id: string;
  shiftId: string;
  type: CashMovementType;
  amount: number;
  category: string;
  note: string;
  actorName: string;
  createdAt: string;
}

export type ShiftStatus = 'open' | 'closed';

export interface Shift {
  id: string;
  cashierId: string;
  cashierName: string;
  openedAt: string;
  closedAt?: string;
  openingCash: number;
  expectedCash?: number;
  actualCash?: number;
  difference?: number;
  status: ShiftStatus;
  note?: string;
}

export type CashierRole = 'admin' | 'kasir';

export interface CashierUser {
  id: string;
  name: string;
  role: CashierRole;
  pin: string;
  isActive: boolean;
}

export interface StoreSettings {
  storeName: string;
  storeTagline: string;
  address: string;
  phone: string;
  taxEnabled: boolean;
  taxRate: number; // e.g. 11
  serviceChargeDefault: number;
  receiptWidth: '58mm' | '80mm';
  receiptFooter: string;
  autoPrintReceipt: boolean;
  pointsPerRupiah: number; // e.g. 1 point per Rp 10.000
  kqrisEnabled: boolean;
  kqrisBaseUrl: string;
  kqrisApiKey: string;
  kqrisDefaultProvider: string;
  kqrisAutoPoll: boolean;
}

export type CustomerOrderType = 'dine_in' | 'takeaway' | 'delivery';

export type CustomerOrderStatus = 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled';

export type CustomerOrderPaymentChoice = 'pay_at_cashier' | 'qris_online';

export type CustomerOrderPaymentStatus = 'unpaid' | 'paid';

export interface CustomerOrder {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  orderType: CustomerOrderType;
  tableNumber: string;
  items: CartItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  paymentChoice: CustomerOrderPaymentChoice;
  paymentStatus: CustomerOrderPaymentStatus;
  paymentReference: string;
  status: CustomerOrderStatus;
  note: string;
  createdAt: string;
  updatedAt: string;
  transactionId?: string;
}

export interface PersistedPosData {
  products: Product[];
  categories: Category[];
  customers: Customer[];
  transactions: Transaction[];
  customerOrders: CustomerOrder[];
  heldOrders: HeldOrder[];
  stockMutations: StockMutation[];
  shifts: Shift[];
  cashMovements: CashMovement[];
  cashiers: CashierUser[];
  activeCashierId: string;
  settings: StoreSettings;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}
