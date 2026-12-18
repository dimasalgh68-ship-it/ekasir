import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Lock,
  Play,
  Plus,
  Wallet,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { usePos } from '../../context/PosContext';
import type { CashMovementType } from '../../types/pos';
import { formatDateTime, formatRupiah } from '../../utils/format';

export function ShiftsView() {
  const {
    data,
    activeShift,
    openShift,
    closeShift,
    addCashMovement,
    getShiftSummary,
  } = usePos();

  // Open Shift Modal
  const [openModal, setOpenModal] = useState(false);
  const [openingCash, setOpeningCash] = useState<number>(500000);
  const [shiftNote, setShiftNote] = useState('Shift Reguler');

  // Close Shift Modal
  const [closeModal, setCloseModal] = useState(false);
  const [actualCash, setActualCash] = useState<number>(0);
  const [closeNote, setCloseNote] = useState('');

  // Cash Movement Modal
  const [moveModal, setMoveModal] = useState(false);
  const [moveType, setMoveType] = useState<CashMovementType>('out');
  const [moveAmount, setMoveAmount] = useState<number>(0);
  const [moveCategory, setMoveCategory] = useState('Operasional');
  const [moveNote, setMoveNote] = useState('');

  const activeSummary = activeShift ? getShiftSummary(activeShift.id) : null;
  const activeMovements = activeShift
    ? data.cashMovements.filter((m) => m.shiftId === activeShift.id)
    : [];

  const handleOpenShift = (e: React.FormEvent) => {
    e.preventDefault();
    openShift(openingCash, shiftNote);
    setOpenModal(false);
  };

  const handleStartCloseShift = () => {
    if (!activeSummary) return;
    setActualCash(activeSummary.expectedCash);
    setCloseNote('');
    setCloseModal(true);
  };

  const handleConfirmCloseShift = (e: React.FormEvent) => {
    e.preventDefault();
    closeShift(actualCash, closeNote);
    setCloseModal(false);
  };

  const handleSaveMovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (moveAmount <= 0) return;
    addCashMovement(moveType, moveAmount, moveCategory, moveNote);
    setMoveAmount(0);
    setMoveNote('');
    setMoveModal(false);
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-4 sm:p-6 pb-24 md:pb-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Shift Kasir & Arus Kas</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola modal awal laci kasir, catat kas masuk/keluar operasional, dan rekap tutup shift.
            </p>
          </div>
          {activeShift ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setMoveModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
              >
                <Plus className="h-4 w-4 text-indigo-600" />
                Catat Kas Masuk / Keluar
              </button>
              <button
                onClick={handleStartCloseShift}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm"
              >
                <Lock className="h-4 w-4" />
                Tutup Shift Kasir
              </button>
            </div>
          ) : (
            <button
              onClick={() => setOpenModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
            >
              <Play className="h-4 w-4" />
              Buka Shift Kasir
            </button>
          )}
        </div>

        {/* Active Shift Panel */}
        {activeShift && activeSummary ? (
          <div className="bg-white rounded-2xl border border-emerald-200 shadow-xs overflow-hidden">
            <div className="px-6 py-4 bg-emerald-50/70 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-emerald-950">Shift Sedang Aktif</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-200/70 text-emerald-900 text-[10px] font-bold uppercase">
                      OPEN
                    </span>
                  </div>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Kasir: {activeShift.cashierName} • Dibuka {formatDateTime(activeShift.openedAt)}
                    {activeShift.note ? ` • ${activeShift.note}` : ''}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium text-emerald-700">
                  Estimasi Uang Tunai di Laci
                </p>
                <p className="text-2xl font-extrabold text-emerald-950">
                  {formatRupiah(activeSummary.expectedCash)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 p-2">
              <div className="p-3">
                <p className="text-[11px] text-slate-500">Modal Awal</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {formatRupiah(activeShift.openingCash)}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[11px] text-slate-500">Penjualan Tunai</p>
                <p className="text-sm font-bold text-emerald-700 mt-0.5">
                  +{formatRupiah(activeSummary.cashSales)}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[11px] text-slate-500">Non-Tunai (QRIS/EDC)</p>
                <p className="text-sm font-bold text-indigo-700 mt-0.5">
                  {formatRupiah(activeSummary.nonCashSales)}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[11px] text-slate-500">Kas Masuk Lain</p>
                <p className="text-sm font-bold text-emerald-600 mt-0.5">
                  +{formatRupiah(activeSummary.cashIn)}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[11px] text-slate-500">Kas Keluar</p>
                <p className="text-sm font-bold text-rose-600 mt-0.5">
                  -{formatRupiah(activeSummary.cashOut)}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[11px] text-slate-500">Jumlah Transaksi</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {activeSummary.transactionCount} selesai
                </p>
              </div>
            </div>

            {/* Active Shift Cash Movements */}
            <div className="border-t border-slate-100 p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Catatan Arus Kas Shift Ini
              </h3>
              {activeMovements.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">
                  Belum ada kas masuk/keluar non-penjualan pada shift ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeMovements.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                            m.type === 'in'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {m.type === 'in' ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">
                            {m.category} {m.note ? `— ${m.note}` : ''}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {formatDateTime(m.createdAt)} • {m.actorName}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-extrabold ${
                          m.type === 'in' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {m.type === 'in' ? '+' : '-'}
                        {formatRupiah(m.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Wallet className="h-8 w-8 text-amber-600" />
              <div>
                <p className="text-sm font-bold text-amber-950">Belum Ada Shift Kasir yang Dibuka</p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Buka shift untuk mencatat modal awal laci kasir dan melacak arus kas harian.
                </p>
              </div>
            </div>
            <button
              onClick={() => setOpenModal(true)}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
            >
              Buka Shift Sekarang
            </button>
          </div>
        )}

        {/* Shift History */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">Riwayat Shift Kasir</h2>
          </div>

          {/* Mobile Shift Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {data.shifts.map((shift) => {
              const live = getShiftSummary(shift.id);
              const expected = shift.expectedCash ?? live.expectedCash;
              return (
                <div key={shift.id} className="p-4 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{shift.cashierName}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatDateTime(shift.openedAt)}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        shift.status === 'open'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {shift.status === 'open' ? 'Aktif' : 'Selesai'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                    <div>
                      <p className="text-slate-400">Modal</p>
                      <p className="font-bold text-slate-800">{formatRupiah(shift.openingCash)}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Kas Sistem</p>
                      <p className="font-bold text-slate-900">{formatRupiah(expected)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-slate-400">Selisih</p>
                      <p
                        className={`font-bold ${
                          shift.difference === undefined
                            ? 'text-slate-400'
                            : shift.difference === 0
                              ? 'text-emerald-600'
                              : 'text-rose-600'
                        }`}
                      >
                        {shift.difference !== undefined ? formatRupiah(shift.difference) : '-'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">Kasir & Waktu</th>
                  <th className="py-3 px-3 text-right">Modal Awal</th>
                  <th className="py-3 px-3 text-right">Kas Sistem</th>
                  <th className="py-3 px-3 text-right">Kas Aktual</th>
                  <th className="py-3 px-3 text-right">Selisih</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {data.shifts.map((shift) => {
                  const live = getShiftSummary(shift.id);
                  const expected = shift.expectedCash ?? live.expectedCash;
                  return (
                    <tr key={shift.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">{shift.cashierName}</p>
                        <p className="text-[11px] text-slate-400">
                          Buka: {formatDateTime(shift.openedAt)}
                          {shift.closedAt ? ` • Tutup: ${formatDateTime(shift.closedAt)}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-medium">
                        {formatRupiah(shift.openingCash)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900">
                        {formatRupiah(expected)}
                      </td>
                      <td className="py-3 px-3 text-right font-medium">
                        {shift.actualCash !== undefined ? formatRupiah(shift.actualCash) : '-'}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-bold ${
                          shift.difference === undefined
                            ? 'text-slate-400'
                            : shift.difference === 0
                              ? 'text-emerald-600'
                              : 'text-rose-600'
                        }`}
                      >
                        {shift.difference !== undefined ? formatRupiah(shift.difference) : '-'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            shift.status === 'open'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {shift.status === 'open' ? 'Aktif' : 'Selesai'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Open Shift Modal */}
      {openModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleOpenShift}
            className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Buka Shift Kasir</h3>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Modal Awal Laci Kas (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={openingCash}
                  onChange={(e) => setOpeningCash(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Keterangan Shift</label>
                <input
                  type="text"
                  value={shiftNote}
                  onChange={(e) => setShiftNote(e.target.value)}
                  placeholder="Contoh: Shift Pagi / Shift Sore"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Buka Shift
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Close Shift Modal */}
      {closeModal && activeSummary && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmCloseShift}
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Rekap & Tutup Shift</h3>
              <button
                type="button"
                onClick={() => setCloseModal(false)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Kas Seharusnya (Sistem)</span>
                <span className="font-extrabold text-slate-900">
                  {formatRupiah(activeSummary.expectedCash)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Penjualan Non-Tunai</span>
                <span className="font-semibold text-indigo-700">
                  {formatRupiah(activeSummary.nonCashSales)}
                </span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Hitung Uang Tunai Fisik di Laci (Rp) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={actualCash}
                  onChange={(e) => setActualCash(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base font-bold"
                />
                <p
                  className={`mt-1 font-semibold ${
                    actualCash - activeSummary.expectedCash === 0
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                  }`}
                >
                  Selisih: {formatRupiah(actualCash - activeSummary.expectedCash)}
                </p>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Catatan Tutup Shift
                </label>
                <input
                  type="text"
                  value={closeNote}
                  onChange={(e) => setCloseNote(e.target.value)}
                  placeholder="Catatan serah terima atau penjelasan selisih"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCloseModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Konfirmasi Tutup Shift
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cash Movement Modal */}
      {moveModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveMovement}
            className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Catat Arus Kas</h3>
              <button
                type="button"
                onClick={() => setMoveModal(false)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMoveType('in');
                  setMoveCategory('Tambah Modal');
                }}
                className={`py-2 rounded-xl border text-xs font-bold ${
                  moveType === 'in'
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                + Kas Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoveType('out');
                  setMoveCategory('Operasional');
                }}
                className={`py-2 rounded-xl border text-xs font-bold ${
                  moveType === 'out'
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                - Kas Keluar
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nominal (Rp) *</label>
                <input
                  type="number"
                  min={100}
                  required
                  value={moveAmount || ''}
                  onChange={(e) => setMoveAmount(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kategori</label>
                <input
                  type="text"
                  value={moveCategory}
                  onChange={(e) => setMoveCategory(e.target.value)}
                  placeholder="Operasional, Belanja Bahan, dll"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Keterangan</label>
                <input
                  type="text"
                  value={moveNote}
                  onChange={(e) => setMoveNote(e.target.value)}
                  placeholder="Detail pengeluaran / pemasukan"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMoveModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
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
