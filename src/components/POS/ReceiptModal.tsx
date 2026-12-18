import { Check, Copy, Printer, X } from 'lucide-react';
import { useState } from 'react';
import { usePos } from '../../context/PosContext';
import type { Transaction } from '../../types/pos';
import { formatDateTime, formatRupiah, PAYMENT_METHOD_LABELS } from '../../utils/format';

interface ReceiptModalProps {
  transaction: Transaction | null;
  onClose: () => void;
}

export function ReceiptModal({ transaction, onClose }: ReceiptModalProps) {
  const { data, showToast } = usePos();
  const [copied, setCopied] = useState(false);

  if (!transaction) return null;

  const { settings } = data;
  const is58mm = settings.receiptWidth === '58mm';

  const handlePrint = () => {
    window.print();
  };

  const handleCopySummary = async () => {
    const lines = [
      `*${settings.storeName}*`,
      settings.address,
      `No: ${transaction.receiptNo}`,
      `Tanggal: ${formatDateTime(transaction.createdAt)}`,
      `Kasir: ${transaction.cashierName}`,
      `Pelanggan: ${transaction.customerName}`,
      '--------------------------------',
      ...transaction.items.map(
        (item) =>
          `${item.name} x${item.quantity} = ${formatRupiah(item.lineTotal)}${
            item.discountAmount > 0 ? ` (Diskon -${formatRupiah(item.discountAmount)})` : ''
          }`
      ),
      '--------------------------------',
      `Subtotal: ${formatRupiah(transaction.subtotal)}`,
      ...(transaction.itemDiscountTotal + transaction.orderDiscountAmount > 0
        ? [
            `Total Diskon: -${formatRupiah(
              transaction.itemDiscountTotal + transaction.orderDiscountAmount
            )}`,
          ]
        : []),
      ...(transaction.taxAmount > 0
        ? [`PPN (${transaction.taxRate}%): ${formatRupiah(transaction.taxAmount)}`]
        : []),
      ...(transaction.serviceCharge > 0
        ? [`Biaya Layanan: ${formatRupiah(transaction.serviceCharge)}`]
        : []),
      `*TOTAL: ${formatRupiah(transaction.grandTotal)}*`,
      `Bayar (${PAYMENT_METHOD_LABELS[transaction.paymentMethod]}): ${formatRupiah(
        transaction.amountPaid
      )}`,
      ...(transaction.changeAmount > 0
        ? [`Kembali: ${formatRupiah(transaction.changeAmount)}`]
        : []),
      '',
      settings.receiptFooter,
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      showToast({ type: 'success', title: 'Ringkasan struk disalin ke clipboard' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast({ type: 'error', title: 'Gagal menyalin teks struk' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div className="bg-slate-100 rounded-t-3xl sm:rounded-2xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col max-h-[92dvh] pb-safe sm:pb-0">
        {/* Header Bar */}
        <div className="no-print flex items-center justify-between px-5 py-3.5 bg-white border-b border-slate-200">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Pratinjau Struk Pembayaran</h3>
            <p className="text-xs text-slate-500">
              Format kertas thermal {settings.receiptWidth}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Thermal Receipt Paper Preview */}
        <div className="flex-1 overflow-y-auto p-5 flex justify-center">
          <div
            id="printable-receipt"
            className={`bg-white text-slate-900 shadow-md border border-slate-200 font-mono-receipt px-4 py-5 ${
              is58mm ? 'w-[240px] text-[11px]' : 'w-[310px] text-xs'
            }`}
          >
            {/* Store Header */}
            <div className="text-center border-b border-dashed border-slate-400 pb-3 mb-3">
              <p className="font-bold text-sm uppercase tracking-wide">{settings.storeName}</p>
              {settings.storeTagline && (
                <p className="text-[10px] text-slate-600 mt-0.5">{settings.storeTagline}</p>
              )}
              <p className="text-[10px] text-slate-600 mt-1">{settings.address}</p>
              <p className="text-[10px] text-slate-600">Telp: {settings.phone}</p>
            </div>

            {transaction.status === 'void' && (
              <div className="mb-3 py-1 border-y-2 border-rose-600 text-center text-rose-700 font-bold uppercase tracking-widest">
                *** TRANSAKSI VOID / BATAL ***
              </div>
            )}

            {/* Meta Info */}
            <div className="space-y-0.5 text-[11px] border-b border-dashed border-slate-400 pb-2.5 mb-2.5">
              <div className="flex justify-between">
                <span>No. Struk</span>
                <span className="font-semibold">{transaction.receiptNo}</span>
              </div>
              <div className="flex justify-between">
                <span>Waktu</span>
                <span>{formatDateTime(transaction.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span>Kasir</span>
                <span className="truncate max-w-[160px] text-right">
                  {transaction.cashierName}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Pelanggan</span>
                <span className="truncate max-w-[160px] text-right">
                  {transaction.customerName}
                </span>
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2 border-b border-dashed border-slate-400 pb-2.5 mb-2.5">
              {transaction.items.map((item, idx) => (
                <div key={`${item.productId}_${idx}`}>
                  <p className="font-semibold leading-tight">{item.name}</p>
                  <div className="flex justify-between text-[11px] text-slate-700 mt-0.5">
                    <span>
                      {item.quantity} {item.unit} x {formatRupiah(item.price)}
                    </span>
                    <span className="font-medium text-slate-900">
                      {formatRupiah(item.price * item.quantity)}
                    </span>
                  </div>
                  {item.discountAmount > 0 && (
                    <div className="flex justify-between text-[10px] text-slate-600">
                      <span>  Diskon item</span>
                      <span>-{formatRupiah(item.discountAmount)}</span>
                    </div>
                  )}
                  {item.note && (
                    <p className="text-[10px] italic text-slate-500">  Cat: {item.note}</p>
                  )}
                </div>
              ))}
            </div>

            {/* Totals Breakdown */}
            <div className="space-y-1 text-[11px] border-b border-dashed border-slate-400 pb-2.5 mb-2.5">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatRupiah(transaction.subtotal)}</span>
              </div>
              {transaction.itemDiscountTotal > 0 && (
                <div className="flex justify-between text-slate-700">
                  <span>Diskon Item</span>
                  <span>-{formatRupiah(transaction.itemDiscountTotal)}</span>
                </div>
              )}
              {transaction.orderDiscountAmount > 0 && (
                <div className="flex justify-between text-slate-700">
                  <span>
                    Diskon Belanja
                    {transaction.orderDiscountType === 'percent'
                      ? ` (${transaction.orderDiscountValue}%)`
                      : ''}
                  </span>
                  <span>-{formatRupiah(transaction.orderDiscountAmount)}</span>
                </div>
              )}
              {transaction.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span>PPN ({transaction.taxRate}%)</span>
                  <span>{formatRupiah(transaction.taxAmount)}</span>
                </div>
              )}
              {transaction.serviceCharge > 0 && (
                <div className="flex justify-between">
                  <span>Biaya Layanan</span>
                  <span>{formatRupiah(transaction.serviceCharge)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-slate-300">
                <span>TOTAL</span>
                <span>{formatRupiah(transaction.grandTotal)}</span>
              </div>
            </div>

            {/* Payment Details */}
            <div className="space-y-1 text-[11px] border-b border-dashed border-slate-400 pb-2.5 mb-3">
              <div className="flex justify-between">
                <span>Bayar ({PAYMENT_METHOD_LABELS[transaction.paymentMethod]})</span>
                <span className="font-semibold">{formatRupiah(transaction.amountPaid)}</span>
              </div>
              {transaction.changeAmount > 0 && (
                <div className="flex justify-between font-bold">
                  <span>Kembali</span>
                  <span>{formatRupiah(transaction.changeAmount)}</span>
                </div>
              )}
              {transaction.paymentReference && (
                <div className="flex justify-between text-[10px] text-slate-600">
                  <span>Ref</span>
                  <span>{transaction.paymentReference}</span>
                </div>
              )}
              {transaction.note && (
                <p className="text-[10px] text-slate-600 pt-1">Catatan: {transaction.note}</p>
              )}
            </div>

            {/* Footer */}
            <div className="text-center text-[10px] text-slate-600 whitespace-pre-line leading-relaxed">
              {settings.receiptFooter}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="no-print bg-white border-t border-slate-200 px-5 py-3.5 flex items-center gap-2.5">
          <button
            onClick={handleCopySummary}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Tersalin' : 'Salin Teks WA'}
          </button>
          <button
            onClick={handlePrint}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <Printer className="h-4 w-4" />
            Cetak Struk
          </button>
        </div>
      </div>
    </div>
  );
}
