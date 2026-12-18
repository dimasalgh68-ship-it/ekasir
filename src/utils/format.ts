import type { CartItem, DiscountType, PaymentMethod, TransactionItem } from '../types/pos';

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = new Intl.NumberFormat('id-ID').format(Math.abs(rounded));
  return rounded < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateOnly(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatTimeOnly(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getLocalDateKey(isoString: string): string {
  const d = new Date(isoString);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function generateReceiptNo(sequenceNumber: number): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const seq = String(sequenceNumber).padStart(4, '0');
  return `INV/${yy}${mm}${dd}/${seq}`;
}

export function generateOrderCode(sequenceNumber: number): string {
  const seq = String(sequenceNumber).padStart(3, '0');
  return `ORD-${seq}`;
}

export function generateBarcode(): string {
  const base = '899' + Math.floor(1000000000 + Math.random() * 8999999999).toString().slice(0, 10);
  return base;
}

export function generateSku(name: string): string {
  const clean = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.slice(0, 3))
    .join('');
  const suffix = Math.floor(100 + Math.random() * 900);
  return `${clean || 'PRD'}-${suffix}`;
}

export function calcDiscountAmount(base: number, value: number, type: DiscountType): number {
  if (base <= 0 || value <= 0) return 0;
  if (type === 'percent') {
    const pct = Math.min(100, Math.max(0, value));
    return Math.round((base * pct) / 100);
  }
  return Math.min(base, Math.round(value));
}

export interface CartTotals {
  rawSubtotal: number;
  itemDiscountTotal: number;
  subtotalAfterItemDiscount: number;
  orderDiscountAmount: number;
  taxableBase: number;
  taxAmount: number;
  serviceCharge: number;
  grandTotal: number;
  totalCost: number;
  estimatedProfit: number;
  computedItems: TransactionItem[];
}

export function calculateCartTotals(
  items: CartItem[],
  orderDiscountValue: number,
  orderDiscountType: DiscountType,
  taxEnabled: boolean,
  taxRate: number,
  serviceCharge: number
): CartTotals {
  let rawSubtotal = 0;
  let itemDiscountTotal = 0;
  let totalCost = 0;

  const computedItems: TransactionItem[] = items.map((item) => {
    const gross = item.price * item.quantity;
    const itemDisc = calcDiscountAmount(gross, item.discountValue, item.discountType);
    const lineTotal = Math.max(0, gross - itemDisc);

    rawSubtotal += gross;
    itemDiscountTotal += itemDisc;
    totalCost += item.costPrice * item.quantity;

    return {
      productId: item.productId,
      name: item.name,
      sku: item.sku,
      unit: item.unit,
      price: item.price,
      costPrice: item.costPrice,
      quantity: item.quantity,
      discountValue: item.discountValue,
      discountType: item.discountType,
      discountAmount: itemDisc,
      lineTotal,
      note: item.note,
    };
  });

  const subtotalAfterItemDiscount = Math.max(0, rawSubtotal - itemDiscountTotal);
  const orderDiscountAmount = calcDiscountAmount(
    subtotalAfterItemDiscount,
    orderDiscountValue,
    orderDiscountType
  );
  const taxableBase = Math.max(0, subtotalAfterItemDiscount - orderDiscountAmount);
  const taxAmount = taxEnabled ? Math.round((taxableBase * Math.max(0, taxRate)) / 100) : 0;
  const cleanService = Math.max(0, Math.round(serviceCharge));
  const grandTotal = taxableBase + taxAmount + cleanService;
  const estimatedProfit = taxableBase - totalCost;

  return {
    rawSubtotal,
    itemDiscountTotal,
    subtotalAfterItemDiscount,
    orderDiscountAmount,
    taxableBase,
    taxAmount,
    serviceCharge: cleanService,
    grandTotal,
    totalCost,
    estimatedProfit,
    computedItems,
  };
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  tunai: 'Tunai',
  qris: 'QRIS',
  debit: 'Kartu Debit/Kredit',
  transfer: 'Transfer Bank',
  ewallet: 'E-Wallet',
};

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
