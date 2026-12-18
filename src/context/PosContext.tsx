import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { createInitialSeedData } from '../data/seed';
import type {
  CartItem,
  CashierUser,
  CashMovement,
  CashMovementType,
  Category,
  Customer,
  CustomerOrder,
  DiscountType,
  HeldOrder,
  NavTab,
  PaymentMethod,
  PersistedPosData,
  Product,
  Shift,
  StockMutation,
  StockMutationType,
  StoreSettings,
  ToastMessage,
  Transaction,
} from '../types/pos';
import { calculateCartTotals, generateId, generateReceiptNo } from '../utils/format';

const STORAGE_KEY = 'ekasir_pos_data_v1';
const PPN_DEFAULT_MIGRATION_KEY = 'ekasir_ppn_off_migrated_v1';

function loadInitialData(): PersistedPosData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSeedData();
    const parsed = JSON.parse(raw) as Partial<PersistedPosData>;
    const seed = createInitialSeedData();
    const mergedSettings = { ...seed.settings, ...(parsed.settings ?? {}) };
    if (!localStorage.getItem(PPN_DEFAULT_MIGRATION_KEY)) {
      mergedSettings.taxEnabled = false;
      localStorage.setItem(PPN_DEFAULT_MIGRATION_KEY, '1');
    }
    if (!mergedSettings.kqrisApiKey && seed.settings.kqrisApiKey) {
      mergedSettings.kqrisApiKey = seed.settings.kqrisApiKey;
      mergedSettings.kqrisEnabled = true;
      if (!mergedSettings.kqrisDefaultProvider && seed.settings.kqrisDefaultProvider) {
        mergedSettings.kqrisDefaultProvider = seed.settings.kqrisDefaultProvider;
      }
    }
    const products = parsed.products?.length ? parsed.products : seed.products;
    const categories = parsed.categories?.length ? parsed.categories : seed.categories;
    const customers = parsed.customers?.length ? parsed.customers : seed.customers;
    return {
      products,
      categories,
      customers,
      transactions: parsed.transactions ?? seed.transactions,
      customerOrders: parsed.customerOrders ?? seed.customerOrders,
      heldOrders: parsed.heldOrders ?? seed.heldOrders,
      stockMutations: parsed.stockMutations ?? seed.stockMutations,
      shifts: parsed.shifts ?? seed.shifts,
      cashMovements: parsed.cashMovements ?? seed.cashMovements,
      cashiers: parsed.cashiers ?? seed.cashiers,
      activeCashierId: parsed.activeCashierId ?? seed.activeCashierId,
      settings: mergedSettings,
    };
  } catch {
    return createInitialSeedData();
  }
}

export interface CheckoutPayload {
  paymentMethod: PaymentMethod;
  amountPaid: number;
  paymentReference: string;
  note: string;
}

interface PosContextValue {
  data: PersistedPosData;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  activeCashier: CashierUser;
  activeShift: Shift | null;
  lowStockProducts: Product[];
  toasts: ToastMessage[];
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Cart State
  cart: CartItem[];
  selectedCustomerId: string | null;
  setSelectedCustomerId: (id: string | null) => void;
  orderDiscountValue: number;
  orderDiscountType: DiscountType;
  setOrderDiscount: (value: number, type: DiscountType) => void;
  serviceCharge: number;
  setServiceCharge: (value: number) => void;
  orderNote: string;
  setOrderNote: (note: string) => void;
  cartTotals: ReturnType<typeof calculateCartTotals>;

  // Cart Actions
  addToCart: (product: Product, qty?: number) => void;
  updateCartQty: (productId: string, qty: number) => void;
  updateCartItemDiscount: (productId: string, value: number, type: DiscountType) => void;
  updateCartItemNote: (productId: string, note: string) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;

  // Hold / Resume
  holdCurrentOrder: (label: string) => void;
  resumeHeldOrder: (holdId: string) => void;
  deleteHeldOrder: (holdId: string) => void;
  submitOnlineOrder: (input: { items: CartItem[]; customerName: string; note: string; paymentMethod: 'cod' | 'qris' }) => void;

  // Customer Orders (online)
  loadCustomerOrderToCart: (orderId: string) => void;
  deleteCustomerOrder: (orderId: string) => void;

  // Checkout & Transactions
  completeCheckout: (payload: CheckoutPayload) => Transaction | null;
  voidTransaction: (transactionId: string, reason: string) => void;

  // Inventory & Categories
  upsertProduct: (product: Omit<Product, 'id' | 'updatedAt'> & { id?: string }) => void;
  deleteProduct: (productId: string) => void;
  adjustStock: (
    productId: string,
    delta: number,
    type: StockMutationType,
    reason: string
  ) => void;
  upsertCategory: (category: Omit<Category, 'id'> & { id?: string }) => void;
  deleteCategory: (categoryId: string) => void;

  // Customers
  upsertCustomer: (
    customer: Omit<Customer, 'id' | 'points' | 'totalSpent' | 'visitCount' | 'createdAt'> & {
      id?: string;
      points?: number;
    }
  ) => Customer;
  deleteCustomer: (customerId: string) => void;

  // Shifts & Cash Movements
  openShift: (openingCash: number, note: string) => void;
  closeShift: (actualCash: number, note: string) => void;
  addCashMovement: (type: CashMovementType, amount: number, category: string, note: string) => void;
  getShiftSummary: (shiftId: string) => {
    cashSales: number;
    nonCashSales: number;
    cashIn: number;
    cashOut: number;
    voidCount: number;
    transactionCount: number;
    expectedCash: number;
  };

  // Settings, Cashiers & Backup
  updateSettings: (settings: StoreSettings) => void;
  switchCashier: (cashierId: string, pin?: string) => boolean;
  upsertCashier: (cashier: Omit<CashierUser, 'id'> & { id?: string }) => void;
  deleteCashier: (cashierId: string) => void;
  exportBackupJson: () => string;
  importBackupJson: (jsonStr: string) => boolean;
  resetDemoData: () => void;

  // Auth
  isAuthed: boolean;
  login: (cashierId: string, pin: string) => boolean;
  logout: () => void;
}

const PosContext = createContext<PosContextValue | null>(null);

function tabFromHash(): NavTab {
  const h = window.location.hash.replace(/^#\/?/, '');
  if (h === 'order') return 'order';
  return 'pos';
}

export function PosProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PersistedPosData>(loadInitialData);
  const [activeTab, setActiveTabState] = useState<NavTab>(() => (typeof window !== 'undefined' ? tabFromHash() : 'pos'));
  const [isAuthed, setIsAuthed] = useState<boolean>(() => (typeof window !== 'undefined' ? sessionStorage.getItem('ekasir_auth') === '1' : false));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const setActiveTab = useCallback((tab: NavTab) => {
    setActiveTabState(tab);
    const next = tab === 'order' ? '#/order' : '#/';
    if (window.location.hash !== next) window.location.hash = next;
  }, []);

  useEffect(() => {
    const onHash = () => setActiveTabState(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Active Cart State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [orderDiscountValue, setOrderDiscountValue] = useState<number>(0);
  const [orderDiscountType, setOrderDiscountType] = useState<DiscountType>('nominal');
  const [serviceCharge, setServiceCharge] = useState<number>(data.settings.serviceChargeDefault);
  const [orderNote, setOrderNote] = useState<string>('');

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }
  }, [data]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = generateId('tst');
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  const activeCashier = useMemo(() => {
    return (
      data.cashiers.find((c) => c.id === data.activeCashierId) ??
      data.cashiers[0] ?? {
        id: 'usr_admin',
        name: 'Admin',
        role: 'admin' as const,
        pin: '1234',
        isActive: true,
      }
    );
  }, [data.cashiers, data.activeCashierId]);

  const activeShift = useMemo(() => {
    return data.shifts.find((s) => s.status === 'open') ?? null;
  }, [data.shifts]);

  const lowStockProducts = useMemo(() => {
    return data.products.filter((p) => p.isActive && p.stock <= p.minStock);
  }, [data.products]);

  const cartTotals = useMemo(() => {
    return calculateCartTotals(
      cart,
      orderDiscountValue,
      orderDiscountType,
      data.settings.taxEnabled,
      data.settings.taxRate,
      serviceCharge
    );
  }, [
    cart,
    orderDiscountValue,
    orderDiscountType,
    data.settings.taxEnabled,
    data.settings.taxRate,
    serviceCharge,
  ]);

  const setOrderDiscount = useCallback((value: number, type: DiscountType) => {
    setOrderDiscountValue(Math.max(0, value));
    setOrderDiscountType(type);
  }, []);

  const addToCart = useCallback(
    (product: Product, qty = 1) => {
      if (!product.isActive) {
        showToast({ type: 'warning', title: 'Produk tidak aktif' });
        return;
      }
      if (product.stock <= 0) {
        showToast({
          type: 'error',
          title: 'Stok habis',
          description: `Stok ${product.name} saat ini 0 ${product.unit}.`,
        });
        return;
      }

      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          const nextQty = existing.quantity + qty;
          if (nextQty > product.stock) {
            showToast({
              type: 'warning',
              title: 'Melebihi stok tersedia',
              description: `Maksimal stok ${product.name} adalah ${product.stock} ${product.unit}.`,
            });
            return prev.map((i) =>
              i.productId === product.id ? { ...i, quantity: product.stock } : i
            );
          }
          return prev.map((i) =>
            i.productId === product.id ? { ...i, quantity: nextQty } : i
          );
        }
        const safeQty = Math.min(qty, product.stock);
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            sku: product.sku,
            unit: product.unit,
            price: product.price,
            costPrice: product.costPrice,
            quantity: safeQty,
            discountValue: 0,
            discountType: 'nominal',
            note: '',
          },
        ];
      });
    },
    [showToast]
  );

  const updateCartQty = useCallback(
    (productId: string, qty: number) => {
      if (qty <= 0) {
        setCart((prev) => prev.filter((i) => i.productId !== productId));
        return;
      }
      const product = data.products.find((p) => p.id === productId);
      const maxStock = product ? product.stock : qty;
      if (qty > maxStock) {
        showToast({
          type: 'warning',
          title: 'Stok tidak mencukupi',
          description: `Tersedia hanya ${maxStock} ${product?.unit ?? 'pcs'}.`,
        });
      }
      const clampedQty = Math.min(qty, Math.max(1, maxStock));
      setCart((prev) =>
        prev.map((i) => (i.productId === productId ? { ...i, quantity: clampedQty } : i))
      );
    },
    [data.products, showToast]
  );

  const updateCartItemDiscount = useCallback(
    (productId: string, value: number, type: DiscountType) => {
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId
            ? { ...i, discountValue: Math.max(0, value), discountType: type }
            : i
        )
      );
    },
    []
  );

  const updateCartItemNote = useCallback((productId: string, note: string) => {
    setCart((prev) => prev.map((i) => (i.productId === productId ? { ...i, note } : i)));
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setSelectedCustomerId(null);
    setOrderDiscountValue(0);
    setOrderDiscountType('nominal');
    setServiceCharge(data.settings.serviceChargeDefault);
    setOrderNote('');
  }, [data.settings.serviceChargeDefault]);

  const holdCurrentOrder = useCallback(
    (label: string) => {
      if (cart.length === 0) return;
      const newHold: HeldOrder = {
        id: generateId('hold'),
        label: label.trim() || `Antrean ${data.heldOrders.length + 1}`,
        items: cart,
        customerId: selectedCustomerId,
        orderDiscountValue,
        orderDiscountType,
        note: orderNote,
        createdAt: new Date().toISOString(),
        cashierName: activeCashier.name,
      };
      setData((prev) => ({
        ...prev,
        heldOrders: [newHold, ...prev.heldOrders],
      }));
      clearCart();
      showToast({
        type: 'info',
        title: 'Pesanan disimpan',
        description: `"${newHold.label}" masuk ke daftar tunda.`,
      });
    },
    [
      cart,
      data.heldOrders.length,
      selectedCustomerId,
      orderDiscountValue,
      orderDiscountType,
      orderNote,
      activeCashier.name,
      clearCart,
      showToast,
    ]
  );

  const resumeHeldOrder = useCallback(
    (holdId: string) => {
      const target = data.heldOrders.find((h) => h.id === holdId);
      if (!target) return;
      if (cart.length > 0) {
        showToast({
          type: 'warning',
          title: 'Keranjang aktif masih berisi item',
          description: 'Kosongkan atau simpan keranjang saat ini terlebih dahulu.',
        });
        return;
      }
      setCart(target.items);
      setSelectedCustomerId(target.customerId);
      setOrderDiscountValue(target.orderDiscountValue);
      setOrderDiscountType(target.orderDiscountType);
      setOrderNote(target.note);
      setData((prev) => ({
        ...prev,
        heldOrders: prev.heldOrders.filter((h) => h.id !== holdId),
      }));
      showToast({
        type: 'success',
        title: 'Pesanan dipanggil kembali',
        description: target.label,
      });
    },
    [cart.length, data.heldOrders, showToast]
  );

  const deleteHeldOrder = useCallback(
    (holdId: string) => {
      setData((prev) => ({
        ...prev,
        heldOrders: prev.heldOrders.filter((h) => h.id !== holdId),
      }));
      showToast({ type: 'info', title: 'Pesanan tunda dihapus' });
    },
    [showToast]
  );

  const submitOnlineOrder = useCallback(
    (input: { items: CartItem[]; customerName: string; note: string; paymentMethod: 'cod' | 'qris' }) => {
      if (input.items.length === 0) return;
      const nowIso = new Date().toISOString();
      const totals = calculateCartTotals(input.items, 0, 'nominal', data.settings.taxEnabled, data.settings.taxRate, 0);
      const order: CustomerOrder = {
        id: generateId('ord'),
        orderCode: `ONL-${Date.now().toString().slice(-6)}`,
        customerName: input.customerName.trim() || 'Pelanggan Online',
        customerPhone: '',
        orderType: 'takeaway',
        tableNumber: '',
        items: input.items,
        subtotal: totals.rawSubtotal - totals.itemDiscountTotal,
        taxRate: data.settings.taxEnabled ? data.settings.taxRate : 0,
        taxAmount: totals.taxAmount,
        grandTotal: totals.grandTotal,
        paymentChoice: input.paymentMethod === 'qris' ? 'qris_online' : 'pay_at_cashier',
        paymentStatus: 'unpaid',
        paymentReference: '',
        status: 'pending',
        note: input.note.trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setData((prev) => ({ ...prev, customerOrders: [order, ...prev.customerOrders] }));
      showToast({ type: 'success', title: 'Pesanan online masuk', description: `${order.orderCode} • ${order.customerName}` });
    },
    [data.settings.taxEnabled, data.settings.taxRate, showToast]
  );

  const deleteCustomerOrder = useCallback((orderId: string) => {
    setData((prev) => ({ ...prev, customerOrders: prev.customerOrders.filter((o) => o.id !== orderId) }));
    showToast({ type: 'info', title: 'Pesanan dihapus' });
  }, [showToast]);

  const loadCustomerOrderToCart = useCallback(
    (orderId: string) => {
      const order = data.customerOrders.find((o) => o.id === orderId);
      if (!order) return;
      if (cart.length > 0) {
        showToast({ type: 'warning', title: 'Keranjang masih berisi item', description: 'Kosongkan atau simpan keranjang dulu.' });
        return;
      }
      setCart(order.items);
      setSelectedCustomerId(null);
      setOrderDiscountValue(0);
      setOrderDiscountType('nominal');
      setOrderNote(`[${order.orderCode}] ${order.customerName}${order.note ? ` — ${order.note}` : ''}`);
      setData((prev) => ({ ...prev, customerOrders: prev.customerOrders.filter((o) => o.id !== orderId) }));
      showToast({ type: 'success', title: 'Pesanan dimuat ke kasir', description: order.orderCode });
    },
    [data.customerOrders, cart.length, showToast]
  );

  const completeCheckout = useCallback(
    (payload: CheckoutPayload): Transaction | null => {
      if (cart.length === 0) {
        showToast({ type: 'error', title: 'Keranjang masih kosong' });
        return null;
      }

      const totals = calculateCartTotals(
        cart,
        orderDiscountValue,
        orderDiscountType,
        data.settings.taxEnabled,
        data.settings.taxRate,
        serviceCharge
      );

      if (payload.paymentMethod === 'tunai' && payload.amountPaid < totals.grandTotal) {
        showToast({ type: 'error', title: 'Nominal bayar tunai kurang dari total tagihan' });
        return null;
      }

      const nowIso = new Date().toISOString();
      const customer = selectedCustomerId
        ? data.customers.find((c) => c.id === selectedCustomerId) ?? null
        : null;
      const receiptNo = generateReceiptNo(data.transactions.length + 1);
      const paid =
        payload.paymentMethod === 'tunai' ? payload.amountPaid : totals.grandTotal;
      const change = Math.max(0, paid - totals.grandTotal);

      const newTrx: Transaction = {
        id: generateId('trx'),
        receiptNo,
        createdAt: nowIso,
        items: totals.computedItems,
        subtotal: totals.rawSubtotal,
        itemDiscountTotal: totals.itemDiscountTotal,
        orderDiscountValue,
        orderDiscountType,
        orderDiscountAmount: totals.orderDiscountAmount,
        taxRate: data.settings.taxEnabled ? data.settings.taxRate : 0,
        taxAmount: totals.taxAmount,
        serviceCharge: totals.serviceCharge,
        grandTotal: totals.grandTotal,
        totalCost: totals.totalCost,
        profit: totals.estimatedProfit,
        paymentMethod: payload.paymentMethod,
        amountPaid: paid,
        changeAmount: change,
        paymentReference: payload.paymentReference.trim(),
        customerId: customer?.id ?? null,
        customerName: customer?.name ?? 'Pelanggan Umum',
        cashierId: activeCashier.id,
        cashierName: activeCashier.name,
        shiftId: activeShift?.id ?? null,
        status: 'completed',
        note: payload.note.trim() || orderNote.trim(),
      };

      const earnedPoints =
        customer && data.settings.pointsPerRupiah > 0
          ? Math.floor(totals.grandTotal / data.settings.pointsPerRupiah)
          : 0;

      const newMutations: StockMutation[] = [];

      setData((prev) => {
        const updatedProducts = prev.products.map((prod) => {
          const soldItem = totals.computedItems.find((i) => i.productId === prod.id);
          if (!soldItem) return prod;
          const after = Math.max(0, prod.stock - soldItem.quantity);
          newMutations.push({
            id: generateId('mut'),
            productId: prod.id,
            productName: prod.name,
            type: 'sale',
            quantityChange: -soldItem.quantity,
            stockBefore: prod.stock,
            stockAfter: after,
            reason: `Penjualan ${receiptNo}`,
            actorName: activeCashier.name,
            createdAt: nowIso,
          });
          return { ...prod, stock: after, updatedAt: nowIso };
        });

        const updatedCustomers = customer
          ? prev.customers.map((c) =>
              c.id === customer.id
                ? {
                    ...c,
                    points: c.points + earnedPoints,
                    totalSpent: c.totalSpent + totals.grandTotal,
                    visitCount: c.visitCount + 1,
                  }
                : c
            )
          : prev.customers;

        return {
          ...prev,
          products: updatedProducts,
          customers: updatedCustomers,
          transactions: [newTrx, ...prev.transactions],
          stockMutations: [...newMutations, ...prev.stockMutations],
        };
      });

      clearCart();
      showToast({
        type: 'success',
        title: 'Transaksi berhasil!',
        description: `${receiptNo} — Lunas`,
      });
      return newTrx;
    },
    [
      cart,
      orderDiscountValue,
      orderDiscountType,
      serviceCharge,
      orderNote,
      selectedCustomerId,
      data.settings,
      data.customers,
      data.transactions.length,
      activeCashier,
      activeShift,
      clearCart,
      showToast,
    ]
  );

  const voidTransaction = useCallback(
    (transactionId: string, reason: string) => {
      const target = data.transactions.find((t) => t.id === transactionId);
      if (!target || target.status === 'void') return;
      const nowIso = new Date().toISOString();

      setData((prev) => {
        const returnMutations: StockMutation[] = [];
        const updatedProducts = prev.products.map((prod) => {
          const item = target.items.find((i) => i.productId === prod.id);
          if (!item) return prod;
          const after = prod.stock + item.quantity;
          returnMutations.push({
            id: generateId('mut'),
            productId: prod.id,
            productName: prod.name,
            type: 'void_return',
            quantityChange: item.quantity,
            stockBefore: prod.stock,
            stockAfter: after,
            reason: `Pembatalan ${target.receiptNo}: ${reason || 'Void kasir'}`,
            actorName: activeCashier.name,
            createdAt: nowIso,
          });
          return { ...prod, stock: after, updatedAt: nowIso };
        });

        const updatedCustomers = target.customerId
          ? prev.customers.map((c) =>
              c.id === target.customerId
                ? {
                    ...c,
                    totalSpent: Math.max(0, c.totalSpent - target.grandTotal),
                    visitCount: Math.max(0, c.visitCount - 1),
                  }
                : c
            )
          : prev.customers;

        const updatedTransactions = prev.transactions.map((t) =>
          t.id === transactionId
            ? {
                ...t,
                status: 'void' as const,
                voidReason: reason || 'Dibatalkan oleh kasir',
                voidAt: nowIso,
              }
            : t
        );

        return {
          ...prev,
          products: updatedProducts,
          customers: updatedCustomers,
          transactions: updatedTransactions,
          stockMutations: [...returnMutations, ...prev.stockMutations],
        };
      });

      showToast({
        type: 'warning',
        title: 'Transaksi dibatalkan (Void)',
        description: `Stok item dari ${target.receiptNo} telah dikembalikan.`,
      });
    },
    [data.transactions, activeCashier.name, showToast]
  );

  const upsertProduct = useCallback(
    (prodInput: Omit<Product, 'id' | 'updatedAt'> & { id?: string }) => {
      const nowIso = new Date().toISOString();
      if (prodInput.id) {
        setData((prev) => ({
          ...prev,
          products: prev.products.map((p) =>
            p.id === prodInput.id ? { ...prodInput, id: prodInput.id, updatedAt: nowIso } : p
          ),
        }));
        showToast({ type: 'success', title: 'Produk diperbarui', description: prodInput.name });
      } else {
        const newProd: Product = {
          ...prodInput,
          id: generateId('prd'),
          updatedAt: nowIso,
        };
        const initMutation: StockMutation | null =
          newProd.stock > 0
            ? {
                id: generateId('mut'),
                productId: newProd.id,
                productName: newProd.name,
                type: 'restock',
                quantityChange: newProd.stock,
                stockBefore: 0,
                stockAfter: newProd.stock,
                reason: 'Stok awal produk baru',
                actorName: activeCashier.name,
                createdAt: nowIso,
              }
            : null;
        setData((prev) => ({
          ...prev,
          products: [newProd, ...prev.products],
          stockMutations: initMutation
            ? [initMutation, ...prev.stockMutations]
            : prev.stockMutations,
        }));
        showToast({ type: 'success', title: 'Produk ditambahkan', description: newProd.name });
      }
    },
    [activeCashier.name, showToast]
  );

  const deleteProduct = useCallback(
    (productId: string) => {
      setData((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== productId),
      }));
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      showToast({ type: 'info', title: 'Produk dihapus' });
    },
    [showToast]
  );

  const adjustStock = useCallback(
    (productId: string, delta: number, type: StockMutationType, reason: string) => {
      const target = data.products.find((p) => p.id === productId);
      if (!target || delta === 0) return;
      const nowIso = new Date().toISOString();
      const after = Math.max(0, target.stock + delta);
      const actualDelta = after - target.stock;
      const mutation: StockMutation = {
        id: generateId('mut'),
        productId: target.id,
        productName: target.name,
        type,
        quantityChange: actualDelta,
        stockBefore: target.stock,
        stockAfter: after,
        reason: reason.trim() || 'Penyesuaian stok manual',
        actorName: activeCashier.name,
        createdAt: nowIso,
      };
      setData((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId ? { ...p, stock: after, updatedAt: nowIso } : p
        ),
        stockMutations: [mutation, ...prev.stockMutations],
      }));
      showToast({
        type: 'success',
        title: 'Stok diperbarui',
        description: `${target.name}: ${target.stock} → ${after} ${target.unit}`,
      });
    },
    [data.products, activeCashier.name, showToast]
  );

  const upsertCategory = useCallback(
    (catInput: Omit<Category, 'id'> & { id?: string }) => {
      if (catInput.id) {
        setData((prev) => ({
          ...prev,
          categories: prev.categories.map((c) =>
            c.id === catInput.id ? { ...catInput, id: catInput.id } : c
          ),
        }));
        showToast({ type: 'success', title: 'Kategori diperbarui' });
      } else {
        setData((prev) => ({
          ...prev,
          categories: [...prev.categories, { ...catInput, id: generateId('cat') }],
        }));
        showToast({ type: 'success', title: 'Kategori ditambahkan' });
      }
    },
    [showToast]
  );

  const deleteCategory = useCallback(
    (categoryId: string) => {
      const used = data.products.some((p) => p.categoryId === categoryId);
      if (used) {
        showToast({
          type: 'error',
          title: 'Kategori masih digunakan produk',
          description: 'Pindahkan produk ke kategori lain sebelum menghapus.',
        });
        return;
      }
      setData((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== categoryId),
      }));
      showToast({ type: 'info', title: 'Kategori dihapus' });
    },
    [data.products, showToast]
  );

  const upsertCustomer = useCallback(
    (
      custInput: Omit<Customer, 'id' | 'points' | 'totalSpent' | 'visitCount' | 'createdAt'> & {
        id?: string;
        points?: number;
      }
    ): Customer => {
      if (custInput.id) {
        let updated: Customer | null = null;
        setData((prev) => ({
          ...prev,
          customers: prev.customers.map((c) => {
            if (c.id !== custInput.id) return c;
            updated = {
              ...c,
              name: custInput.name,
              phone: custInput.phone,
              email: custInput.email,
              address: custInput.address,
              note: custInput.note,
              points: custInput.points ?? c.points,
            };
            return updated;
          }),
        }));
        showToast({ type: 'success', title: 'Data pelanggan diperbarui' });
        return (
          updated ?? {
            ...custInput,
            id: custInput.id,
            points: custInput.points ?? 0,
            totalSpent: 0,
            visitCount: 0,
            createdAt: new Date().toISOString(),
          }
        );
      }

      const newCust: Customer = {
        id: generateId('cust'),
        name: custInput.name,
        phone: custInput.phone,
        email: custInput.email,
        address: custInput.address,
        note: custInput.note,
        points: custInput.points ?? 0,
        totalSpent: 0,
        visitCount: 0,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        customers: [newCust, ...prev.customers],
      }));
      showToast({ type: 'success', title: 'Pelanggan baru ditambahkan', description: newCust.name });
      return newCust;
    },
    [showToast]
  );

  const deleteCustomer = useCallback(
    (customerId: string) => {
      setData((prev) => ({
        ...prev,
        customers: prev.customers.filter((c) => c.id !== customerId),
      }));
      if (selectedCustomerId === customerId) setSelectedCustomerId(null);
      showToast({ type: 'info', title: 'Pelanggan dihapus' });
    },
    [selectedCustomerId, showToast]
  );

  const getShiftSummary = useCallback(
    (shiftId: string) => {
      const shift = data.shifts.find((s) => s.id === shiftId);
      const shiftTrx = data.transactions.filter((t) => t.shiftId === shiftId);
      const completed = shiftTrx.filter((t) => t.status === 'completed');
      const voidCount = shiftTrx.filter((t) => t.status === 'void').length;

      const cashSales = completed
        .filter((t) => t.paymentMethod === 'tunai')
        .reduce((sum, t) => sum + t.grandTotal, 0);
      const nonCashSales = completed
        .filter((t) => t.paymentMethod !== 'tunai')
        .reduce((sum, t) => sum + t.grandTotal, 0);

      const movements = data.cashMovements.filter((m) => m.shiftId === shiftId);
      const cashIn = movements
        .filter((m) => m.type === 'in')
        .reduce((sum, m) => sum + m.amount, 0);
      const cashOut = movements
        .filter((m) => m.type === 'out')
        .reduce((sum, m) => sum + m.amount, 0);

      const expectedCash = (shift?.openingCash ?? 0) + cashSales + cashIn - cashOut;

      return {
        cashSales,
        nonCashSales,
        cashIn,
        cashOut,
        voidCount,
        transactionCount: completed.length,
        expectedCash,
      };
    },
    [data.shifts, data.transactions, data.cashMovements]
  );

  const openShift = useCallback(
    (openingCash: number, note: string) => {
      if (activeShift) {
        showToast({ type: 'warning', title: 'Masih ada shift yang aktif' });
        return;
      }
      const newShift: Shift = {
        id: generateId('shf'),
        cashierId: activeCashier.id,
        cashierName: activeCashier.name,
        openedAt: new Date().toISOString(),
        openingCash: Math.max(0, openingCash),
        status: 'open',
        note: note.trim(),
      };
      setData((prev) => ({
        ...prev,
        shifts: [newShift, ...prev.shifts],
      }));
      showToast({ type: 'success', title: 'Shift kasir dibuka' });
    },
    [activeShift, activeCashier, showToast]
  );

  const closeShift = useCallback(
    (actualCash: number, note: string) => {
      if (!activeShift) return;
      const summary = getShiftSummary(activeShift.id);
      const diff = actualCash - summary.expectedCash;
      setData((prev) => ({
        ...prev,
        shifts: prev.shifts.map((s) =>
          s.id === activeShift.id
            ? {
                ...s,
                status: 'closed' as const,
                closedAt: new Date().toISOString(),
                expectedCash: summary.expectedCash,
                actualCash,
                difference: diff,
                note: note.trim() ? `${s.note ? s.note + ' | ' : ''}${note.trim()}` : s.note,
              }
            : s
        ),
      }));
      showToast({
        type: 'success',
        title: 'Shift kasir ditutup',
        description: diff === 0 ? 'Kas laci sesuai (klir).' : `Selisih kas tercatat.`,
      });
    },
    [activeShift, getShiftSummary, showToast]
  );

  const addCashMovement = useCallback(
    (type: CashMovementType, amount: number, category: string, note: string) => {
      if (!activeShift) {
        showToast({
          type: 'error',
          title: 'Buka shift terlebih dahulu',
          description: 'Arus kas masuk/keluar dicatat pada shift aktif.',
        });
        return;
      }
      if (amount <= 0) return;
      const newMove: CashMovement = {
        id: generateId('cm'),
        shiftId: activeShift.id,
        type,
        amount: Math.round(amount),
        category: category.trim() || (type === 'in' ? 'Tambah Modal' : 'Operasional'),
        note: note.trim(),
        actorName: activeCashier.name,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        cashMovements: [newMove, ...prev.cashMovements],
      }));
      showToast({
        type: 'success',
        title: type === 'in' ? 'Kas masuk dicatat' : 'Kas keluar dicatat',
      });
    },
    [activeShift, activeCashier.name, showToast]
  );

  const updateSettings = useCallback(
    (settings: StoreSettings) => {
      setData((prev) => ({ ...prev, settings }));
      setServiceCharge(settings.serviceChargeDefault);
      showToast({ type: 'success', title: 'Pengaturan toko disimpan' });
    },
    [showToast]
  );

  const switchCashier = useCallback(
    (cashierId: string, pin?: string): boolean => {
      const target = data.cashiers.find((c) => c.id === cashierId);
      if (!target) return false;
      if (target.pin && pin !== undefined && target.pin !== pin) {
        showToast({ type: 'error', title: 'PIN kasir salah' });
        return false;
      }
      setData((prev) => ({ ...prev, activeCashierId: cashierId }));
      showToast({ type: 'info', title: `Kasir aktif: ${target.name}` });
      return true;
    },
    [data.cashiers, showToast]
  );

  const login = useCallback((cashierId: string, pin: string): boolean => {
    const target = data.cashiers.find((c) => c.id === cashierId);
    if (!target) return false;
    if (target.pin !== pin) {
      showToast({ type: 'error', title: 'PIN salah' });
      return false;
    }
    setData((prev) => ({ ...prev, activeCashierId: cashierId }));
    setIsAuthed(true);
    sessionStorage.setItem('ekasir_auth', '1');
    showToast({ type: 'success', title: `Selamat datang, ${target.name}` });
    return true;
  }, [data.cashiers, showToast]);

  const logout = useCallback(() => {
    setIsAuthed(false);
    sessionStorage.removeItem('ekasir_auth');
    setActiveTabState('pos');
    window.location.hash = '#/';
  }, []);

  const upsertCashier = useCallback(
    (cashierInput: Omit<CashierUser, 'id'> & { id?: string }) => {
      if (cashierInput.id) {
        setData((prev) => ({
          ...prev,
          cashiers: prev.cashiers.map((c) =>
            c.id === cashierInput.id ? { ...cashierInput, id: cashierInput.id } : c
          ),
        }));
        showToast({ type: 'success', title: 'Akun kasir diperbarui' });
      } else {
        setData((prev) => ({
          ...prev,
          cashiers: [...prev.cashiers, { ...cashierInput, id: generateId('usr') }],
        }));
        showToast({ type: 'success', title: 'Akun kasir ditambahkan' });
      }
    },
    [showToast]
  );

  const deleteCashier = useCallback(
    (cashierId: string) => {
      if (data.cashiers.length <= 1) {
        showToast({ type: 'error', title: 'Minimal harus ada 1 akun kasir' });
        return;
      }
      if (cashierId === activeCashier.id) {
        showToast({ type: 'error', title: 'Tidak dapat menghapus kasir yang sedang aktif' });
        return;
      }
      setData((prev) => ({
        ...prev,
        cashiers: prev.cashiers.filter((c) => c.id !== cashierId),
      }));
      showToast({ type: 'info', title: 'Akun kasir dihapus' });
    },
    [data.cashiers.length, activeCashier.id, showToast]
  );

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(data, null, 2);
  }, [data]);

  const importBackupJson = useCallback(
    (jsonStr: string): boolean => {
      try {
        const parsed = JSON.parse(jsonStr) as Partial<PersistedPosData>;
        if (!Array.isArray(parsed.products) || !Array.isArray(parsed.transactions)) {
          showToast({ type: 'error', title: 'Format file backup tidak valid' });
          return false;
        }
        const seed = createInitialSeedData();
        setData({
          products: parsed.products ?? seed.products,
          categories: parsed.categories ?? seed.categories,
          customers: parsed.customers ?? seed.customers,
          transactions: parsed.transactions ?? seed.transactions,
          customerOrders: parsed.customerOrders ?? seed.customerOrders,
          heldOrders: parsed.heldOrders ?? seed.heldOrders,
          stockMutations: parsed.stockMutations ?? seed.stockMutations,
          shifts: parsed.shifts ?? seed.shifts,
          cashMovements: parsed.cashMovements ?? seed.cashMovements,
          cashiers: parsed.cashiers ?? seed.cashiers,
          activeCashierId: parsed.activeCashierId ?? seed.activeCashierId,
          settings: { ...seed.settings, ...(parsed.settings ?? {}) },
        });
        clearCart();
        showToast({ type: 'success', title: 'Data backup berhasil dipulihkan' });
        return true;
      } catch {
        showToast({ type: 'error', title: 'Gagal membaca file JSON backup' });
        return false;
      }
    },
    [clearCart, showToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSeedData();
    setData(fresh);
    clearCart();
    showToast({ type: 'info', title: 'Data demo berhasil direset ke awal' });
  }, [clearCart, showToast]);

  const value: PosContextValue = {
    data,
    activeTab,
    setActiveTab,
    activeCashier,
    activeShift,
    lowStockProducts,
    toasts,
    showToast,
    dismissToast,
    cart,
    selectedCustomerId,
    setSelectedCustomerId,
    orderDiscountValue,
    orderDiscountType,
    setOrderDiscount,
    serviceCharge,
    setServiceCharge,
    orderNote,
    setOrderNote,
    cartTotals,
    addToCart,
    updateCartQty,
    updateCartItemDiscount,
    updateCartItemNote,
    removeFromCart,
    clearCart,
    holdCurrentOrder,
    resumeHeldOrder,
    deleteHeldOrder,
    submitOnlineOrder,
    loadCustomerOrderToCart,
    deleteCustomerOrder,
    completeCheckout,
    voidTransaction,
    upsertProduct,
    deleteProduct,
    adjustStock,
    upsertCategory,
    deleteCategory,
    upsertCustomer,
    deleteCustomer,
    openShift,
    closeShift,
    addCashMovement,
    getShiftSummary,
    updateSettings,
    switchCashier,
    upsertCashier,
    deleteCashier,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
    isAuthed,
    login,
    logout,
  };

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
}

export function usePos(): PosContextValue {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePos must be used within PosProvider');
  return ctx;
}
