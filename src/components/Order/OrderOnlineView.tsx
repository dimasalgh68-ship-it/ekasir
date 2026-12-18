import { Minus, Plus, ShoppingBag, Trash2, MessageCircle, Copy, Check, X, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { formatRupiah } from '../../utils/format';
import { IconGlyph } from '../Common/IconGlyph';

interface OrderLine {
  productId: string;
  name: string;
  price: number;
  qty: number;
}

export function OrderOnlineView() {
  const { data, showToast, submitOnlineOrder } = usePos();
  const [lines, setLines] = useState<OrderLine[]>([]);
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('all');
  const [customerName, setCustomerName] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [payMethod, setPayMethod] = useState<'cod' | 'qris'>('cod');
  const [copied, setCopied] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  const products = useMemo(() => data.products.filter((p) => p.isActive && p.stock > 0), [data.products]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (cat !== 'all' && p.categoryId !== cat) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q);
    });
  }, [products, cat, search]);

  const categoryMap = useMemo(() => {
    const m: Record<string, { color: string; name: string }> = {};
    data.categories.forEach((c) => (m[c.id] = { color: c.color, name: c.name }));
    return m;
  }, [data.categories]);

  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const totalItems = lines.reduce((s, l) => s + l.qty, 0);
  const qtyOf = (id: string) => lines.find((l) => l.productId === id)?.qty ?? 0;

  const add = (p: { id: string; name: string; price: number }) => {
    setLines((prev) => {
      const found = prev.find((l) => l.productId === p.id);
      if (found) return prev.map((l) => (l.productId === p.id ? { ...l, qty: l.qty + 1 } : l));
      return [...prev, { productId: p.id, name: p.name, price: p.price, qty: 1 }];
    });
  };
  const dec = (id: string) =>
    setLines((prev) => prev.flatMap((l) => (l.productId !== id ? [l] : l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : [])));

  const buildMessage = () => {
    const store = data.settings.storeName;
    const body = lines.map((l, i) => `${i + 1}. ${l.name} x${l.qty} = ${formatRupiah(l.price * l.qty)}`).join('\n');
    const pay = payMethod === 'qris' ? 'QRIS' : 'COD (Bayar di tempat)';
    return `Halo ${store}, saya mau pesan:\n${body}\n\nTotal: ${formatRupiah(total)}\nPembayaran: ${pay}${customerName ? `\nNama: ${customerName}` : ''}${customerNote ? `\nCatatan: ${customerNote}` : ''}`;
  };

  const sendWa = () => {
    if (lines.length === 0) return;
    const phone = (data.settings.phone || '').replace(/[^0-9]/g, '');
    if (!phone) {
      showToast({ type: 'warning', title: 'Nomor WA toko belum diisi', description: 'Isi nomor telepon di Pengaturan dulu.' });
      return;
    }
    const items = lines.map((l) => {
      const p = data.products.find((x) => x.id === l.productId);
      return {
        productId: l.productId,
        name: l.name,
        sku: p?.sku ?? '-',
        unit: p?.unit ?? 'pcs',
        price: l.price,
        costPrice: p?.costPrice ?? 0,
        quantity: l.qty,
        discountValue: 0,
        discountType: 'nominal' as const,
        note: '',
      };
    });
    submitOnlineOrder({ items, customerName, note: customerNote, paymentMethod: payMethod });
    const normalized = phone.startsWith('0') ? `62${phone.slice(1)}` : phone;
    window.open(`https://wa.me/${normalized}?text=${encodeURIComponent(buildMessage())}`, '_blank');
    setLines([]);
    setCartOpen(false);
  };

  const copyOrder = async () => {
    if (lines.length === 0) return;
    try {
      await navigator.clipboard.writeText(buildMessage());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast({ type: 'error', title: 'Gagal menyalin pesanan' });
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 overflow-hidden">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 pt-4 pb-3 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">Menu & Pemesanan</p>
            <h2 className="text-xl font-extrabold text-slate-900 leading-tight">{data.settings.storeName}</h2>
            <p className="text-xs text-slate-500 mt-0.5">Pilih menu favoritmu, kirim pesanan lewat WhatsApp.</p>
          </div>
          <div className="hidden sm:flex items-center gap-2 bg-indigo-50 text-indigo-700 px-3 py-2 rounded-xl text-xs font-semibold">
            <ShoppingBag className="h-4 w-4" />
            {totalItems} item
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari menu..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          <button
            onClick={() => setCat('all')}
            className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition-colors ${
              cat === 'all' ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Semua
          </button>
          {data.categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition-colors ${
                cat === c.id ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Menu */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 pb-28 md:pb-5">
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {filtered.map((p) => {
              const q = qtyOf(p.id);
              const catInfo = categoryMap[p.categoryId];
              return (
                <div key={p.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col">
                  <div className="h-36 sm:h-44 bg-slate-100 flex items-center justify-center overflow-hidden" style={{ backgroundColor: catInfo ? `${catInfo.color}10` : undefined }}>
                    {p.image ? (
                      <img src={p.image} alt={p.name} className="h-full w-full object-cover" />
                    ) : (
                      <IconGlyph iconKey={p.emoji} className="h-12 w-12" color={catInfo?.color ?? '#64748b'} />
                    )}
                  </div>
                  <div className="p-3 flex flex-col flex-1">
                    <p className="text-sm font-bold text-slate-900 leading-snug line-clamp-2 min-h-[2.5rem]">{p.name}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{catInfo?.name ?? 'Menu'}</p>
                    <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                      <span className="text-base font-extrabold text-slate-900">{formatRupiah(p.price)}</span>
                      {q === 0 ? (
                        <button
                          onClick={() => add(p)}
                          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold active:scale-95 transition-transform"
                        >
                          Tambah
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => dec(p.id)} className="h-8 w-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center">
                            <Minus className="h-4 w-4 text-slate-700" />
                          </button>
                          <span className="w-6 text-center text-sm font-extrabold text-slate-900">{q}</span>
                          <button onClick={() => add(p)} className="h-8 w-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center">
                            <Plus className="h-4 w-4 text-white" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="col-span-full py-16 text-center text-slate-400">
                <p className="font-semibold">Menu tidak ditemukan</p>
                <p className="text-sm mt-1">Coba kata kunci atau kategori lain.</p>
              </div>
            )}
          </div>
        </div>

        {/* Desktop cart */}
        <div className="hidden md:flex w-[340px] lg:w-[380px] bg-white border-l border-slate-200 flex-col">
          <CartPanel
            lines={lines}
            total={total}
            totalItems={totalItems}
            customerName={customerName}
            customerNote={customerNote}
            payMethod={payMethod}
            copied={copied}
            onName={setCustomerName}
            onNote={setCustomerNote}
            onPayMethod={setPayMethod}
            onAdd={(id) => { const p = products.find(x => x.id === id); if (p) add(p); }}
            onDec={dec}
            onClear={() => setLines([])}
            onSend={sendWa}
            onCopy={copyOrder}
          />
        </div>
      </div>

      {/* Mobile sticky cart bar */}
      {lines.length > 0 && !cartOpen && (
        <div className="md:hidden fixed bottom-[72px] inset-x-3 z-20">
          <button
            onClick={() => setCartOpen(true)}
            className="w-full flex items-center justify-between gap-3 rounded-2xl bg-indigo-600 text-white px-4 py-3.5 shadow-xl shadow-indigo-900/20 active:scale-[0.99]"
          >
            <div className="flex items-center gap-2.5">
              <span className="h-7 min-w-7 px-1.5 rounded-full bg-white/20 text-xs font-extrabold flex items-center justify-center">{totalItems}</span>
              <span className="text-sm font-bold">Lihat Pesanan</span>
            </div>
            <span className="text-sm font-extrabold">{formatRupiah(total)}</span>
          </button>
        </div>
      )}

      {/* Mobile cart sheet */}
      {cartOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-slate-950/50 flex items-end" onClick={() => setCartOpen(false)}>
          <div className="bg-white w-full rounded-t-3xl max-h-[88dvh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <h3 className="text-base font-extrabold text-slate-900">Pesanan Kamu</h3>
              <button onClick={() => setCartOpen(false)} className="p-2 rounded-full bg-slate-100 text-slate-600"><X className="h-5 w-5" /></button>
            </div>
            <CartPanel
              lines={lines}
              total={total}
              totalItems={totalItems}
              customerName={customerName}
              customerNote={customerNote}
              payMethod={payMethod}
              copied={copied}
              onName={setCustomerName}
              onNote={setCustomerNote}
              onPayMethod={setPayMethod}
              onAdd={(id) => { const p = products.find(x => x.id === id); if (p) add(p); }}
              onDec={dec}
              onClear={() => { setLines([]); setCartOpen(false); }}
              onSend={sendWa}
              onCopy={copyOrder}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function CartPanel(props: {
  lines: OrderLine[];
  total: number;
  totalItems: number;
  customerName: string;
  customerNote: string;
  payMethod: 'cod' | 'qris';
  copied: boolean;
  onName: (v: string) => void;
  onNote: (v: string) => void;
  onPayMethod: (v: 'cod' | 'qris') => void;
  onAdd: (id: string) => void;
  onDec: (id: string) => void;
  onClear: () => void;
  onSend: () => void;
  onCopy: () => void;
}) {
  const { lines, total, totalItems, customerName, customerNote, payMethod, copied, onName, onNote, onPayMethod, onAdd, onDec, onClear, onSend, onCopy } = props;
  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-indigo-600" />
          <span className="text-sm font-bold text-slate-900">Pesanan</span>
          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-xs font-bold text-slate-700">{totalItems}</span>
        </div>
        {lines.length > 0 && (
          <button onClick={onClear} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50" title="Kosongkan">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {lines.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-sm">Belum ada menu dipilih.</div>
        ) : (
          lines.map((l) => (
            <div key={l.productId} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-2.5">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{l.name}</p>
                <p className="text-xs text-slate-500">{formatRupiah(l.price)}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button onClick={() => onDec(l.productId)} className="h-7 w-7 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center">
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-5 text-center text-sm font-bold">{l.qty}</span>
                <button onClick={() => onAdd(l.productId)} className="h-7 w-7 rounded-lg bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center">
                  <Plus className="h-3.5 w-3.5 text-white" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="p-4 border-t border-slate-200 space-y-2.5 bg-white">
        <input value={customerName} onChange={(e) => onName(e.target.value)} placeholder="Nama pemesan (opsional)" className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
        <input value={customerNote} onChange={(e) => onNote(e.target.value)} placeholder="Catatan / alamat (opsional)" className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
        <div>
          <p className="text-xs font-semibold text-slate-700 mb-1.5">Metode Pembayaran</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => onPayMethod('cod')} className={`py-2.5 rounded-xl border text-sm font-bold ${payMethod === 'cod' ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>COD</button>
            <button type="button" onClick={() => onPayMethod('qris')} className={`py-2.5 rounded-xl border text-sm font-bold ${payMethod === 'qris' ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>QRIS</button>
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5">{payMethod === 'qris' ? 'Pilih QRIS: detail pembayaran dikonfirmasi via WhatsApp.' : 'Bayar tunai saat pesanan diterima (COD).'}</p>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="text-sm font-semibold text-slate-600">Total</span>
          <span className="text-xl font-extrabold text-slate-900">{formatRupiah(total)}</span>
        </div>
        <button onClick={onSend} disabled={lines.length === 0} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold">
          <MessageCircle className="h-4 w-4" /> Kirim via WhatsApp
        </button>
        <button onClick={onCopy} disabled={lines.length === 0} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50 text-sm font-semibold">
          {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Tersalin' : 'Salin Pesanan'}
        </button>
      </div>
    </div>
  );
}
