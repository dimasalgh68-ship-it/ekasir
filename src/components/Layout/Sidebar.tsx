import {
  BarChart3,
  Clock,
  Grid2x2,
  LogOut,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  Store,
  Users,
  Wallet,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { usePos } from '../../context/PosContext';
import type { NavTab } from '../../types/pos';

const TAB_TITLES: Record<NavTab, string> = {
  pos: 'Kasir (POS)',
  transactions: 'Riwayat Transaksi',
  inventory: 'Produk & Stok',
  customers: 'Pelanggan & Member',
  shifts: 'Shift & Arus Kas',
  reports: 'Laporan & Analitik',
  settings: 'Pengaturan',
  order: 'Pesan Online',
};

export function Sidebar() {
  const {
    data,
    activeTab,
    setActiveTab,
    activeCashier,
    activeShift,
    lowStockProducts,
    switchCashier,
    logout,
  } = usePos();
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [showCashierMenu, setShowCashierMenu] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [pinPromptUser, setPinPromptUser] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');

  const navItems: {
    id: NavTab;
    label: string;
    icon: typeof ShoppingBag;
    badge?: number;
    badgeTone?: 'amber' | 'indigo';
  }[] = [
    {
      id: 'pos',
      label: 'Kasir (POS)',
      icon: ShoppingBag,
      badge: data.heldOrders.length > 0 ? data.heldOrders.length : undefined,
      badgeTone: 'indigo',
    },

    { id: 'transactions', label: 'Riwayat Transaksi', icon: Receipt },
    {
      id: 'inventory',
      label: 'Produk & Stok',
      icon: Package,
      badge: lowStockProducts.length > 0 ? lowStockProducts.length : undefined,
      badgeTone: 'amber',
    },
    { id: 'customers', label: 'Pelanggan', icon: Users },
    { id: 'shifts', label: 'Shift & Kas', icon: Wallet },
    { id: 'reports', label: 'Laporan & Analitik', icon: BarChart3 },
    { id: 'settings', label: 'Pengaturan', icon: Settings },
  ];

  const handleSelectCashier = (cashierId: string) => {
    if (cashierId === activeCashier.id) {
      setShowCashierMenu(false);
      return;
    }
    const target = data.cashiers.find((c) => c.id === cashierId);
    if (target?.pin) {
      setPinPromptUser(cashierId);
      setPinInput('');
    } else {
      switchCashier(cashierId);
      setShowCashierMenu(false);
    }
  };

  const handleVerifyPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinPromptUser) return;
    if (switchCashier(pinPromptUser, pinInput)) {
      setPinPromptUser(null);
      setShowCashierMenu(false);
    }
  };

  const isMoreTabActive =
    activeTab === 'customers' || activeTab === 'shifts' || activeTab === 'settings' || activeTab === 'order';

  const mobilePrimaryTabs: {
    id: NavTab;
    label: string;
    icon: typeof ShoppingBag;
    badge?: number;
  }[] = [
    {
      id: 'pos',
      label: 'Kasir',
      icon: ShoppingBag,
      badge: data.heldOrders.length > 0 ? data.heldOrders.length : undefined,
    },
    { id: 'transactions', label: 'Transaksi', icon: Receipt },
    {
      id: 'inventory',
      label: 'Produk',
      icon: Package,
      badge: lowStockProducts.length > 0 ? lowStockProducts.length : undefined,
    },
    { id: 'reports', label: 'Laporan', icon: BarChart3 },
  ];

  return (
    <>
      {/* Mobile Native Top App Bar */}
      <header className="no-print md:hidden fixed top-0 inset-x-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 shadow-xs">
            <Store className="h-4 w-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900 leading-tight truncate">
              {TAB_TITLES[activeTab]}
            </p>
            <p className="text-[10px] font-medium text-slate-500 truncate">
              {data.settings.storeName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setActiveTab('shifts')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
              activeShift
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                activeShift ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span>{activeShift ? 'Shift Aktif' : 'Buka Shift'}</span>
          </button>

          <button
            onClick={() => setMoreSheetOpen(true)}
            className="h-8 w-8 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-extrabold text-[11px] flex items-center justify-center"
            title="Akun Kasir & Menu Lainnya"
          >
            {activeCashier.name.slice(0, 2).toUpperCase()}
          </button>
        </div>
      </header>

      {/* Tablet & Desktop Sidebar */}
      <aside
        className={`no-print hidden md:flex flex-col bg-slate-900 text-slate-100 border-r border-slate-800 transition-all duration-200 shrink-0 ${
          collapsed ? 'w-[74px]' : 'w-60'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 h-16 border-b border-slate-800">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 shadow-md shadow-indigo-950/50">
              <Store className="h-5 w-5 text-white" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="text-sm font-bold tracking-tight text-white truncate">eKasir POS</h1>
                <p className="text-[11px] text-slate-400 truncate">{data.settings.storeName}</p>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Shift Status Banner */}
        <div className="px-3 pt-3">
          <button
            onClick={() => setActiveTab('shifts')}
            className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors ${
              activeShift
                ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 hover:bg-emerald-500/15'
                : 'bg-amber-500/10 border border-amber-500/20 text-amber-300 hover:bg-amber-500/15'
            }`}
            title="Status Shift Kasir"
          >
            <Clock className="h-4 w-4 shrink-0" />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider">
                  {activeShift ? 'Shift Aktif' : 'Shift Belum Buka'}
                </p>
                <p className="text-[11px] opacity-80 truncate">
                  {activeShift ? activeShift.cashierName : 'Klik untuk buka kasir'}
                </p>
              </div>
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-2.5 py-3 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                title={collapsed ? item.label : undefined}
                className={`relative w-full min-h-[44px] flex items-center ${
                  collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                } py-2.5 rounded-xl text-sm font-medium transition-all active:scale-[0.98] ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-950/50'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span className="flex-1 text-left truncate">{item.label}</span>}
                {!collapsed && item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${
                      item.badgeTone === 'amber'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-white/20 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
                {collapsed && item.badge !== undefined && (
                  <span
                    className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full ${
                      item.badgeTone === 'amber' ? 'bg-amber-400' : 'bg-indigo-300'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Cashier Switcher Footer */}
        <div className="p-3 border-t border-slate-800 relative">
          <button
            onClick={() => setShowCashierMenu(!showCashierMenu)}
            className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 transition-colors text-left"
          >
            <div className="h-8 w-8 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-bold text-xs shrink-0">
              {activeCashier.name.slice(0, 2).toUpperCase()}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">{activeCashier.name}</p>
                <p className="text-[11px] text-slate-400 capitalize">
                  {activeCashier.role} • Ganti kasir
                </p>
              </div>
            )}
          </button>

          <button
            onClick={logout}
            className={`w-full mt-2 flex items-center ${collapsed ? 'justify-center px-2' : 'gap-2 px-3'} py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors`}
            title="Keluar"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Keluar</span>}
          </button>

          {showCashierMenu && (
            <div className="absolute bottom-24 left-3 right-3 bg-slate-800 border border-slate-700 rounded-xl shadow-xl p-2 z-30">
              <p className="px-2 py-1 text-[11px] font-semibold text-slate-400 uppercase">
                Pilih Kasir Aktif
              </p>
              <div className="space-y-1 mt-1">
                {data.cashiers
                  .filter((c) => c.isActive)
                  .map((c) => (
                    <button
                      key={c.id}
                      onClick={() => handleSelectCashier(c.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${
                        c.id === activeCashier.id
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      <span className="truncate">{c.name}</span>
                      {c.id === activeCashier.id && <UserCheck className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Bottom Navigation (5 clean tabs) */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe">
        <div className="grid grid-cols-5 h-16 px-1">
          {mobilePrimaryTabs.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setMoreSheetOpen(false);
                  setActiveTab(item.id);
                }}
                className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors active:scale-95 ${
                  isActive ? 'text-indigo-600' : 'text-slate-500'
                }`}
              >
                <div
                  className={`px-3 py-1 rounded-full transition-colors ${
                    isActive ? 'bg-indigo-50' : ''
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <span className="leading-none">{item.label}</span>
                {item.badge !== undefined && (
                  <span className="absolute top-1.5 right-3 h-4 min-w-4 px-1 rounded-full bg-indigo-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <button
            onClick={() => setMoreSheetOpen(true)}
            className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors active:scale-95 ${
              isMoreTabActive ? 'text-indigo-600' : 'text-slate-500'
            }`}
          >
            <div
              className={`px-3 py-1 rounded-full transition-colors ${
                isMoreTabActive ? 'bg-indigo-50' : ''
              }`}
            >
              <Grid2x2 className="h-5 w-5" />
            </div>
            <span className="leading-none">Lainnya</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Lainnya" Bottom Sheet */}
      {moreSheetOpen && (
        <div
          onClick={() => setMoreSheetOpen(false)}
          className="no-print md:hidden fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full rounded-t-3xl shadow-2xl p-5 pb-safe space-y-5 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Menu & Pengaturan</h3>
                <p className="text-xs text-slate-500">
                  Kasir aktif: {activeCashier.name}
                </p>
              </div>
              <button
                onClick={() => setMoreSheetOpen(false)}
                className="p-2 rounded-full bg-slate-100 text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: 'customers' as NavTab, label: 'Pelanggan', icon: Users },
                { id: 'shifts' as NavTab, label: 'Shift & Kas', icon: Wallet },
                { id: 'settings' as NavTab, label: 'Pengaturan', icon: Settings },
              ].map((m) => {
                const Icon = m.icon;
                const active = activeTab === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => {
                      setActiveTab(m.id);
                      setMoreSheetOpen(false);
                    }}
                    className={`flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border text-xs font-bold transition-all active:scale-95 ${
                      active
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <Icon className="h-6 w-6" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Ganti Kasir Aktif
              </p>
              <div className="space-y-1.5">
                {data.cashiers
                  .filter((c) => c.isActive)
                  .map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setMoreSheetOpen(false);
                        handleSelectCashier(c.id);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl border text-xs font-semibold ${
                        c.id === activeCashier.id
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <span>{c.name}</span>
                      {c.id === activeCashier.id && <UserCheck className="h-4 w-4" />}
                    </button>
                  ))}
              </div>
            </div>

            <button
              onClick={() => { setMoreSheetOpen(false); logout(); }}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-rose-200 text-rose-700 font-semibold text-sm"
            >
              <LogOut className="h-4 w-4" />
              Keluar
            </button>
          </div>
        </div>
      )}

      {/* PIN Modal */}
      {pinPromptUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleVerifyPin}
            className="bg-white rounded-2xl shadow-xl max-w-xs w-full p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">Masukkan PIN Kasir</h3>
            <p className="text-xs text-slate-500">
              Masukkan PIN untuk beralih ke akun{' '}
              <span className="font-semibold text-slate-800">
                {data.cashiers.find((c) => c.id === pinPromptUser)?.name}
              </span>
              . (Default: 1234 / 0000)
            </p>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN 4-6 digit"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center text-lg tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPinPromptUser(null)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Masuk
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
