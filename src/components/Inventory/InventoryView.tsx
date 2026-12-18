import {
  AlertTriangle,
  ArrowDownUp,
  Download,
  Edit2,
  FolderPlus,
  History,
  ImagePlus,
  Package,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { usePos } from '../../context/PosContext';
import type { Category, Product, StockMutationType } from '../../types/pos';
import {
  downloadCsv,
  formatDateTime,
  formatRupiah,
  generateBarcode,
  generateSku,
} from '../../utils/format';
import { ICON_OPTIONS, IconGlyph, normalizeIconKey } from '../Common/IconGlyph';

export function InventoryView() {
  const {
    data,
    lowStockProducts,
    upsertProduct,
    deleteProduct,
    adjustStock,
    upsertCategory,
    deleteCategory,
  } = usePos();

  const [subTab, setSubTab] = useState<'products' | 'categories' | 'mutations'>('products');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  // Product Form Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pName, setPName] = useState('');
  const [pSku, setPSku] = useState('');
  const [pBarcode, setPBarcode] = useState('');
  const [pCatId, setPCatId] = useState('');
  const [pCost, setPCost] = useState<number>(0);
  const [pPrice, setPPrice] = useState<number>(0);
  const [pStock, setPStock] = useState<number>(0);
  const [pMinStock, setPMinStock] = useState<number>(5);
  const [pUnit, setPUnit] = useState('pcs');
  const [pEmoji, setPEmoji] = useState('package');
  const [pImage, setPImage] = useState('');
  const [pActive, setPActive] = useState(true);

  // Stock Adjust Modal
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjMode, setAdjMode] = useState<'add' | 'sub'>('add');
  const [adjQty, setAdjQty] = useState<number>(1);
  const [adjType, setAdjType] = useState<StockMutationType>('restock');
  const [adjReason, setAdjReason] = useState('');

  // Category Form Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [cName, setCName] = useState('');
  const [cIcon, setCIcon] = useState('tag');
  const [cColor, setCColor] = useState('#4f46e5');

  const categoryMap = useMemo(() => {
    const map: Record<string, Category> = {};
    data.categories.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [data.categories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.products.filter((p) => {
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (onlyLowStock && p.stock > p.minStock) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [data.products, search, catFilter, onlyLowStock]);

  const inventoryValuation = useMemo(() => {
    return data.products.reduce(
      (acc, p) => {
        acc.costValue += p.costPrice * p.stock;
        acc.retailValue += p.price * p.stock;
        acc.totalUnits += p.stock;
        return acc;
      },
      { costValue: 0, retailValue: 0, totalUnits: 0 }
    );
  }, [data.products]);

  const openNewProductModal = () => {
    setEditingProduct(null);
    setPName('');
    setPSku('');
    setPBarcode(generateBarcode());
    setPCatId(data.categories[0]?.id ?? '');
    setPCost(0);
    setPPrice(0);
    setPStock(0);
    setPMinStock(5);
    setPUnit('pcs');
    setPEmoji('package');
    setPImage('');
    setPActive(true);
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProduct(prod);
    setPName(prod.name);
    setPSku(prod.sku);
    setPBarcode(prod.barcode);
    setPCatId(prod.categoryId);
    setPCost(prod.costPrice);
    setPPrice(prod.price);
    setPStock(prod.stock);
    setPMinStock(prod.minStock);
    setPUnit(prod.unit);
    setPEmoji(normalizeIconKey(prod.emoji));
    setPImage(prod.image ?? '');
    setPActive(prod.isActive);
    setProductModalOpen(true);
  };

  const handleProductImageChange = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 256;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setPImage(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    upsertProduct({
      id: editingProduct?.id,
      name: pName.trim(),
      sku: pSku.trim() || generateSku(pName),
      barcode: pBarcode.trim() || generateBarcode(),
      categoryId: pCatId || data.categories[0]?.id || '',
      costPrice: Math.max(0, pCost),
      price: Math.max(0, pPrice),
      stock: Math.max(0, pStock),
      minStock: Math.max(0, pMinStock),
      unit: pUnit.trim() || 'pcs',
      emoji: pEmoji || 'package',
      image: pImage || undefined,
      isActive: pActive,
    });
    setProductModalOpen(false);
  };

  const openAdjustModal = (prod: Product) => {
    setAdjustTarget(prod);
    setAdjMode('add');
    setAdjQty(10);
    setAdjType('restock');
    setAdjReason('');
  };

  const handleConfirmAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget || adjQty <= 0) return;
    const delta = adjMode === 'add' ? adjQty : -adjQty;
    adjustStock(adjustTarget.id, delta, adjType, adjReason);
    setAdjustTarget(null);
  };

  const openCatModal = (cat?: Category) => {
    setEditingCat(cat ?? null);
    setCName(cat?.name ?? '');
    setCIcon(normalizeIconKey(cat?.icon ?? 'tag'));
    setCColor(cat?.color ?? '#4f46e5');
    setCatModalOpen(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    upsertCategory({
      id: editingCat?.id,
      name: cName.trim(),
      icon: cIcon || 'tag',
      color: cColor,
    });
    setCatModalOpen(false);
  };

  const handleExportProducts = () => {
    downloadCsv(
      `produk-ekasir-${new Date().toISOString().slice(0, 10)}.csv`,
      ['SKU', 'Barcode', 'Nama Produk', 'Kategori', 'HPP', 'Harga Jual', 'Stok', 'Min Stok', 'Satuan', 'Status'],
      data.products.map((p) => [
        p.sku,
        p.barcode,
        p.name,
        categoryMap[p.categoryId]?.name ?? '-',
        p.costPrice,
        p.price,
        p.stock,
        p.minStock,
        p.unit,
        p.isActive ? 'Aktif' : 'Nonaktif',
      ])
    );
  };

  const marginPercent =
    pPrice > 0 ? Math.round(((pPrice - pCost) / pPrice) * 100) : 0;

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-4 sm:p-6 pb-24 md:pb-8">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Manajemen Produk & Stok</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola katalog barang, harga modal (HPP), kategori, dan kartu mutasi stok.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportProducts}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button
              onClick={openNewProductModal}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Tambah Produk
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Total Jenis Produk</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{data.products.length}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {inventoryValuation.totalUnits} total unit stok
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Stok Menipis / Habis</p>
            <p className="text-2xl font-extrabold text-amber-600 mt-1">
              {lowStockProducts.length}
            </p>
            <button
              onClick={() => {
                setSubTab('products');
                setOnlyLowStock(!onlyLowStock);
              }}
              className="text-[11px] font-semibold text-indigo-600 hover:underline mt-0.5"
            >
              {onlyLowStock ? 'Tampilkan semua produk' : 'Filter produk menipis'}
            </button>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Nilai Aset Stok (HPP)</p>
            <p className="text-xl font-extrabold text-slate-900 mt-1">
              {formatRupiah(inventoryValuation.costValue)}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Total modal tertanam</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Potensi Nilai Jual</p>
            <p className="text-xl font-extrabold text-emerald-700 mt-1">
              {formatRupiah(inventoryValuation.retailValue)}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Estimasi omzet seluruh stok</p>
          </div>
        </div>

        {/* Subtabs */}
        <div className="flex items-center gap-2 border-b border-slate-200">
          {[
            { id: 'products', label: 'Daftar Produk', icon: Package },
            { id: 'categories', label: 'Kategori', icon: FolderPlus },
            { id: 'mutations', label: 'Riwayat Mutasi Stok', icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSubTab(tab.id as typeof subTab)}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors ${
                  active
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Products */}
        {subTab === 'products' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama produk, SKU, atau barcode..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none"
              >
                <option value="all">Semua Kategori</option>
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setOnlyLowStock(!onlyLowStock)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                  onlyLowStock
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Stok Menipis ({lowStockProducts.length})
              </button>
            </div>

            {/* Mobile Product Cards */}
            <div className="md:hidden space-y-2.5">
              {filteredProducts.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-xs">
                  Tidak ada produk yang cocok dengan filter.
                </div>
              ) : (
                filteredProducts.map((prod) => {
                  const cat = categoryMap[prod.categoryId];
                  const isLow = prod.stock <= prod.minStock;
                  return (
                    <div
                      key={prod.id}
                      className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 overflow-hidden"
                            style={{
                              backgroundColor: cat ? `${cat.color}14` : '#f1f5f9',
                            }}
                          >
                            {prod.image ? (
                              <img src={prod.image} alt={prod.name} className="h-full w-full object-cover" />
                            ) : (
                              <IconGlyph
                                iconKey={prod.emoji}
                                className="h-5 w-5"
                                color={cat?.color ?? '#475569'}
                              />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">{prod.name}</p>
                            <p className="text-[11px] text-slate-400 font-mono">
                              {prod.sku} {cat ? `• ${cat.name}` : ''}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => openAdjustModal(prod)}
                          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] shrink-0 ${
                            prod.stock <= 0
                              ? 'bg-rose-100 text-rose-700'
                              : isLow
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {prod.stock} {prod.unit}
                        </button>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-extrabold text-slate-900">
                            {formatRupiah(prod.price)}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            HPP {formatRupiah(prod.costPrice)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => openAdjustModal(prod)}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1"
                          >
                            <ArrowDownUp className="h-3.5 w-3.5" />
                            Stok
                          </button>
                          <button
                            onClick={() => openEditProductModal(prod)}
                            className="p-2 rounded-xl bg-indigo-50 text-indigo-600"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => deleteProduct(prod.id)}
                            className="p-2 rounded-xl bg-rose-50 text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Tablet & Desktop Table */}
            <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                      <th className="py-3 px-4">Produk</th>
                      <th className="py-3 px-3">Kategori</th>
                      <th className="py-3 px-3 text-right">HPP</th>
                      <th className="py-3 px-3 text-right">Harga Jual</th>
                      <th className="py-3 px-3 text-center">Stok</th>
                      <th className="py-3 px-3 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredProducts.map((prod) => {
                      const cat = categoryMap[prod.categoryId];
                      const isLow = prod.stock <= prod.minStock;
                      const margin =
                        prod.price > 0
                          ? Math.round(((prod.price - prod.costPrice) / prod.price) * 100)
                          : 0;
                      return (
                        <tr key={prod.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <span
                                className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 overflow-hidden"
                                style={{
                                  backgroundColor: cat ? `${cat.color}14` : '#f1f5f9',
                                }}
                              >
                                {prod.image ? (
                                  <img src={prod.image} alt={prod.name} className="h-full w-full object-cover" />
                                ) : (
                                  <IconGlyph
                                    iconKey={prod.emoji}
                                    className="h-4.5 w-4.5"
                                    color={cat?.color ?? '#475569'}
                                  />
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 truncate max-w-[220px]">
                                  {prod.name}
                                </p>
                                <p className="text-[11px] text-slate-400 font-mono">
                                  {prod.sku} • {prod.barcode}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            {cat ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium text-[11px]">
                                <IconGlyph
                                  iconKey={cat.icon}
                                  className="h-3.5 w-3.5"
                                  color={cat.color}
                                />
                                <span>{cat.name}</span>
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-600">
                            {formatRupiah(prod.costPrice)}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <p className="font-bold text-slate-900">{formatRupiah(prod.price)}</p>
                            <p className="text-[10px] text-emerald-600">Margin {margin}%</p>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <button
                              onClick={() => openAdjustModal(prod)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold text-[11px] transition-colors ${
                                prod.stock <= 0
                                  ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                                  : isLow
                                    ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                              title="Klik untuk sesuaikan stok"
                            >
                              <span>
                                {prod.stock} {prod.unit}
                              </span>
                              <ArrowDownUp className="h-3 w-3" />
                            </button>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                prod.isActive
                                  ? 'bg-indigo-50 text-indigo-700'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {prod.isActive ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => openAdjustModal(prod)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                                title="Sesuaikan Stok"
                              >
                                <ArrowDownUp className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => openEditProductModal(prod)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                                title="Edit Produk"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => deleteProduct(prod.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title="Hapus Produk"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredProducts.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                          Tidak ada produk yang cocok dengan filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Categories */}
        {subTab === 'categories' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                onClick={() => openCatModal()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                <Plus className="h-4 w-4" />
                Tambah Kategori
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.categories.map((cat) => {
                const count = data.products.filter((p) => p.categoryId === cat.id).length;
                return (
                  <div
                    key={cat.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="h-11 w-11 rounded-xl flex items-center justify-center"
                        style={{ backgroundColor: `${cat.color}18` }}
                      >
                        <IconGlyph iconKey={cat.icon} className="h-5 w-5" color={cat.color} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{cat.name}</p>
                        <p className="text-xs text-slate-500">{count} produk</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openCatModal(cat)}
                        className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => deleteCategory(cat.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Stock Mutations */}
        {subTab === 'mutations' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-3 px-4">Waktu</th>
                    <th className="py-3 px-3">Produk</th>
                    <th className="py-3 px-3">Tipe</th>
                    <th className="py-3 px-3 text-right">Perubahan</th>
                    <th className="py-3 px-3 text-right">Stok Akhir</th>
                    <th className="py-3 px-4">Keterangan & Petugas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {data.stockMutations.slice(0, 100).map((mut) => {
                    const typeLabels: Record<StockMutationType, string> = {
                      restock: 'Restock Masuk',
                      sale: 'Penjualan',
                      void_return: 'Retur Void',
                      adjustment: 'Stock Opname',
                      damage: 'Rusak / Hilang',
                    };
                    return (
                      <tr key={mut.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                          {formatDateTime(mut.createdAt)}
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-900">
                          {mut.productName}
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-medium">
                            {typeLabels[mut.type]}
                          </span>
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-bold ${
                            mut.quantityChange >= 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {mut.quantityChange > 0 ? `+${mut.quantityChange}` : mut.quantityChange}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-slate-800">
                          {mut.stockAfter}
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-slate-700">{mut.reason}</p>
                          <p className="text-[11px] text-slate-400">Oleh: {mut.actorName}</p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Product Add/Edit Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden flex flex-col max-h-[92vh]"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Gambar Produk</label>
                <div className="flex items-center gap-3">
                  <div className="h-16 w-16 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                    {pImage ? (
                      <img src={pImage} alt="Preview produk" className="h-full w-full object-cover" />
                    ) : (
                      <ImagePlus className="h-6 w-6 text-slate-400" />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-semibold cursor-pointer hover:bg-indigo-100">
                      {pImage ? 'Ganti Gambar' : 'Upload Gambar'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          handleProductImageChange(e.target.files?.[0]);
                          e.currentTarget.value = '';
                        }}
                      />
                    </label>
                    {pImage && (
                      <button
                        type="button"
                        onClick={() => setPImage('')}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">JPG/PNG, otomatis diperkecil.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Nama Produk *</label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Contoh: Es Kopi Susu Aren"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kategori</label>
                  <select
                    value={pCatId}
                    onChange={(e) => setPCatId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Satuan</label>
                  <input
                    type="text"
                    value={pUnit}
                    onChange={(e) => setPUnit(e.target.value)}
                    placeholder="pcs / cup / porsi / kg"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">SKU</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={pSku}
                      onChange={(e) => setPSku(e.target.value)}
                      placeholder="Otomatis jika kosong"
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setPSku(generateSku(pName))}
                      className="px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                      title="Generate SKU"
                    >
                      <Sparkles className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Barcode</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={pBarcode}
                      onChange={(e) => setPBarcode(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setPBarcode(generateBarcode())}
                      className="px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                      title="Generate Barcode"
                    >
                      <Sparkles className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Harga Beli / HPP (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pCost}
                    onChange={(e) => setPCost(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Harga Jual (Rp) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={pPrice}
                    onChange={(e) => setPPrice(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <p className="text-[11px] text-emerald-600 mt-1">
                    Estimasi Laba: {formatRupiah(pPrice - pCost)} ({marginPercent}%)
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {editingProduct ? 'Stok Saat Ini' : 'Stok Awal'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pStock}
                    onChange={(e) => setPStock(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Batas Peringatan Stok Minimum
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pMinStock}
                    onChange={(e) => setPMinStock(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pActive}
                  onChange={(e) => setPActive(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="font-semibold text-slate-700">
                  Produk Aktif (tampil di halaman kasir)
                </span>
              </label>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-white"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                Simpan Produk
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmAdjust}
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Penyesuaian Stok</h3>
                <p className="text-xs text-slate-500">
                  {adjustTarget.name} (Stok saat ini: {adjustTarget.stock} {adjustTarget.unit})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setAdjMode('add');
                  setAdjType('restock');
                }}
                className={`py-2.5 rounded-xl border text-xs font-bold ${
                  adjMode === 'add'
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                + Tambah Stok
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdjMode('sub');
                  setAdjType('adjustment');
                }}
                className={`py-2.5 rounded-xl border text-xs font-bold ${
                  adjMode === 'sub'
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                - Kurangi Stok
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Jenis Mutasi</label>
                <select
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value as StockMutationType)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {adjMode === 'add' ? (
                    <>
                      <option value="restock">Restock / Pembelian Supplier</option>
                      <option value="adjustment">Koreksi Opname (+)</option>
                    </>
                  ) : (
                    <>
                      <option value="adjustment">Koreksi Opname (-)</option>
                      <option value="damage">Barang Rusak / Kedaluwarsa / Hilang</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Jumlah ({adjustTarget.unit})
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={adjQty}
                  onChange={(e) => setAdjQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-bold"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Stok setelah penyesuaian:{' '}
                  <span className="font-bold text-slate-900">
                    {Math.max(
                      0,
                      adjustTarget.stock + (adjMode === 'add' ? adjQty : -adjQty)
                    )}{' '}
                    {adjustTarget.unit}
                  </span>
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Alasan / Catatan</label>
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="Contoh: Kiriman supplier PT Maju, atau stok opname"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCategory}
            className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">
              {editingCat ? 'Edit Kategori' : 'Tambah Kategori'}
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Kategori *</label>
                <input
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Ikon Kategori</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ICON_OPTIONS.map((opt) => {
                      const IconComp = opt.Icon;
                      const active = cIcon === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          title={opt.label}
                          onClick={() => setCIcon(opt.key)}
                          className={`h-9 w-9 rounded-xl flex items-center justify-center border transition-all ${
                            active
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <IconComp className="h-4 w-4" />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Warna Label</label>
                  <input
                    type="color"
                    value={cColor}
                    onChange={(e) => setCColor(e.target.value)}
                    className="w-full h-9 rounded-xl border border-slate-300 p-1 cursor-pointer"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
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
    </div>
  );
}
