import type { CashierUser, PersistedPosData, StoreSettings } from '../types/pos';

export const DEFAULT_CASHIERS: CashierUser[] = [
  { id: 'usr_admin', name: 'Admin', role: 'admin', pin: '1234', isActive: true },
  { id: 'usr_kasir1', name: 'Kasir', role: 'kasir', pin: '0000', isActive: true },
];

const ENV_KQRIS_API_KEY = (import.meta.env.VITE_KQRIS_API_KEY as string | undefined)?.trim() ?? '';
const ENV_KQRIS_PROVIDER =
  (import.meta.env.VITE_KQRIS_DEFAULT_PROVIDER as string | undefined)?.trim() ?? '';

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Toko Saya',
  storeTagline: '',
  address: '',
  phone: '',
  taxEnabled: false,
  taxRate: 11,
  serviceChargeDefault: 0,
  receiptWidth: '80mm',
  receiptFooter: 'Terima kasih atas kunjungan Anda!',
  autoPrintReceipt: false,
  pointsPerRupiah: 10000,
  kqrisEnabled: Boolean(ENV_KQRIS_API_KEY),
  kqrisBaseUrl: 'https://kqris.web.id',
  kqrisApiKey: ENV_KQRIS_API_KEY,
  kqrisDefaultProvider: ENV_KQRIS_PROVIDER,
  kqrisAutoPoll: true,
};

export function createInitialSeedData(): PersistedPosData {
  return {
    products: [],
    categories: [],
    customers: [],
    transactions: [],
    customerOrders: [],
    heldOrders: [],
    stockMutations: [],
    shifts: [],
    cashMovements: [],
    cashiers: DEFAULT_CASHIERS,
    activeCashierId: 'usr_admin',
    settings: DEFAULT_SETTINGS,
  };
}
