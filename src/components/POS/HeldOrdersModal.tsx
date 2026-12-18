import { Clock, Play, Trash2, X } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { formatDateTime, formatRupiah } from '../../utils/format';

interface HeldOrdersModalProps {
  open: boolean;
  onClose: () => void;
}

export function HeldOrdersModal({ open, onClose }: HeldOrdersModalProps) {
  const { data, resumeHeldOrder, deleteHeldOrder } = usePos();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[85dvh] pb-safe sm:pb-0">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-bold text-slate-900">Pesanan Tersimpan (Hold)</h3>
            <p className="text-xs text-slate-500">
              Panggil kembali transaksi yang ditunda sementara
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {data.heldOrders.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <Clock className="h-10 w-10 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-medium text-slate-600">Belum ada pesanan ditunda</p>
              <p className="text-xs mt-1">
                Gunakan tombol &ldquo;Simpan / Hold&rdquo; di keranjang untuk menunda pesanan.
              </p>
            </div>
          ) : (
            data.heldOrders.map((hold) => {
              const totalQty = hold.items.reduce((s, i) => s + i.quantity, 0);
              const estTotal = hold.items.reduce((s, i) => s + i.price * i.quantity, 0);
              return (
                <div
                  key={hold.id}
                  className="rounded-xl border border-slate-200 p-4 hover:border-indigo-300 transition-colors bg-slate-50/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{hold.label}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatDateTime(hold.createdAt)} • {hold.cashierName}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-indigo-700">
                      {formatRupiah(estTotal)}
                    </span>
                  </div>

                  <div className="mt-2.5 text-xs text-slate-600 space-y-0.5">
                    {hold.items.slice(0, 3).map((item) => (
                      <p key={item.productId} className="truncate">
                        • {item.name} ({item.quantity} {item.unit})
                      </p>
                    ))}
                    {hold.items.length > 3 && (
                      <p className="text-slate-400">+{hold.items.length - 3} item lainnya</p>
                    )}
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">
                      Total {totalQty} item
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => deleteHeldOrder(hold.id)}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Hapus pesanan tunda"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => {
                          resumeHeldOrder(hold.id);
                          onClose();
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Panggil ke Kasir
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
