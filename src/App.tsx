import { ToastContainer } from './components/Common/ToastContainer';
import { CustomersView } from './components/Customers/CustomersView';
import { InventoryView } from './components/Inventory/InventoryView';
import { Sidebar } from './components/Layout/Sidebar';
import { PosView } from './components/POS/PosView';
import { ReportsView } from './components/Reports/ReportsView';
import { SettingsView } from './components/Settings/SettingsView';
import { ShiftsView } from './components/Shifts/ShiftsView';
import { TransactionsView } from './components/Transactions/TransactionsView';
import { OrderOnlineView } from './components/Order/OrderOnlineView';
import { LoginView } from './components/Auth/LoginView';
import { PosProvider, usePos } from './context/PosContext';

function AppShell() {
  const { activeTab, data, isAuthed } = usePos();

  if (activeTab === 'order') {
    return (
      <div className="h-dvh w-screen overflow-hidden bg-slate-50">
        <OrderOnlineView />
        <ToastContainer />
      </div>
    );
  }

  if (!isAuthed) {
    return (
      <>
        <LoginView />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-slate-100">
      <Sidebar />
      <main className="flex-1 min-w-0 h-full overflow-hidden pt-14 md:pt-0">
        {activeTab === 'pos' && <PosView />}
        {activeTab === 'transactions' && <TransactionsView />}
        {activeTab === 'inventory' && <InventoryView />}
        {activeTab === 'customers' && <CustomersView />}
        {activeTab === 'shifts' && <ShiftsView />}
        {activeTab === 'reports' && <ReportsView />}
        {activeTab === 'settings' && <SettingsView key={JSON.stringify(data.settings)} />}
      </main>
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <PosProvider>
      <AppShell />
    </PosProvider>
  );
}
