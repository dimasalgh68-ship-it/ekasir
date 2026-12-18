import {
  Barcode,
  Bookmark,
  ChevronDown,
  ChevronUp,
  CreditCard,
  LayoutGrid,
  List,
  Minus,
  Percent,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePos } from '../../context/PosContext';
import type { DiscountType, Product, Transaction } from '../../types/pos';
import { formatRupiah } from '../../utils/format';
import { IconGlyph } from '../Common/IconGlyph';
import { CheckoutModal } from './CheckoutModal';
import { HeldOrdersModal } from './HeldOrdersModal';
import { IncomingOrdersModal } from './IncomingOrdersModal';
import { ReceiptModal } from './ReceiptModal';

export function PosView() {
  const {
    data,
    cart,
    selectedCustomerId,
    setSelectedCustomerId,
    orderDiscountValue,
    orderDiscountType,
    setOrderDiscount,
    serviceCharge,
    setServiceCharge,
    cartTotals,
    addToCart,
    updateCartQty,
    updateCartItemDiscount,
    updateCartItemNote,
    removeFromCart,
    clearCart,
    holdCurrentOrder,
    upsertCustomer,
    showToast,
  } = usePos();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [showOrderOptions, setShowOrderOptions] = useState(false);

  // Modals
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [heldModalOpen, setHeldModalOpen] = useState(false);
  const [onlineModalOpen, setOnlineModalOpen] = useState(false);
  const [holdPromptOpen, setHoldPromptOpen] = useState(false);
  const [holdLabel, setHoldLabel] = useState('');
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [quickCustName, setQuickCustName] = useState('');
  const [quickCustPhone, setQuickCustPhone] = useState('');
  const [lastReceipt, setLastReceipt] = useState<Transaction | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcuts: F2 focus search, F9 checkout
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F9') {
        e.preventDefault();
        if (cart.length > 0) setCheckoutOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart.length]);

  const activeProducts = useMemo(
    () => data.products.filter((p) => p.isActive),
    [data.products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeProducts.filter((p) => {
      const matchCat = selectedCategory === 'all' || p.categoryId === selectedCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [activeProducts, selectedCategory, searchQuery]);

  const categoryMap = useMemo(() => {
    const map: Record<string, { name: string; color: string }> = {};
    data.categories.forEach((c) => {
      map[c.id] = { name: c.name, color: c.color };
    });
    return map;
  }, [data.categories]);

  // Barcode / Quick Enter scan handler
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;

    const exactMatch = activeProducts.find(
      (p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q
    );
    const target: Product | undefined =
      exactMatch ?? (filteredProducts.length === 1 ? filteredProducts[0] : undefined);

    if (target) {
      e.preventDefault();
      addToCart(target, 1);
      setSearchQuery('');
      showToast({
        type: 'success',
        title: `Ditambahkan: ${target.name}`,
      });
    }
  };

  const handleConfirmHold = (e: React.FormEvent) => {
    e.preventDefault();
    holdCurrentOrder(holdLabel);
    setHoldLabel('');
    setHoldPromptOpen(false);
  };

  const handleQuickAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCustName.trim()) return;
    const created = upsertCustomer({
      name: quickCustName.trim(),
      phone: quickCustPhone.trim(),
      email: '',
      address: '',
      note: '',
    });
    setSelectedCustomerId(created.id);
    setQuickCustName('');
    setQuickCustPhone('');
    setQuickCustOpen(false);
  };

  const totalItemsInCart = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="flex h-full overflow-hidden bg-slate-100 relative">
      {/* Left: Catalog Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Search & Action Bar */}
        <div className="bg-white border-b border-slate-200 px-4 py-3 space-y-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Cari nama produk, SKU, atau scan barcode... (F2)"
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
              />
              {searchQuery ? (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <Barcode className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              )}
            </div>

            <button
              onClick={() => setHeldModalOpen(true)}
              className="relative flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
            >
              <Bookmark className="h-4 w-4 text-indigo-600" />
              <span>Pesanan Tunda</span>
              {data.heldOrders.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                  {data.heldOrders.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setOnlineModalOpen(true)}
              className="relative flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
            >
              <ShoppingBag className="h-4 w-4 text-emerald-600" />
              <span>Pesanan Online</span>
              {data.customerOrders.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                  {data.customerOrders.length}
                </span>
              )}
            </button>

            <div className="hidden sm:flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-lg transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
                title="Tampilan Grid"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-lg transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
                title="Tampilan List"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Category Filter Chips */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors active:scale-[0.98] ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Semua ({activeProducts.length})
            </button>
            {data.categories.map((cat) => {
              const count = activeProducts.filter((p) => p.categoryId === cat.id).length;
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[38px] flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors active:scale-[0.98] ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <IconGlyph
                    iconKey={cat.icon}
                    className="h-3.5 w-3.5 shrink-0"
                    color={isSelected ? '#ffffff' : cat.color}
                  />
                  <span>{cat.name}</span>
                  <span className="opacity-70">({count})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid / List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 pb-40 md:pb-6">
          {filteredProducts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 py-16">
              <Search className="h-10 w-10 mb-2 opacity-40" />
              <p className="text-sm font-semibold text-slate-600">Produk tidak ditemukan</p>
              <p className="text-xs mt-1">Coba kata kunci lain atau ubah filter kategori.</p>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredProducts.map((product) => {
                const inCart = cart.find((i) => i.productId === product.id);
                const outOfStock = product.stock <= 0;
                const lowStock = !outOfStock && product.stock <= product.minStock;
                const catInfo = categoryMap[product.categoryId];

                return (
                  <button
                    key={product.id}
                    disabled={outOfStock}
                    onClick={() => addToCart(product, 1)}
                    className={`group relative text-left rounded-2xl border p-3.5 min-h-[132px] transition-all flex flex-col justify-between bg-white active:scale-[0.98] ${
                      outOfStock
                        ? 'opacity-50 border-slate-200 cursor-not-allowed'
                        : inCart
                          ? 'border-indigo-500 ring-2 ring-indigo-500/20 shadow-sm'
                          : 'border-slate-200/90 hover:border-indigo-300 hover:shadow-md'
                    }`}
                  >
                    {inCart && (
                      <span className="absolute -top-2 -right-2 h-6 min-w-6 px-1.5 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shadow-sm z-10">
                        {inCart.quantity}
                      </span>
                    )}

                    <div
                      className="h-28 rounded-xl mb-3 flex items-center justify-center overflow-hidden relative"
                      style={{ backgroundColor: catInfo ? `${catInfo.color}14` : '#f1f5f9' }}
                    >
                      {product.image ? (
                        <img src={product.image} alt={product.name} className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                      ) : (
                        <IconGlyph iconKey={product.emoji} className="h-10 w-10" color={catInfo?.color ?? '#475569'} />
                      )}
                      <span
                        className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          outOfStock
                            ? 'bg-rose-50 text-rose-700 border border-rose-200/60'
                            : lowStock
                              ? 'bg-amber-50 text-amber-800 border border-amber-200/60'
                              : 'bg-white/90 text-slate-600 border border-slate-200/60'
                        }`}
                      >
                        {outOfStock ? 'Habis' : `${product.stock} ${product.unit}`}
                      </span>
                    </div>

                    <p className="text-[13px] font-bold text-slate-900 leading-snug line-clamp-2">
                      {product.name}
                    </p>
                    <p className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                      {product.sku}
                    </p>

                    <div className="mt-auto pt-2.5 flex items-baseline justify-between">
                      <span className="text-sm font-extrabold text-indigo-700">
                        {formatRupiah(product.price)}
                      </span>
                      <span className="text-[10px] font-medium text-slate-400">
                        /{product.unit}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
              {filteredProducts.map((product) => {
                const inCart = cart.find((i) => i.productId === product.id);
                const outOfStock = product.stock <= 0;
                const catInfo = categoryMap[product.categoryId];
                return (
                  <button
                    key={product.id}
                    disabled={outOfStock}
                    onClick={() => addToCart(product, 1)}
                    className={`w-full min-h-[60px] flex items-center gap-3 px-4 py-3 text-left transition-colors active:bg-slate-100 ${
                      outOfStock ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 overflow-hidden"
                      style={{
                        backgroundColor: catInfo ? `${catInfo.color}14` : '#f1f5f9',
                      }}
                    >
                      {product.image ? (
                        <img src={product.image} alt={product.name} className="h-full w-full object-cover" />
                      ) : (
                        <IconGlyph
                          iconKey={product.emoji}
                          className="h-5 w-5"
                          color={catInfo?.color ?? '#475569'}
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{product.name}</p>
                      <p className="text-xs text-slate-500">
                        {product.sku} - Stok {product.stock} {product.unit}
                      </p>
                    </div>
                    {inCart && (
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-700 text-xs font-bold">
                        {inCart.quantity}x
                      </span>
                    )}
                    <span className="text-sm font-extrabold text-slate-900 shrink-0">
                      {formatRupiah(product.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Cart Floating Bar */}
      {cart.length > 0 && (
        <div className="md:hidden fixed bottom-[72px] inset-x-3 z-20">
          <div className="flex items-center gap-2 rounded-2xl bg-slate-900 text-white p-2 pl-3.5 shadow-xl shadow-slate-900/25">
            <button
              onClick={() => setMobileCartOpen(true)}
              className="flex-1 flex items-center justify-between pr-2 text-left active:opacity-80"
            >
              <div className="flex items-center gap-2.5">
                <div className="relative">
                  <ShoppingCart className="h-5 w-5 text-indigo-300" />
                  <span className="absolute -top-1.5 -right-2 h-4 min-w-4 px-1 rounded-full bg-indigo-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {totalItemsInCart}
                  </span>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 leading-none">Total Belanja</p>
                  <p className="text-sm font-extrabold leading-tight mt-0.5">
                    {formatRupiah(cartTotals.grandTotal)}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-indigo-300 underline underline-offset-2">
                Keranjang
              </span>
            </button>
            <button
              onClick={() => setCheckoutOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold active:scale-95 transition-transform"
            >
              Bayar
            </button>
          </div>
        </div>
      )}

      {/* Right: Cart Drawer / Mobile Bottom Sheet */}
      <div
        onClick={() => mobileCartOpen && setMobileCartOpen(false)}
        className={`${
          mobileCartOpen
            ? 'fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end md:items-stretch md:bg-transparent md:static'
            : 'hidden md:flex'
        } md:relative md:w-[320px] lg:w-[365px] xl:w-[405px] shrink-0`}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full flex flex-col bg-white md:border-l border-slate-200 shadow-2xl md:shadow-sm rounded-t-3xl md:rounded-none max-h-[90dvh] md:max-h-none md:h-full overflow-hidden"
        >
        {/* Cart Header */}
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">Keranjang Belanja</h2>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
              {totalItemsInCart}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {cart.length > 0 && (
              <button
                onClick={clearCart}
                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 text-xs font-medium flex items-center gap-1"
                title="Kosongkan keranjang"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            {mobileCartOpen && (
              <button
                onClick={() => setMobileCartOpen(false)}
                className="md:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {/* Customer Selector */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
          <Users className="h-4 w-4 text-slate-400 shrink-0" />
          <select
            value={selectedCustomerId ?? ''}
            onChange={(e) => setSelectedCustomerId(e.target.value || null)}
            className="flex-1 bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
          >
            <option value="">Pelanggan Umum (Walk-in)</option>
            {data.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.points} poin)
              </option>
            ))}
          </select>
          <button
            onClick={() => setQuickCustOpen(true)}
            className="p-1.5 rounded-lg bg-white border border-slate-200 text-indigo-600 hover:bg-indigo-50 transition-colors"
            title="Tambah pelanggan cepat"
          >
            <UserPlus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 py-12">
              <ShoppingCart className="h-12 w-12 mb-2.5 opacity-25" />
              <p className="text-sm font-semibold text-slate-600">Keranjang masih kosong</p>
              <p className="text-xs text-center mt-1 max-w-[220px]">
                Klik produk di sebelah kiri atau scan barcode untuk memulai transaksi.
              </p>
            </div>
          ) : (
            cart.map((item) => {
              const computed = cartTotals.computedItems.find(
                (c) => c.productId === item.productId
              );
              const isExpanded = expandedItemId === item.productId;
              return (
                <div
                  key={item.productId}
                  className="rounded-xl border border-slate-200 p-3 bg-white hover:border-slate-300 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <button
                        onClick={() =>
                          setExpandedItemId(isExpanded ? null : item.productId)
                        }
                        className="text-left text-xs font-bold text-slate-900 hover:text-indigo-600 flex items-center gap-1"
                      >
                        <span className="truncate">{item.name}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        )}
                      </button>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatRupiah(item.price)} / {item.unit}
                        {computed && computed.discountAmount > 0 && (
                          <span className="ml-1.5 text-emerald-600 font-semibold">
                            (-{formatRupiah(computed.discountAmount)})
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      onClick={() => removeFromCart(item.productId)}
                      className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                      title="Hapus item"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    {/* Touch-friendly Quantity Controls */}
                    <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50">
                      <button
                        onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                        className="h-9 w-9 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-l-xl active:bg-slate-200"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) =>
                          updateCartQty(item.productId, Math.max(1, Number(e.target.value) || 1))
                        }
                        className="w-11 text-center bg-transparent text-xs font-bold text-slate-900 focus:outline-none"
                      />
                      <button
                        onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                        className="h-9 w-9 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-r-xl active:bg-slate-200"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <span className="text-sm font-extrabold text-slate-900">
                      {formatRupiah(computed?.lineTotal ?? item.price * item.quantity)}
                    </span>
                  </div>

                  {/* Expanded Item Discount & Note */}
                  {isExpanded && (
                    <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-medium text-slate-500 w-14">Diskon</span>
                        <input
                          type="number"
                          min={0}
                          value={item.discountValue || ''}
                          placeholder="0"
                          onChange={(e) =>
                            updateCartItemDiscount(
                              item.productId,
                              Number(e.target.value) || 0,
                              item.discountType
                            )
                          }
                          className="flex-1 px-2 py-1 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateCartItemDiscount(
                              item.productId,
                              item.discountValue,
                              item.discountType === 'nominal' ? 'percent' : 'nominal'
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700"
                        >
                          {item.discountType === 'nominal' ? 'Rp' : '%'}
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-medium text-slate-500 w-14">Catatan</span>
                        <input
                          type="text"
                          value={item.note}
                          placeholder="Less ice, pedas, dll..."
                          onChange={(e) => updateCartItemNote(item.productId, e.target.value)}
                          className="flex-1 px-2 py-1 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Totals & Checkout Footer */}
        <div className="border-t border-slate-200 bg-slate-50/80 p-4 space-y-3 shrink-0 pb-safe md:pb-4">
          {/* Toggleable Order Discount & Service */}
          <button
            type="button"
            onClick={() => setShowOrderOptions(!showOrderOptions)}
            className="w-full flex items-center justify-between text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <span className="flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5" />
              Diskon Transaksi & Biaya Layanan
            </span>
            {showOrderOptions ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showOrderOptions && (
            <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-600 w-24 shrink-0">Diskon Order</span>
                <input
                  type="number"
                  min={0}
                  value={orderDiscountValue || ''}
                  placeholder="0"
                  onChange={(e) =>
                    setOrderDiscount(Number(e.target.value) || 0, orderDiscountType)
                  }
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                <div className="flex rounded-lg border border-slate-200 overflow-hidden">
                  {(['nominal', 'percent'] as DiscountType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setOrderDiscount(orderDiscountValue, t)}
                      className={`px-2.5 py-1 text-[11px] font-bold ${
                        orderDiscountType === t
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-50 text-slate-600'
                      }`}
                    >
                      {t === 'nominal' ? 'Rp' : <Percent className="h-3 w-3 inline" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-600 w-24 shrink-0">Biaya Layanan</span>
                <input
                  type="number"
                  min={0}
                  value={serviceCharge || ''}
                  placeholder="0"
                  onChange={(e) => setServiceCharge(Number(e.target.value) || 0)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}

          {/* Breakdown */}
          <div className="space-y-1 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-medium text-slate-800">
                {formatRupiah(cartTotals.rawSubtotal)}
              </span>
            </div>
            {cartTotals.itemDiscountTotal + cartTotals.orderDiscountAmount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Total Diskon</span>
                <span className="font-semibold">
                  -
                  {formatRupiah(
                    cartTotals.itemDiscountTotal + cartTotals.orderDiscountAmount
                  )}
                </span>
              </div>
            )}
            {data.settings.taxEnabled && (
              <div className="flex justify-between">
                <span>PPN ({data.settings.taxRate}%)</span>
                <span className="font-medium text-slate-800">
                  {formatRupiah(cartTotals.taxAmount)}
                </span>
              </div>
            )}
            {cartTotals.serviceCharge > 0 && (
              <div className="flex justify-between">
                <span>Biaya Layanan</span>
                <span className="font-medium text-slate-800">
                  {formatRupiah(cartTotals.serviceCharge)}
                </span>
              </div>
            )}
            <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-slate-900">
              <span className="text-sm font-bold">Total Bayar</span>
              <span className="text-xl font-extrabold text-indigo-700">
                {formatRupiah(cartTotals.grandTotal)}
              </span>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={cart.length === 0}
              onClick={() => {
                setMobileCartOpen(false);
                setHoldPromptOpen(true);
              }}
              className="min-h-[48px] px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors active:scale-[0.98]"
              title="Simpan pesanan sementara"
            >
              <Bookmark className="h-4 w-4" />
              Hold
            </button>
            <button
              type="button"
              disabled={cart.length === 0}
              onClick={() => {
                setMobileCartOpen(false);
                setCheckoutOpen(true);
              }}
              className="min-h-[48px] flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-bold shadow-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
            >
              <CreditCard className="h-4 w-4" />
              Bayar (F9)
            </button>
          </div>
        </div>
        </div>
      </div>

      {/* Hold Label Prompt Modal */}
      {holdPromptOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmHold}
            className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">Simpan Pesanan (Hold)</h3>
            <p className="text-xs text-slate-500">
              Beri label agar mudah dikenali (contoh: Meja 05, Antrean Ibu Ani).
            </p>
            <input
              type="text"
              autoFocus
              value={holdLabel}
              onChange={(e) => setHoldLabel(e.target.value)}
              placeholder={`Antrean ${data.heldOrders.length + 1}`}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setHoldPromptOpen(false)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Add Customer Modal */}
      {quickCustOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleQuickAddCustomer}
            className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">Tambah Pelanggan Cepat</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Pelanggan *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={quickCustName}
                  onChange={(e) => setQuickCustName(e.target.value)}
                  placeholder="Contoh: Ahmad Fauzi"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  No. HP / WhatsApp
                </label>
                <input
                  type="tel"
                  value={quickCustPhone}
                  onChange={(e) => setQuickCustPhone(e.target.value)}
                  placeholder="0812..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setQuickCustOpen(false)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Simpan & Pilih
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Checkout Modal */}
      {checkoutOpen && (
        <CheckoutModal
          open={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
          onSuccess={(trx) => {
            setMobileCartOpen(false);
            setLastReceipt(trx);
          }}
        />
      )}

      {/* Held Orders Modal */}
      <HeldOrdersModal open={heldModalOpen} onClose={() => setHeldModalOpen(false)} />
      <IncomingOrdersModal open={onlineModalOpen} onClose={() => setOnlineModalOpen(false)} />

      {/* Receipt Preview Modal */}
      <ReceiptModal transaction={lastReceipt} onClose={() => setLastReceipt(null)} />
    </div>
  );
}
