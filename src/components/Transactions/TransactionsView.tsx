import {
  Ban,
  Download,
  Eye,
  Printer,
  Receipt,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { usePos } from '../../context/PosContext';
import type { PaymentMethod, Transaction } from '../../types/pos';
import {
  downloadCsv,
  formatDateTime,
  formatRupiah,
  PAYMENT_METHOD_LABELS,
} from '../../utils/format';
import { ReceiptModal } from '../POS/ReceiptModal';

export function TransactionsView() {
  const { data, voidTransaction } = usePos();

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'void'>('all');
  const [selectedTrx, setSelectedTrx] = useState<Transaction | null>(null);
  const [receiptTrx, setReceiptTrx] = useState<Transaction | null>(null);
  const [voidTarget, setVoidTarget] = useState<Transaction | null>(null);
  const [voidReason, setVoidReason] = useState('');

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.transactions.filter((t) => {
      if (methodFilter !== 'all' && t.paymentMethod !== methodFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.receiptNo.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q) ||
        t.cashierName.toLowerCase().includes(q) ||
        t.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [data.transactions, search, methodFilter, statusFilter]);

  const summary = useMemo(() => {
    const completed = filteredTransactions.filter((t) => t.status === 'completed');
    return {
      count: completed.length,
      total: completed.reduce((s, t) => s + t.grandTotal, 0),
      profit: completed.reduce((s, t) => s + t.profit, 0),
      voidCount: filteredTransactions.filter((t) => t.status === 'void').length,
    };
  }, [filteredTransactions]);

  const handleConfirmVoid = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;
    voidTransaction(voidTarget.id, voidReason);
    if (selectedTrx?.id === voidTarget.id) {
      setSelectedTrx(null);
    }
    setVoidTarget(null);
    setVoidReason('');
  };

  const handleExportCsv = () => {
    downloadCsv(
      `transaksi-ekasir-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'No Struk',
        'Tanggal',
        'Pelanggan',
        'Kasir',
        'Metode Bayar',
        'Subtotal',
        'Diskon',
        'PPN',
        'Total',
        'Laba',
        'Status',
      ],
      filteredTransactions.map((t) => [
        t.receiptNo,
        formatDateTime(t.createdAt),
        t.customerName,
        t.cashierName,
        PAYMENT_METHOD_LABELS[t.paymentMethod],
        t.subtotal,
        t.itemDiscountTotal + t.orderDiscountAmount,
        t.taxAmount,
        t.grandTotal,
        t.profit,
        t.status === 'completed' ? 'Selesai' : 'Void',
      ])
    );
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-4 sm:p-6 pb-24 md:pb-8">
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Riwayat Transaksi</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau semua struk penjualan, cetak ulang nota, atau lakukan pembatalan (void/retur).
            </p>
          </div>
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Transaksi Berhasil</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{summary.count}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Total Nilai Penjualan</p>
            <p className="text-xl font-extrabold text-indigo-700 mt-1">
              {formatRupiah(summary.total)}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Estimasi Laba Kotor</p>
            <p className="text-xl font-extrabold text-emerald-700 mt-1">
              {formatRupiah(summary.profit)}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Transaksi Dibatalkan</p>
            <p className="text-2xl font-extrabold text-rose-600 mt-1">{summary.voidCount}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari no. struk, pelanggan, kasir, atau nama item..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as 'all' | PaymentMethod)}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
          >
            <option value="all">Semua Metode</option>
            {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABELS[m]}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'completed' | 'void')}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
          >
            <option value="all">Semua Status</option>
            <option value="completed">Selesai</option>
            <option value="void">Void / Batal</option>
          </select>
        </div>

        {/* Mobile Card List */}
        <div className="md:hidden space-y-2.5">
          {filteredTransactions.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-xs">
              <Receipt className="h-9 w-9 mx-auto mb-2 opacity-30" />
              Belum ada transaksi sesuai filter.
            </div>
          ) : (
            filteredTransactions.map((trx) => (
              <div
                key={trx.id}
                onClick={() => setSelectedTrx(trx)}
                className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 active:bg-slate-50 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold font-mono text-slate-900">
                      {trx.receiptNo}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {formatDateTime(trx.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      trx.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {trx.status === 'completed' ? 'Selesai' : 'Void'}
                  </span>
                </div>

                <p className="text-xs text-slate-600 line-clamp-1">
                  {trx.customerName} •{' '}
                  {trx.items.map((i) => `${i.name} (${i.quantity})`).join(', ')}
                </p>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold">
                    {PAYMENT_METHOD_LABELS[trx.paymentMethod]}
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-extrabold ${
                        trx.status === 'void'
                          ? 'line-through text-slate-400'
                          : 'text-slate-900'
                      }`}
                    >
                      {formatRupiah(trx.grandTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setReceiptTrx(trx);
                      }}
                      className="p-2 rounded-xl bg-indigo-50 text-indigo-600"
                      title="Cetak Struk"
                    >
                      <Printer className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Tablet & Desktop Table */}
        <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">No. Struk & Waktu</th>
                  <th className="py-3 px-3">Pelanggan</th>
                  <th className="py-3 px-3">Item</th>
                  <th className="py-3 px-3">Metode</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredTransactions.map((trx) => (
                  <tr key={trx.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-bold font-mono text-slate-900">{trx.receiptNo}</p>
                      <p className="text-[11px] text-slate-400">{formatDateTime(trx.createdAt)}</p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-800">{trx.customerName}</p>
                      <p className="text-[11px] text-slate-400">Kasir: {trx.cashierName}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      <p className="truncate max-w-[200px]">
                        {trx.items.map((i) => `${i.name} (${i.quantity})`).join(', ')}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {PAYMENT_METHOD_LABELS[trx.paymentMethod]}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <p
                        className={`font-extrabold ${
                          trx.status === 'void'
                            ? 'line-through text-slate-400'
                            : 'text-slate-900'
                        }`}
                      >
                        {formatRupiah(trx.grandTotal)}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          trx.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {trx.status === 'completed' ? 'Selesai' : 'Void'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setSelectedTrx(trx)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                          title="Detail Transaksi"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setReceiptTrx(trx)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                          title="Cetak Ulang Struk"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                        {trx.status === 'completed' && (
                          <button
                            onClick={() => {
                              setVoidTarget(trx);
                              setVoidReason('');
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Batalkan / Void Transaksi"
                          >
                            <Ban className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredTransactions.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <Receipt className="h-10 w-10 mx-auto mb-2 opacity-30" />
                      Belum ada transaksi sesuai filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Detail Modal */}
      {selectedTrx && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900 font-mono">
                  {selectedTrx.receiptNo}
                </h3>
                <p className="text-xs text-slate-500">{formatDateTime(selectedTrx.createdAt)}</p>
              </div>
              <button
                onClick={() => setSelectedTrx(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {selectedTrx.status === 'void' && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-rose-800">
                  <p className="font-bold">Transaksi Dibatalkan (Void)</p>
                  <p className="mt-0.5">Alasan: {selectedTrx.voidReason}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 bg-slate-50 rounded-xl p-3.5">
                <div>
                  <p className="text-slate-400">Pelanggan</p>
                  <p className="font-bold text-slate-900">{selectedTrx.customerName}</p>
                </div>
                <div>
                  <p className="text-slate-400">Kasir</p>
                  <p className="font-bold text-slate-900">{selectedTrx.cashierName}</p>
                </div>
                <div>
                  <p className="text-slate-400">Metode Bayar</p>
                  <p className="font-bold text-slate-900">
                    {PAYMENT_METHOD_LABELS[selectedTrx.paymentMethod]}
                    {selectedTrx.paymentReference ? ` (${selectedTrx.paymentReference})` : ''}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Estimasi Laba</p>
                  <p className="font-bold text-emerald-700">{formatRupiah(selectedTrx.profit)}</p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {selectedTrx.items.map((item, idx) => (
                  <div key={idx} className="p-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">{item.name}</p>
                      <p className="text-slate-500">
                        {item.quantity} {item.unit} x {formatRupiah(item.price)}
                        {item.discountAmount > 0 &&
                          ` (Diskon -${formatRupiah(item.discountAmount)})`}
                      </p>
                      {item.note && <p className="italic text-slate-400">Cat: {item.note}</p>}
                    </div>
                    <span className="font-bold text-slate-900">
                      {formatRupiah(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-200">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatRupiah(selectedTrx.subtotal)}</span>
                </div>
                {selectedTrx.itemDiscountTotal + selectedTrx.orderDiscountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Total Diskon</span>
                    <span>
                      -
                      {formatRupiah(
                        selectedTrx.itemDiscountTotal + selectedTrx.orderDiscountAmount
                      )}
                    </span>
                  </div>
                )}
                {selectedTrx.taxAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>PPN ({selectedTrx.taxRate}%)</span>
                    <span>{formatRupiah(selectedTrx.taxAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1">
                  <span>Grand Total</span>
                  <span>{formatRupiah(selectedTrx.grandTotal)}</span>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-between gap-2">
              {selectedTrx.status === 'completed' ? (
                <button
                  onClick={() => {
                    setVoidTarget(selectedTrx);
                    setVoidReason('');
                  }}
                  className="px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold"
                >
                  Void / Retur
                </button>
              ) : (
                <div />
              )}
              <button
                onClick={() => setReceiptTrx(selectedTrx)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                <Printer className="h-4 w-4" />
                Cetak Struk
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Void Confirmation Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmVoid}
            className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-rose-700">Batalkan Transaksi (Void)?</h3>
            <p className="text-xs text-slate-600">
              Transaksi <span className="font-bold font-mono">{voidTarget.receiptNo}</span> senilai{' '}
              <span className="font-bold">{formatRupiah(voidTarget.grandTotal)}</span> akan
              dibatalkan dan stok produk otomatis dikembalikan.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alasan Pembatalan *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Contoh: Salah input item, pelanggan batal"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Kembali
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Konfirmasi Void
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Receipt Reprint Modal */}
      <ReceiptModal transaction={receiptTrx} onClose={() => setReceiptTrx(null)} />
    </div>
  );
}
