import { Store, LogIn } from 'lucide-react';
import { useState } from 'react';
import { usePos } from '../../context/PosContext';

export function LoginView() {
  const { data, login, activeCashier } = usePos();
  const cashiers = data.cashiers.filter((c) => c.isActive);
  const [cashierId, setCashierId] = useState(activeCashier.id || cashiers[0]?.id || '');
  const [pin, setPin] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashierId) return;
    login(cashierId, pin);
  };

  return (
    <div className="min-h-dvh bg-slate-100 flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-3xl border border-slate-200 shadow-xl p-6 space-y-5">
        <div className="text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-200">
            <Store className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900">{data.settings.storeName || 'eKasir POS'}</h1>
          <p className="text-sm text-slate-500 mt-1">Masuk untuk membuka dashboard kasir</p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kasir</label>
            <select
              value={cashierId}
              onChange={(e) => setCashierId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {cashiers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.role})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">PIN</label>
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Masukkan PIN"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              autoFocus
            />
          </div>
        </div>

        <button type="submit" className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold">
          <LogIn className="h-4 w-4" />
          Masuk
        </button>


      </form>
    </div>
  );
}
