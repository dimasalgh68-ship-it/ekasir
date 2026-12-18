import {
  BarChart3,
  Download,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { usePos } from '../../context/PosContext';
import type { PaymentMethod } from '../../types/pos';
import {
  downloadCsv,
  formatRupiah,
  getLocalDateKey,
  PAYMENT_METHOD_LABELS,
} from '../../utils/format';
import { IconGlyph } from '../Common/IconGlyph';

type RangeFilter = 'today' | '7d' | '30d' | 'all';

export function ReportsView() {
  const { data } = usePos();
  const [range, setRange] = useState<RangeFilter>('7d');
  const [nowTimestamp] = useState(() => Date.now());

  const filteredCompleted = useMemo(() => {
    const now = new Date(nowTimestamp);
    const todayKey = getLocalDateKey(now.toISOString());

    return data.transactions.filter((t) => {
      if (t.status !== 'completed') return false;
      if (range === 'all') return true;
      const trxDate = new Date(t.createdAt);
      if (range === 'today') {
        return getLocalDateKey(t.createdAt) === todayKey;
      }
      const days = range === '7d' ? 7 : 30;
      const cutoff = new Date(now.getTime() - days * 24 * 3600 * 1000);
      return trxDate >= cutoff;
    });
  }, [data.transactions, range, nowTimestamp]);

  const kpi = useMemo(() => {
    const revenue = filteredCompleted.reduce((s, t) => s + t.grandTotal, 0);
    const profit = filteredCompleted.reduce((s, t) => s + t.profit, 0);
    const count = filteredCompleted.length;
    const avgBasket = count > 0 ? Math.round(revenue / count) : 0;
    const totalItemsSold = filteredCompleted.reduce(
      (s, t) => s + t.items.reduce((is, i) => is + i.quantity, 0),
      0
    );
    return { revenue, profit, count, avgBasket, totalItemsSold };
  }, [filteredCompleted]);

  // Daily Chart Data (last 7 days or grouped by date in range)
  const dailySeries = useMemo(() => {
    const map = new Map<string, { label: string; revenue: number; profit: number; count: number }>();

    const daysCount = range === 'today' ? 1 : range === '7d' ? 7 : 14;
    const now = new Date(nowTimestamp);
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 3600 * 1000);
      const key = getLocalDateKey(d.toISOString());
      const label = new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
      }).format(d);
      map.set(key, { label, revenue: 0, profit: 0, count: 0 });
    }

    filteredCompleted.forEach((t) => {
      const key = getLocalDateKey(t.createdAt);
      const existing = map.get(key);
      if (existing) {
        existing.revenue += t.grandTotal;
        existing.profit += t.profit;
        existing.count += 1;
      } else if (range === 'all' || range === '30d') {
        const label = new Intl.DateTimeFormat('id-ID', {
          day: '2-digit',
          month: 'short',
        }).format(new Date(t.createdAt));
        map.set(key, {
          label,
          revenue: t.grandTotal,
          profit: t.profit,
          count: 1,
        });
      }
    });

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);
  }, [filteredCompleted, range, nowTimestamp]);

  const maxDailyRevenue = Math.max(1, ...dailySeries.map((d) => d.revenue));

  // Payment breakdown
  const paymentBreakdown = useMemo(() => {
    const map: Record<PaymentMethod, { count: number; total: number }> = {
      tunai: { count: 0, total: 0 },
      qris: { count: 0, total: 0 },
      debit: { count: 0, total: 0 },
      transfer: { count: 0, total: 0 },
      ewallet: { count: 0, total: 0 },
    };
    filteredCompleted.forEach((t) => {
      map[t.paymentMethod].count += 1;
      map[t.paymentMethod].total += t.grandTotal;
    });
    return (Object.keys(map) as PaymentMethod[])
      .map((method) => ({
        method,
        label: PAYMENT_METHOD_LABELS[method],
        ...map[method],
        pct: kpi.revenue > 0 ? Math.round((map[method].total / kpi.revenue) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredCompleted, kpi.revenue]);

  // Top Products
  const topProducts = useMemo(() => {
    const map = new Map<
      string,
      { name: string; sku: string; qty: number; revenue: number; profit: number }
    >();
    filteredCompleted.forEach((t) => {
      t.items.forEach((i) => {
        const cur = map.get(i.productId) ?? {
          name: i.name,
          sku: i.sku,
          qty: 0,
          revenue: 0,
          profit: 0,
        };
        cur.qty += i.quantity;
        cur.revenue += i.lineTotal;
        cur.profit += i.lineTotal - i.costPrice * i.quantity;
        map.set(i.productId, cur);
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);
  }, [filteredCompleted]);

  // Category Breakdown
  const categoryBreakdown = useMemo(() => {
    const prodCatMap: Record<string, string> = {};
    data.products.forEach((p) => {
      prodCatMap[p.id] = p.categoryId;
    });
    const catMap: Record<string, { name: string; icon: string; color: string; revenue: number }> =
      {};
    data.categories.forEach((c) => {
      catMap[c.id] = { name: c.name, icon: c.icon, color: c.color, revenue: 0 };
    });

    filteredCompleted.forEach((t) => {
      t.items.forEach((i) => {
        const catId = prodCatMap[i.productId];
        if (catId && catMap[catId]) {
          catMap[catId].revenue += i.lineTotal;
        }
      });
    });

    return Object.values(catMap).sort((a, b) => b.revenue - a.revenue);
  }, [filteredCompleted, data.products, data.categories]);

  const handleExportReport = () => {
    downloadCsv(
      `laporan-penjualan-${range}-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Tanggal', 'Jumlah Transaksi', 'Omzet (Rp)', 'Laba Kotor (Rp)'],
      dailySeries.map((d) => [d.label, d.count, d.revenue, d.profit])
    );
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-4 sm:p-6 pb-24 md:pb-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header & Range Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Laporan & Analitik</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau performa omzet, laba kotor, metode pembayaran, dan produk paling laris.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl bg-white border border-slate-200 p-1">
              {(
                [
                  { id: 'today', label: 'Hari Ini' },
                  { id: '7d', label: '7 Hari' },
                  { id: '30d', label: '30 Hari' },
                  { id: 'all', label: 'Semua' },
                ] as { id: RangeFilter; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setRange(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    range === opt.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              onClick={handleExportReport}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">Total Omzet</p>
              <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-2">
              {formatRupiah(kpi.revenue)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">{kpi.count} transaksi selesai</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">Estimasi Laba Kotor</p>
              <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-emerald-700 mt-2">
              {formatRupiah(kpi.profit)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Margin{' '}
              {kpi.revenue > 0 ? Math.round((kpi.profit / kpi.revenue) * 100) : 0}% dari omzet
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">Rata-Rata Transaksi</p>
              <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <BarChart3 className="h-5 w-5" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-2">
              {formatRupiah(kpi.avgBasket)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Average Order Value (AOV)</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">Total Item Terjual</p>
              <div className="h-9 w-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <ShoppingBag className="h-5 w-5" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-2">{kpi.totalItemsSold}</p>
            <p className="text-[11px] text-slate-400 mt-1">Unit produk keluar</p>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Daily Revenue Bar Chart */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Tren Omzet Harian</h2>
                <p className="text-xs text-slate-500">Perbandingan omzet & laba per hari</p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-xs bg-indigo-600" /> Omzet
                </span>
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" /> Laba
                </span>
              </div>
            </div>

            {dailySeries.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-xs text-slate-400">
                Belum ada data transaksi pada rentang ini.
              </div>
            ) : (
              <div className="h-60 flex items-end gap-2 sm:gap-3 pt-6 pb-2 border-b border-slate-100 overflow-x-auto">
                {dailySeries.map((day, idx) => {
                  const revHeight = Math.max(4, Math.round((day.revenue / maxDailyRevenue) * 165));
                  const profHeight = Math.max(
                    day.profit > 0 ? 4 : 0,
                    Math.round((day.profit / maxDailyRevenue) * 165)
                  );
                  return (
                    <div
                      key={idx}
                      className="flex-1 min-w-[42px] flex flex-col items-center group"
                      title={`${day.label}: Omzet ${formatRupiah(day.revenue)} | Laba ${formatRupiah(
                        day.profit
                      )} (${day.count} trx)`}
                    >
                      <div className="w-full flex items-end justify-center gap-1 h-[175px]">
                        <div
                          className="w-3.5 sm:w-5 rounded-t-md bg-indigo-600 group-hover:bg-indigo-700 transition-all"
                          style={{ height: `${day.revenue > 0 ? revHeight : 2}px` }}
                        />
                        <div
                          className="w-3.5 sm:w-5 rounded-t-md bg-emerald-500 group-hover:bg-emerald-600 transition-all"
                          style={{ height: `${profHeight}px` }}
                        />
                      </div>
                      <span className="text-[10px] font-medium text-slate-500 mt-2 whitespace-nowrap">
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Payment Method Breakdown */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col">
            <h2 className="text-sm font-bold text-slate-900">Metode Pembayaran</h2>
            <p className="text-xs text-slate-500 mb-4">Distribusi omzet per kanal bayar</p>

            <div className="space-y-3.5 flex-1">
              {paymentBreakdown.map((item) => (
                <div key={item.method} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {item.label}{' '}
                      <span className="text-slate-400 font-normal">({item.count}x)</span>
                    </span>
                    <span className="font-bold text-slate-900">{formatRupiah(item.total)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Tables: Top Products & Category Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">Produk Terlaris</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-2.5 px-4">Produk</th>
                    <th className="py-2.5 px-3 text-right">Terjual</th>
                    <th className="py-2.5 px-3 text-right">Omzet</th>
                    <th className="py-2.5 px-4 text-right">Laba</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topProducts.map((p, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">{p.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{p.sku}</p>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-slate-700">{p.qty}</td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900">
                        {formatRupiah(p.revenue)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-600">
                        {formatRupiah(p.profit)}
                      </td>
                    </tr>
                  ))}
                  {topProducts.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400">
                        Belum ada data penjualan produk.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Penjualan per Kategori</h2>
            <div className="space-y-3">
              {categoryBreakdown.map((c, idx) => {
                const totalCatRev = Math.max(
                  1,
                  categoryBreakdown.reduce((s, item) => s + item.revenue, 0)
                );
                const pct = Math.round((c.revenue / totalCatRev) * 100);
                return (
                  <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="flex items-center gap-2 font-bold text-slate-800">
                        <IconGlyph iconKey={c.icon} className="h-3.5 w-3.5" color={c.color} />
                        <span>{c.name}</span>
                      </span>
                      <span className="font-extrabold text-slate-900">
                        {formatRupiah(c.revenue)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: c.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
