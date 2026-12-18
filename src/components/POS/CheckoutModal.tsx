import {
  Banknote,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Landmark,
  Loader2,
  QrCode,
  RefreshCw,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePos } from '../../context/PosContext';
import {
  checkKqrisPayment,
  createKqrisTransaction,
  fetchKqrisAccount,
  type KqrisCreatedTransactionData,
  type KqrisPaidTransactionDetail,
  type KqrisProviderInfo,
} from '../../services/kqris';
import type { PaymentMethod, Transaction } from '../../types/pos';
import { formatRupiah, generateId } from '../../utils/format';

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (trx: Transaction) => void;
}

const QUICK_CASH_AMOUNTS = [10000, 20000, 50000, 100000, 150000, 200000];

export function CheckoutModal({ open, onClose, onSuccess }: CheckoutModalProps) {
  const { cartTotals, completeCheckout, orderNote, data, selectedCustomerId, showToast, setActiveTab } =
    usePos();
  const { settings } = data;
  const grandTotal = cartTotals.grandTotal;

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tunai');
  const [cashInput, setCashInput] = useState<string>(String(grandTotal));
  const [reference, setReference] = useState<string>('');
  const [note, setNote] = useState<string>(orderNote);
  const [useKqrisGateway, setUseKqrisGateway] = useState<boolean>(
    settings.kqrisEnabled && settings.kqrisApiKey.trim().length > 0
  );

  // Karuhun QRIS live state
  const [providers, setProviders] = useState<KqrisProviderInfo[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>(
    settings.kqrisDefaultProvider || ''
  );
  const [kqrisLoading, setKqrisLoading] = useState(false);
  const [kqrisError, setKqrisError] = useState<string | null>(null);
  const [kqrisInvoice, setKqrisInvoice] = useState<KqrisCreatedTransactionData | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [paidInfo, setPaidInfo] = useState<KqrisPaidTransactionDetail | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const idempotencyKeyRef = useRef<string>(generateId('idem'));
  const finalizedRef = useRef<boolean>(false);

  const isKqrisReady = settings.kqrisEnabled && settings.kqrisApiKey.trim().length > 0;
  const supportsKqrisMethod = paymentMethod === 'qris' || paymentMethod === 'transfer';

  // Fetch available providers once when modal opens and Karuhun QRIS is enabled
  useEffect(() => {
    if (!open || !isKqrisReady) return;
    let cancelled = false;
    fetchKqrisAccount(settings.kqrisBaseUrl, settings.kqrisApiKey)
      .then((acc) => {
        if (!cancelled) {
          setProviders(acc.providers ?? []);
        }
      })
      .catch(() => {
        // Silent fallback: cashier can still create with active/default provider
      });
    return () => {
      cancelled = true;
    };
  }, [open, isKqrisReady, settings.kqrisBaseUrl, settings.kqrisApiKey]);

  // Countdown timer for active invoice
  useEffect(() => {
    if (!kqrisInvoice || paidInfo) return;
    const updateRemaining = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(kqrisInvoice.expires_at).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    updateRemaining();
    const timer = setInterval(updateRemaining, 1000);
    return () => clearInterval(timer);
  }, [kqrisInvoice, paidInfo]);

  const handleFinalizePaidInvoice = useCallback(
    (invoice: KqrisCreatedTransactionData, txDetail?: KqrisPaidTransactionDetail) => {
      if (finalizedRef.current) return;
      finalizedRef.current = true;
      const refText = txDetail?.transactionId || invoice.token;
      const trx = completeCheckout({
        paymentMethod,
        amountPaid: grandTotal,
        paymentReference: refText,
        note: note
          ? `${note} (Karuhun: ${invoice.provider_selector || invoice.provider})`
          : `Karuhun ${invoice.provider_selector || invoice.provider}`,
      });
      if (trx) {
        onClose();
        onSuccess(trx);
      }
    },
    [completeCheckout, paymentMethod, grandTotal, note, onClose, onSuccess]
  );

  const handleCheckPaymentOnce = useCallback(async () => {
    if (!kqrisInvoice || paidInfo || checkingStatus) return;
    setCheckingStatus(true);
    try {
      const res = await checkKqrisPayment(
        settings.kqrisBaseUrl,
        settings.kqrisApiKey,
        kqrisInvoice.token,
        kqrisInvoice.provider_selector
      );
      if (res.paid) {
        const detail: KqrisPaidTransactionDetail = res.transaction ?? {
          transactionId: kqrisInvoice.token,
          amount: kqrisInvoice.amount,
          status: res.status || 'success',
          provider: kqrisInvoice.provider,
          provider_selector: kqrisInvoice.provider_selector,
        };
        setPaidInfo(detail);
        showToast({
          type: 'success',
          title: 'Pembayaran QRIS Lunas!',
          description: `Terverifikasi otomatis (${detail.transactionId})`,
        });
        setTimeout(() => {
          handleFinalizePaidInvoice(kqrisInvoice, detail);
        }, 700);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal cek status pembayaran';
      setKqrisError(msg);
    } finally {
      setCheckingStatus(false);
    }
  }, [
    kqrisInvoice,
    paidInfo,
    checkingStatus,
    settings.kqrisBaseUrl,
    settings.kqrisApiKey,
    showToast,
    handleFinalizePaidInvoice,
  ]);

  // Auto-polling every 3.5s while invoice is active & unpaid
  useEffect(() => {
    if (!open || !kqrisInvoice || paidInfo || !settings.kqrisAutoPoll || secondsLeft <= 0) {
      return;
    }
    const interval = setInterval(() => {
      void handleCheckPaymentOnce();
    }, 3500);
    return () => clearInterval(interval);
  }, [open, kqrisInvoice, paidInfo, settings.kqrisAutoPoll, secondsLeft, handleCheckPaymentOnce]);

  if (!open) return null;

  const numericCash = Number(cashInput.replace(/[^0-9]/g, '')) || 0;
  const changeAmount = paymentMethod === 'tunai' ? numericCash - grandTotal : 0;
  const isCashSufficient = paymentMethod !== 'tunai' || numericCash >= grandTotal;

  const customer = selectedCustomerId
    ? data.customers.find((c) => c.id === selectedCustomerId)
    : null;

  const paymentOptions: { id: PaymentMethod; label: string; icon: typeof Banknote }[] = [
    { id: 'tunai', label: 'Tunai', icon: Banknote },
    { id: 'qris', label: 'QRIS', icon: QrCode },
    { id: 'debit', label: 'Kartu EDC', icon: CreditCard },
    { id: 'transfer', label: 'Transfer', icon: Landmark },
    { id: 'ewallet', label: 'E-Wallet', icon: Smartphone },
  ];

  const handleSelectMethod = (method: PaymentMethod) => {
    setPaymentMethod(method);
    setKqrisError(null);
    if (method !== 'qris' && method !== 'transfer') {
      setKqrisInvoice(null);
      setPaidInfo(null);
    }
  };

  const handleCreateKqrisInvoice = async () => {
    if (grandTotal <= 0) {
      setKqrisError('Nominal tagihan harus lebih dari Rp 0.');
      return;
    }
    setKqrisLoading(true);
    setKqrisError(null);
    setPaidInfo(null);
    finalizedRef.current = false;

    try {
      const targetAmount = Math.round(grandTotal);
      const itemizedProducts = cartTotals.computedItems.map((item) => {
        const qty = Math.max(1, item.quantity);
        const lineTotal = Math.round(item.lineTotal);
        if (lineTotal % qty === 0 && lineTotal > 0) {
          return {
            name: item.name,
            price: lineTotal / qty,
            qty,
          };
        }
        return {
          name: qty > 1 ? `${item.name} (${qty} ${item.unit})` : item.name,
          price: lineTotal,
          qty: 1,
        };
      });

      if (cartTotals.taxAmount > 0) {
        itemizedProducts.push({
          name: `PPN (${settings.taxRate}%)`,
          price: Math.round(cartTotals.taxAmount),
          qty: 1,
        });
      }

      if (cartTotals.serviceCharge > 0) {
        itemizedProducts.push({
          name: 'Biaya Layanan',
          price: Math.round(cartTotals.serviceCharge),
          qty: 1,
        });
      }

      const itemizedSum = itemizedProducts.reduce((sum, p) => sum + p.price * p.qty, 0);
      const hasPositivePrices = itemizedProducts.every((p) => p.price > 0);

      const finalProducts =
        itemizedSum === targetAmount && hasPositivePrices
          ? itemizedProducts
          : [
              {
                name: `Pembelian ${cartTotals.computedItems.length} item (setelah diskon)`,
                price: targetAmount,
                qty: 1,
              },
            ];

      const created = await createKqrisTransaction(
        settings.kqrisBaseUrl,
        settings.kqrisApiKey,
        {
          amount: targetAmount,
          description: `${settings.storeName} — ${cartTotals.computedItems.length} item`,
          products: finalProducts,
          provider: selectedProvider || undefined,
        },
        idempotencyKeyRef.current
      );
      setKqrisInvoice(created);
      setReference(created.token);
      setSecondsLeft(created.expires_in_seconds || 900);
      showToast({
        type: 'info',
        title:
          created.payment_type === 'bank_transfer'
            ? 'Tagihan Transfer Bank dibuat'
            : 'QRIS Dinamis siap dipindai',
        description: `Nominal: ${formatRupiah(created.amount)}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat tagihan Karuhun QRIS';
      setKqrisError(msg);
      showToast({ type: 'error', title: 'Gagal membuat QRIS', description: msg });
    } finally {
      setKqrisLoading(false);
    }
  };

  const handleResetKqrisInvoice = () => {
    idempotencyKeyRef.current = generateId('idem');
    setKqrisInvoice(null);
    setPaidInfo(null);
    setKqrisError(null);
    setReference('');
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast({ type: 'success', title: `${label} disalin` });
    } catch {
      showToast({ type: 'error', title: `Gagal menyalin ${label}` });
    }
  };

  const handleConfirmManual = () => {
    if (!isCashSufficient) return;
    const trx = completeCheckout({
      paymentMethod,
      amountPaid: paymentMethod === 'tunai' ? numericCash : grandTotal,
      paymentReference: reference || kqrisInvoice?.token || '',
      note,
    });
    if (trx) {
      onClose();
      onSuccess(trx);
    }
  };

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[92dvh] pb-safe sm:pb-0">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Pembayaran</h2>
            <p className="text-xs text-slate-500">
              Pelanggan: {customer ? customer.name : 'Pelanggan Umum'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Total Tagihan Banner */}
          <div className="rounded-2xl bg-indigo-50 border border-indigo-100 p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-indigo-700">Total Tagihan</p>
              <p className="text-2xl font-extrabold text-indigo-950 mt-0.5">
                {formatRupiah(grandTotal)}
              </p>
            </div>
            <div className="text-right text-xs text-indigo-700 space-y-0.5">
              <p>{cartTotals.computedItems.length} jenis produk</p>
              {cartTotals.taxAmount > 0 && <p>Termasuk PPN {formatRupiah(cartTotals.taxAmount)}</p>}
            </div>
          </div>

          {/* Metode Pembayaran */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Metode Pembayaran
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {paymentOptions.map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectMethod(opt.id)}
                    className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs font-semibold transition-all ${
                      active
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tunai Input & Quick Amounts */}
          {paymentMethod === 'tunai' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Uang Diterima (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={cashInput}
                  onChange={(e) => setCashInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-lg font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  autoFocus
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCashInput(String(grandTotal))}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                >
                  Uang Pas ({formatRupiah(grandTotal)})
                </button>
                {QUICK_CASH_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashInput(String(amt))}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                  >
                    {formatRupiah(amt)}
                  </button>
                ))}
              </div>

              <div
                className={`rounded-xl p-3.5 flex items-center justify-between border ${
                  isCashSufficient
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <span className="text-sm font-medium">
                  {isCashSufficient ? 'Kembalian' : 'Kurang Bayar'}
                </span>
                <span className="text-lg font-extrabold">
                  {formatRupiah(Math.abs(changeAmount))}
                </span>
              </div>
            </div>
          )}

          {/* Mode Selector for QRIS / Transfer when Karuhun QRIS is configured */}
          {supportsKqrisMethod && isKqrisReady && (
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setUseKqrisGateway(true)}
                className={`flex-1 py-2 px-3 rounded-lg transition-colors ${
                  useKqrisGateway
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Karuhun QRIS Otomatis
              </button>
              <button
                type="button"
                onClick={() => {
                  setUseKqrisGateway(false);
                  handleResetKqrisInvoice();
                }}
                className={`flex-1 py-2 px-3 rounded-lg transition-colors ${
                  !useKqrisGateway
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Manual (Tanpa Kode Unik)
              </button>
            </div>
          )}

          {/* Karuhun QRIS / Bank Transfer Dynamic Section */}
          {supportsKqrisMethod && isKqrisReady && useKqrisGateway && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  <span className="text-xs font-bold text-indigo-950">
                    Karuhun QRIS Dinamis
                  </span>
                </div>
                {kqrisInvoice && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-[11px] font-bold text-indigo-700">
                    <Clock className="h-3 w-3" />
                    {secondsLeft > 0 ? formatCountdown(secondsLeft) : 'Kedaluwarsa'}
                  </span>
                )}
              </div>

              {!kqrisInvoice ? (
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Akun Provider Pembayaran
                    </label>
                    {providers.length > 0 ? (
                      <select
                        value={selectedProvider}
                        onChange={(e) => setSelectedProvider(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
                      >
                        <option value="">Gunakan Akun Aktif Default</option>
                        {providers.map((p) => (
                          <option key={`${p.id}_${p.provider_selector}`} value={p.provider_selector}>
                            {p.provider_selector} — {p.merchant_name || p.provider}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={selectedProvider}
                        onChange={(e) => setSelectedProvider(e.target.value)}
                        placeholder="Kosongkan untuk akun aktif (mis: gopay:default)"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                      />
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={kqrisLoading}
                    onClick={handleCreateKqrisInvoice}
                    className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs"
                  >
                    {kqrisLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <QrCode className="h-4 w-4" />
                    )}
                    {kqrisLoading
                      ? 'Membuat Tagihan Dinamis...'
                      : 'Generate QRIS / Tagihan Dinamis'}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {paidInfo ? (
                    <div className="rounded-xl bg-emerald-100 border border-emerald-300 p-4 text-center space-y-1">
                      <CheckCircle2 className="h-8 w-8 text-emerald-700 mx-auto" />
                      <p className="text-sm font-extrabold text-emerald-950">
                        Pembayaran Lunas Terverifikasi!
                      </p>
                      <p className="text-xs text-emerald-800">
                        {paidInfo.transactionId} • {paidInfo.issuer || paidInfo.provider}
                      </p>
                    </div>
                  ) : kqrisInvoice.payment_type === 'bank_transfer' ? (
                    <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {kqrisInvoice.bank_logo && (
                            <img
                              src={kqrisInvoice.bank_logo}
                              alt={kqrisInvoice.bank_name || 'Bank'}
                              className="h-6 object-contain"
                            />
                          )}
                          <span className="font-bold text-slate-900 text-sm">
                            Transfer {kqrisInvoice.bank_name || 'Bank'}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-indigo-700">
                          {kqrisInvoice.provider_selector}
                        </span>
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div>
                          <p className="text-[10px] text-slate-500">Nomor Rekening</p>
                          <p className="text-sm font-extrabold font-mono text-slate-900">
                            {kqrisInvoice.account_number}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            a.n. {kqrisInvoice.account_holder_name}
                          </p>
                        </div>
                        {kqrisInvoice.account_number && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(kqrisInvoice.account_number!, 'Nomor rekening')
                            }
                            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                        <div>
                          <p className="text-[10px] text-amber-800">
                            Nominal Transfer Exact (termasuk kode unik)
                          </p>
                          <p className="text-base font-extrabold text-amber-950">
                            {formatRupiah(kqrisInvoice.amount)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyText(String(kqrisInvoice.amount), 'Nominal')}
                          className="p-2 rounded-lg border border-amber-200 bg-white hover:bg-amber-100 text-amber-900"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-white border border-slate-200 p-4 flex flex-col items-center text-center space-y-2.5">
                      {kqrisInvoice.qris_url ? (
                        <div className="p-2 rounded-xl border border-slate-200 bg-white shadow-xs">
                          <img
                            src={kqrisInvoice.qris_url}
                            alt="QRIS Dinamis"
                            className="h-48 w-48 object-contain"
                          />
                        </div>
                      ) : (
                        <QrCode className="h-24 w-24 text-slate-700" />
                      )}
                      <div>
                        <p className="text-xs text-slate-500">
                          Scan QRIS via GoPay, OVO, DANA, ShopeePay, atau Mobile Banking
                        </p>
                        <p className="text-lg font-extrabold text-indigo-700 mt-0.5">
                          {formatRupiah(kqrisInvoice.amount)}
                        </p>
                        {kqrisInvoice.unique_code > 0 && (
                          <p className="text-[11px] text-amber-700 font-semibold">
                            Termasuk kode unik +{formatRupiah(kqrisInvoice.unique_code)}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Status Polling & Links */}
                  {!paidInfo && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 text-slate-600">
                        {settings.kqrisAutoPoll && secondsLeft > 0 ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                            <span>Menunggu pembayaran (auto-cek)...</span>
                          </>
                        ) : (
                          <span>Klik cek status setelah pelanggan bayar</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {kqrisInvoice.payment_link && (
                          <a
                            href={kqrisInvoice.payment_link}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Link
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={checkingStatus}
                          onClick={() => void handleCheckPaymentOnce()}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center gap-1"
                        >
                          <RefreshCw
                            className={`h-3 w-3 ${checkingStatus ? 'animate-spin' : ''}`}
                          />
                          Cek Status
                        </button>
                        <button
                          type="button"
                          onClick={handleResetKqrisInvoice}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold"
                        >
                          Ulang
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {kqrisError && (
                <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {kqrisError}
                </p>
              )}
            </div>
          )}

          {/* Non-Tunai Manual Fallback / Other Methods */}
          {paymentMethod !== 'tunai' && (
            <div className="space-y-3">
              {supportsKqrisMethod && !isKqrisReady && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <QrCode className="h-8 w-8 text-slate-700" />
                    </div>
                    <div className="text-xs text-slate-600">
                      <p className="font-bold text-slate-900">Mode Manual</p>
                      <p>
                        Aktifkan <span className="font-semibold">Karuhun QRIS Dinamis</span> di
                        Pengaturan untuk QRIS otomatis &amp; cek lunas real-time.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setActiveTab('settings');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-indigo-600 hover:bg-indigo-50 shrink-0"
                  >
                    Atur API
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nomor Referensi / Token / Approval Code (Opsional)
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Contoh: EDC-4421 / QRIS-9012 / BCA-TRF"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}

          {/* Catatan Transaksi */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Catatan Transaksi (Opsional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Bungkus terpisah, meja 02, dll."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-white transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!isCashSufficient || Boolean(paidInfo)}
            onClick={handleConfirmManual}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-bold shadow-sm transition-colors"
          >
            <CheckCircle2 className="h-5 w-5" />
            {kqrisInvoice && !paidInfo
              ? 'Konfirmasi Manual & Terbitkan Struk'
              : 'Selesaikan & Terbitkan Struk'}
          </button>
        </div>
      </div>
    </div>
  );
}
