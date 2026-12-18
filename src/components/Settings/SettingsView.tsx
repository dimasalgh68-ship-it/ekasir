import {
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { fetchKqrisAccount, type KqrisAccountData } from '../../services/kqris';
import type { CashierRole, CashierUser, StoreSettings } from '../../types/pos';
import { formatRupiah } from '../../utils/format';

export function SettingsView() {
  const {
    data,
    updateSettings,
    upsertCashier,
    deleteCashier,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
    showToast,
  } = usePos();

  const [form, setForm] = useState<StoreSettings>(data.settings);
  const [cashierModalOpen, setCashierModalOpen] = useState(false);
  const [editingCashier, setEditingCashier] = useState<CashierUser | null>(null);
  const [cName, setCName] = useState('');
  const [cRole, setCRole] = useState<CashierRole>('kasir');
  const [cPin, setCPin] = useState('');
  const [cActive, setCActive] = useState(true);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Karuhun QRIS state
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingKqris, setTestingKqris] = useState(false);
  const [kqrisAccount, setKqrisAccount] = useState<KqrisAccountData | null>(null);
  const [kqrisTestError, setKqrisTestError] = useState<string | null>(null);

  const handleTestKqrisConnection = async () => {
    if (!form.kqrisApiKey.trim()) {
      setKqrisTestError('Masukkan API Key (x-api-key) terlebih dahulu.');
      return;
    }
    setTestingKqris(true);
    setKqrisTestError(null);
    try {
      const account = await fetchKqrisAccount(form.kqrisBaseUrl, form.kqrisApiKey);
      setKqrisAccount(account);
      showToast({
        type: 'success',
        title: 'Koneksi Karuhun QRIS berhasil',
        description: `Terhubung ke ${account.first_name || account.username}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal terhubung ke Karuhun QRIS';
      setKqrisTestError(msg);
      setKqrisAccount(null);
      showToast({ type: 'error', title: 'Koneksi gagal', description: msg });
    } finally {
      setTestingKqris(false);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  const openCashierModal = (user?: CashierUser) => {
    setEditingCashier(user ?? null);
    setCName(user?.name ?? '');
    setCRole(user?.role ?? 'kasir');
    setCPin(user?.pin ?? '');
    setCActive(user?.isActive ?? true);
    setCashierModalOpen(true);
  };

  const handleSaveCashier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    upsertCashier({
      id: editingCashier?.id,
      name: cName.trim(),
      role: cRole,
      pin: cPin.trim(),
      isActive: cActive,
    });
    setCashierModalOpen(false);
  };

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ekasir-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast({ type: 'success', title: 'File backup JSON berhasil diunduh' });
  };

  const handleUploadBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importBackupJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-4 sm:p-6 pb-24 md:pb-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Pengaturan Toko & Sistem</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Atur identitas struk, tarif pajak PPN, akun staf kasir, serta backup database lokal.
          </p>
        </div>

        {/* Store Profile & Receipt Settings */}
        <form
          onSubmit={handleSaveSettings}
          className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
        >
          <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
            <Store className="h-5 w-5 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">Profil Toko, Pajak & Struk</h2>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nama Toko / Usaha *</label>
              <input
                type="text"
                required
                value={form.storeName}
                onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tagline</label>
              <input
                type="text"
                value={form.storeTagline}
                onChange={(e) => setForm({ ...form, storeTagline: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Alamat Lengkap</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nomor Telepon / WA</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-bold text-slate-800">Aktifkan Pajak (PPN)</span>
                <input
                  type="checkbox"
                  checked={form.taxEnabled}
                  onChange={(e) => setForm({ ...form, taxEnabled: e.target.checked })}
                  className="h-4 w-4 rounded text-indigo-600"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Tarif PPN (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    disabled={!form.taxEnabled}
                    value={form.taxRate}
                    onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Biaya Layanan Default
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.serviceChargeDefault}
                    onChange={(e) =>
                      setForm({ ...form, serviceChargeDefault: Number(e.target.value) || 0 })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Lebar Kertas Struk
                  </label>
                  <select
                    value={form.receiptWidth}
                    onChange={(e) =>
                      setForm({ ...form, receiptWidth: e.target.value as '58mm' | '80mm' })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
                  >
                    <option value="58mm">58mm (Thermal Mini)</option>
                    <option value="80mm">80mm (Thermal Standar)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    1 Poin per Belanja (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.pointsPerRupiah}
                    onChange={(e) =>
                      setForm({ ...form, pointsPerRupiah: Number(e.target.value) || 0 })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Pesan Footer Struk
              </label>
              <textarea
                rows={2}
                value={form.receiptFooter}
                onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          {/* Karuhun QRIS Gateway Settings */}
          <div className="px-6 py-4 border-t border-slate-200 bg-indigo-50/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <QrCode className="h-5 w-5 text-indigo-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Integrasi Karuhun QRIS Gateway (kqris.web.id)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Buat QRIS dinamis / bank transfer otomatis dengan verifikasi lunas real-time.
                </p>
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
              <input
                type="checkbox"
                checked={form.kqrisEnabled}
                onChange={(e) => setForm({ ...form, kqrisEnabled: e.target.checked })}
                className="h-4 w-4 rounded text-indigo-600"
              />
              Aktifkan Karuhun QRIS
            </label>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs border-t border-slate-100">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                API Key Merchant (x-api-key)
              </label>
              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={form.kqrisApiKey}
                    onChange={(e) => setForm({ ...form, kqrisApiKey: e.target.value })}
                    placeholder="sk_live_..."
                    className="w-full rounded-xl border border-slate-300 pl-3.5 pr-9 py-2 text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    title={showApiKey ? 'Sembunyikan' : 'Tampilkan'}
                  >
                    {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <button
                  type="button"
                  disabled={testingKqris}
                  onClick={handleTestKqrisConnection}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                >
                  {testingKqris ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Uji & Muat Akun
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Base URL API</label>
              <input
                type="url"
                value={form.kqrisBaseUrl}
                onChange={(e) => setForm({ ...form, kqrisBaseUrl: e.target.value })}
                placeholder="https://kqris.web.id"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Provider Default (provider_selector)
              </label>
              {kqrisAccount && kqrisAccount.providers.length > 0 ? (
                <select
                  value={form.kqrisDefaultProvider}
                  onChange={(e) => setForm({ ...form, kqrisDefaultProvider: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium"
                >
                  <option value="">
                    Akun Aktif Default ({kqrisAccount.active_provider_selector || 'otomatis'})
                  </option>
                  {kqrisAccount.providers.map((p) => (
                    <option key={`${p.id}_${p.provider_selector}`} value={p.provider_selector}>
                      {p.provider_selector} — {p.merchant_name || p.provider} ({p.status})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={form.kqrisDefaultProvider}
                  onChange={(e) => setForm({ ...form, kqrisDefaultProvider: e.target.value })}
                  placeholder="Kosongkan untuk akun aktif (mis: gopay:default)"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono"
                />
              )}
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.kqrisAutoPoll}
                  onChange={(e) => setForm({ ...form, kqrisAutoPoll: e.target.checked })}
                  className="h-4 w-4 rounded text-indigo-600"
                />
                <span className="font-semibold text-slate-700">
                  Auto-polling cek status lunas otomatis setiap 3 detik saat checkout
                </span>
              </label>
            </div>

            {kqrisTestError && (
              <div className="md:col-span-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-rose-700 font-medium">
                {kqrisTestError}
              </div>
            )}

            {kqrisAccount && (
              <div className="md:col-span-2 rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-900 font-bold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>
                      Terhubung: {kqrisAccount.first_name || kqrisAccount.username}
                      {kqrisAccount.username ? ` (@${kqrisAccount.username})` : ''}
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-200/70 text-emerald-900 font-bold text-[11px]">
                    Saldo: {formatRupiah(kqrisAccount.balance)} • Biaya QRIS:{' '}
                    {kqrisAccount.subscription_active
                      ? 'Gratis (Langganan Aktif)'
                      : formatRupiah(kqrisAccount.qris_creation_fee)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {kqrisAccount.providers.map((p) => (
                    <span
                      key={`${p.id}_${p.provider_selector}`}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                        p.active
                          ? 'bg-white border-emerald-300 text-emerald-800'
                          : 'bg-white/70 border-slate-200 text-slate-600'
                      }`}
                    >
                      {p.provider_selector}
                      {p.merchant_name ? ` • ${p.merchant_name}` : ''}
                      {p.merchant_city ? ` (${p.merchant_city})` : ''} — {p.status}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm"
            >
              <Save className="h-4 w-4" />
              Simpan Pengaturan
            </button>
          </div>
        </form>

        {/* Staff / Cashier Accounts */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">Manajemen Akun Kasir & PIN</h2>
            </div>
            <button
              onClick={() => openCashierModal()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold"
            >
              <Plus className="h-4 w-4" />
              Tambah Kasir
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {data.cashiers.map((c) => (
              <div key={c.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">{c.name}</p>
                  <p className="text-xs text-slate-500 capitalize">
                    Peran: {c.role} • PIN: {c.pin ? '••••' : 'Tanpa PIN'} •{' '}
                    {c.isActive ? 'Aktif' : 'Nonaktif'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openCashierModal(c)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => deleteCashier(c.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Backup & Restore */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
            <Database className="h-5 w-5 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">Backup, Restore & Reset Data</h2>
          </div>

          <div className="p-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-slate-600 max-w-lg leading-relaxed">
              Semua data transaksi, produk, pelanggan, dan shift tersimpan otomatis di browser
              (LocalStorage). Unduh backup JSON secara berkala agar data tetap aman.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleDownloadBackup}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
              >
                <Download className="h-4 w-4 text-indigo-600" />
                Download Backup (.json)
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleUploadBackup}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
              >
                <Upload className="h-4 w-4 text-emerald-600" />
                Restore JSON
              </button>

              <button
                onClick={() => setResetConfirmOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700"
              >
                <RotateCcw className="h-4 w-4" />
                Reset Data Demo
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Cashier Modal */}
      {cashierModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCashier}
            className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingCashier ? 'Edit Akun Kasir' : 'Tambah Akun Kasir'}
              </h3>
              <button
                type="button"
                onClick={() => setCashierModalOpen(false)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Kasir *</label>
                <input
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Peran</label>
                <select
                  value={cRole}
                  onChange={(e) => setCRole(e.target.value as CashierRole)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="kasir">Kasir</option>
                  <option value="admin">Admin / Owner</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  PIN Akses (Opsional)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cPin}
                  onChange={(e) => setCPin(e.target.value)}
                  placeholder="Kosongkan jika tanpa PIN"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={cActive}
                  onChange={(e) => setCActive(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                <span className="font-semibold text-slate-700">Akun Aktif</span>
              </label>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCashierModalOpen(false)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Demo Confirm Modal */}
      {resetConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 space-y-4">
            <h3 className="text-base font-bold text-rose-700">Reset Semua Data?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Semua produk, transaksi, pelanggan, dan shift yang Anda buat akan dikembalikan ke
              data demo awal. Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setResetConfirmOpen(false)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  resetDemoData();
                  setForm(data.settings);
                  setResetConfirmOpen(false);
                }}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Ya, Reset Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
