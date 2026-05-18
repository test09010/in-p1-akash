import React, { useState, useEffect } from 'react';
import { ShoppingBag, Lock, Crown, Loader2, ArrowRight, LayoutDashboard, Package, History, Users, LogOut, ShieldCheck, X, TrendingUp, Truck, PieChart, PlusSquare, List, AlertTriangle, Wallet, Search } from 'lucide-react';
import { ref, onValue } from 'firebase/database';
import { db, AUTH_PIN } from './lib/firebase';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import StockForm from './components/StockForm';
import StockList from './components/StockList';
import SalesForm from './components/SalesForm';
import HistoryList from './components/HistoryList';
import CustomerList from './components/CustomerList';
import ProfitAnalytics from './components/ProfitAnalytics';

// Steadfast Components (to be created)
import SteadfastDashboard from './components/steadfast/SteadfastDashboard';
import AddParcel from './components/steadfast/AddParcel';
import Consignments from './components/steadfast/Consignments';
import FraudChecker from './components/steadfast/FraudChecker';
import Balance from './components/steadfast/Balance';
import SearchConsignment from './components/steadfast/SearchConsignment';

import { Stats, Product, Sale } from './types';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem('hm_auth') === 'true' || localStorage.getItem('hm_admin') === 'true';
  });
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    return localStorage.getItem('hm_admin') === 'true';
  });
  const [isMasterAdmin, setIsMasterAdmin] = useState<boolean>(() => {
    return localStorage.getItem('hm_master') === 'true';
  });
  const [currentAdmin, setCurrentAdmin] = useState<string>(() => {
    return localStorage.getItem('hm_admin_name') || '';
  });
  const [pin, setPin] = useState('');
  const [adminPin, setAdminPin] = useState('');
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [init, setInit] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [steadfastSubTab, setSteadfastSubTab] = useState('dashboard');
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [error, setError] = useState('');
  const [adminError, setAdminError] = useState('');
  const [stats, setStats] = useState<Stats>({
    totalProductCount: 0,
    totalStockValue: 0,
    totalSales: 0,
    totalProfit: 0,
    todayProfit: 0
  });

  const ADMIN_ACCOUNTS: Record<string, string> = {
    'akash365': 'Mr. ABUHURIRA',
    'arif222': 'Mr. ARIF',
    'tuli999': 'MRS. TULI',
    'farid555': 'MR. FARID'
  };

  useEffect(() => {
    setInit(true);
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin === AUTH_PIN) {
      setIsAuthenticated(true);
      sessionStorage.setItem('hm_auth', 'true');
      setError('');
    } else {
      setError('Invalid Access PIN. Access Denied.');
      setPin('');
    }
  };

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const adminName = ADMIN_ACCOUNTS[adminPin];
    if (adminName) {
      setIsAdmin(true);
      const master = adminPin === 'akash365';
      setIsMasterAdmin(master);
      setIsAuthenticated(true);
      setCurrentAdmin(adminName);
      localStorage.setItem('hm_admin', 'true');
      localStorage.setItem('hm_master', master ? 'true' : 'false');
      localStorage.setItem('hm_admin_name', adminName);
      setShowAdminLogin(false);
      setAdminPin('');
      setAdminError('');
    } else {
      setAdminError('Invalid Admin Password');
      setAdminPin('');
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setIsAdmin(false);
    setIsMasterAdmin(false);
    setCurrentAdmin('');
    sessionStorage.removeItem('hm_auth');
    localStorage.removeItem('hm_admin');
    localStorage.removeItem('hm_master');
    localStorage.removeItem('hm_admin_name');
  };

  const toggleAdmin = () => {
    if (isAdmin) {
      setIsAdmin(false);
      setIsMasterAdmin(false);
      localStorage.removeItem('hm_admin');
      localStorage.removeItem('hm_master');
    } else {
      setShowAdminLogin(true);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;

    // Listen to products for stock count and value
    const productsRef = ref(db, 'products');
    const unsubProducts = onValue(productsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const products = Object.values(data) as Product[];
        const totalCount = products.length;
        const totalValue = products.reduce((acc, p) => acc + ((p.unitPrice || 0) * (p.quantity || 0)), 0);
        
        setStats(prev => ({ 
          ...prev, 
          totalProductCount: totalCount, 
          totalStockValue: totalValue 
        }));
      } else {
        setStats(prev => ({ ...prev, totalProductCount: 0, totalStockValue: 0 }));
      }
    });

    // Listen to sales for total sales and profit
    const salesRef = ref(db, 'sales');
    const unsubSales = onValue(salesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const sales = Object.values(data) as Sale[];
        const totalSalesAmt = sales.reduce((acc, s) => acc + (s.totalSalePrice || 0), 0);
        const totalProfitAmt = sales.reduce((acc, s) => acc + (s.totalProfit || 0), 0);
        
        // Calculate today's profit using local date
        const today = new Date().toLocaleDateString('en-CA'); // yyyy-mm-dd
        const todayProfitAmt = sales.reduce((acc, s) => {
          const saleDate = s.date ? new Date(s.date).toLocaleDateString('en-CA') : '';
          return saleDate === today ? acc + (s.totalProfit || 0) : acc;
        }, 0);
        
        setStats(prev => ({ 
          ...prev, 
          totalSales: totalSalesAmt,
          totalProfit: totalProfitAmt,
          todayProfit: todayProfitAmt
        }));
      } else {
        setStats(prev => ({ ...prev, totalSales: 0, totalProfit: 0, todayProfit: 0 }));
      }
    });

    return () => {
      unsubProducts();
      unsubSales();
    };
  }, [isAuthenticated]);

  if (!init) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-slate-200 border-t-blue-900 rounded-full animate-spin"></div>
          <Crown className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 text-blue-900" />
        </div>
        <p className="mt-4 text-slate-500 font-bold tracking-[0.2em] uppercase text-[10px]">Polishing the Chrome...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 relative overflow-hidden text-slate-900 font-sans">
        {/* Background Decorative Elements */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-900/5 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-slate-900/10 blur-[120px] rounded-full"></div>

        <div className="max-w-md w-full immersive-card border-slate-100 p-8 text-center space-y-8 relative z-10">
          <div className="flex justify-center">
            <div className="p-1 bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-2xl shadow-blue-900/10">
              <img 
                src="https://i.ibb.co.com/ccQyJLwn/Whats-App-Image-2026-02-07-at-4-17-41-PM.jpg" 
                className="w-24 h-24 object-contain" 
                alt="Inventory Demo Logo" 
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = 'https://img.icons8.com/color/96/honey.png';
                }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight glitch-text">Inventory Demo</h1>
            <p className="text-blue-900 font-bold tracking-[0.3em] uppercase text-[10px]">Premium Inventory Database</p>
          </div>

          <form onSubmit={handleLogin} className="py-4 space-y-4">
            <div className="space-y-1 text-left">
              <label className="text-[10px] text-slate-400 uppercase tracking-widest ml-1 font-black">Secure Passcode</label>
              <input
                type="password"
                required
                className="immersive-input w-full text-center text-2xl tracking-[0.2em] font-mono"
                placeholder="••••••••"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
              />
              {error && <p className="text-red-500 text-[10px] uppercase font-bold text-center mt-2 tracking-wider">{error}</p>}
            </div>
            
            <button
              type="submit"
              className="immersive-button-primary w-full flex items-center justify-center gap-3 py-4"
            >
              <Lock className="w-4 h-4" />
              Enter Warehouse
              <ArrowRight className="w-4 h-4 ml-2 opacity-50" />
            </button>
          </form>

          <div className="pt-8 border-t border-slate-100">
             <p className="text-[10px] text-slate-400 uppercase font-black tracking-widest opacity-80 flex items-center justify-center gap-2">
                <ShieldCheck className="w-3 h-3 text-blue-900" />
                Design By <span className="text-blue-900 bg-blue-50 px-2 py-0.5 rounded shadow-sm border border-blue-100">MR. ABUHURIRA</span>
             </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden border-4 border-white">
      {/* Sidebar Navigation */}
      <aside className="w-24 bg-white border-r border-slate-100 flex flex-col items-center py-8 space-y-10 shrink-0">
        <div className="w-14 h-14 rounded-full border border-slate-100 flex items-center justify-center overflow-hidden shadow-lg shadow-blue-900/5 active:scale-95 transition-transform cursor-pointer bg-white group">
          <img 
            src="https://i.ibb.co.com/ccQyJLwn/Whats-App-Image-2026-02-07-at-4-17-41-PM.jpg" 
            alt="HM" 
            className="w-full h-full object-contain p-1 group-hover:scale-110 transition-transform"
            referrerPolicy="no-referrer"
            onError={(e) => {
              (e.target as HTMLImageElement).src = 'https://img.icons8.com/color/48/honey.png';
            }}
          />
        </div>
        <nav className="flex flex-col space-y-6">
          {[
            { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
            { id: 'stock', icon: Package, label: 'Add Stock' },
            { id: 'inventory', icon: Crown, label: 'Inventory' },
            { id: 'sales', icon: ShoppingBag, label: 'Cash Sale' },
            { id: 'history', icon: History, label: 'Sale History' },
            { id: 'profit', icon: TrendingUp, label: 'Profit' },
            { id: 'customers', icon: Users, label: 'Parties' },
            { id: 'steadfast', icon: Truck, label: 'Steadfast' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "p-4 rounded-2xl transition-all cursor-pointer group relative",
                activeTab === tab.id 
                  ? "bg-blue-900 text-white shadow-xl shadow-blue-900/20" 
                  : "text-slate-300 hover:text-blue-900 hover:bg-blue-50"
              )}
            >
              <tab.icon className="w-6 h-6" />
              {activeTab === tab.id && (
                 <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-white rounded-r-full" />
              )}
              {/* Tooltip */}
              <div className="absolute left-20 top-1/2 -translate-y-1/2 bg-slate-900 text-white text-[10px] font-black px-3 py-2 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none uppercase tracking-widest z-50 whitespace-nowrap shadow-2xl">
                {tab.label}
              </div>
            </button>
          ))}
        </nav>
        
        <div className="mt-auto flex flex-col items-center gap-6">
           <button 
            onClick={toggleAdmin}
            className={cn(
              "p-4 rounded-full transition-all",
              isAdmin ? "bg-blue-900 text-white shadow-xl shadow-blue-900/20" : "text-slate-300 hover:text-blue-900"
            )}
            title={isAdmin ? "Admin Active" : "Admin Login"}
          >
            <ShieldCheck className="w-6 h-6" />
          </button>
           <button 
            onClick={handleLogout}
            className="p-4 text-slate-300 hover:text-red-500 transition-colors"
          >
            <LogOut className="w-6 h-6" />
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0">
        <Header activeTab={activeTab} setActiveTab={setActiveTab} />
        
        <div className="flex-1 p-8 overflow-y-auto scrollbar-thin scrollbar-thumb-blue-900/20 scrollbar-track-transparent relative">
          <div className="max-w-7xl mx-auto">
            {activeTab === 'dashboard' && <Dashboard stats={stats} isAdmin={isAdmin} currentAdmin={currentAdmin} isMasterAdmin={isMasterAdmin} />}
            {activeTab === 'stock' && <StockForm isAdmin={isAdmin} currentAdmin={currentAdmin} isMasterAdmin={isMasterAdmin} />}
            {activeTab === 'inventory' && <StockList isAdmin={isAdmin} isMasterAdmin={isMasterAdmin} />}
            {activeTab === 'sales' && (
              <SalesForm 
                isAdmin={isAdmin} 
                currentAdmin={currentAdmin} 
                isMasterAdmin={isMasterAdmin}
                editingSale={editingSale}
                onCancelEdit={() => {
                  setEditingSale(null);
                  setActiveTab('history');
                }}
                onSuccess={() => {
                  setEditingSale(null);
                  setActiveTab('history');
                }}
              />
            )}
            {activeTab === 'history' && (
              <HistoryList 
                isAdmin={isAdmin} 
                isMasterAdmin={isMasterAdmin} 
                onEditSale={(sale) => {
                  setEditingSale(sale);
                  setActiveTab('sales');
                }}
              />
            )}
            {activeTab === 'profit' && <ProfitAnalytics isAdmin={isAdmin} isMasterAdmin={isMasterAdmin} />}
            {activeTab === 'customers' && <CustomerList isAdmin={isAdmin} isMasterAdmin={isMasterAdmin} />}
            
            {activeTab === 'steadfast' && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 overflow-x-auto pb-4 scrollbar-hide">
                  {[
                    { id: 'dashboard', icon: PieChart, label: 'Dashboard' },
                    { id: 'add', icon: PlusSquare, label: 'Add Parcel' },
                    { id: 'consignments', icon: List, label: 'Consignments' },
                    { id: 'fraud', icon: AlertTriangle, label: 'Fraud Checker' },
                    { id: 'balance', icon: Wallet, label: 'Balance' },
                    { id: 'search', icon: Search, label: 'Search' },
                  ].map((sub) => (
                    <button
                      key={sub.id}
                      onClick={() => setSteadfastSubTab(sub.id)}
                      className={cn(
                        "flex items-center gap-2 px-6 py-3 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all shrink-0 border-2",
                        steadfastSubTab === sub.id
                          ? "bg-blue-900 border-blue-900 text-white shadow-lg shadow-blue-900/20"
                          : "bg-white border-slate-100 text-slate-400 hover:border-blue-900/10 hover:text-blue-900"
                      )}
                    >
                      <sub.icon className="w-4 h-4" />
                      {sub.label}
                    </button>
                  ))}
                </div>
                
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                  {steadfastSubTab === 'dashboard' && <SteadfastDashboard setTab={setSteadfastSubTab} />}
                  {steadfastSubTab === 'add' && <AddParcel onSuccess={() => setSteadfastSubTab('consignments')} />}
                  {steadfastSubTab === 'consignments' && <Consignments />}
                  {steadfastSubTab === 'fraud' && <FraudChecker />}
                  {steadfastSubTab === 'balance' && <Balance />}
                  {steadfastSubTab === 'search' && <SearchConsignment />}
                </div>
              </div>
            )}
          </div>

          {/* Admin Login Modal */}
          {showAdminLogin && (
            <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4">
              <div className="bg-white border border-slate-100 p-8 rounded-[2.5rem] w-full max-w-sm space-y-6 shadow-2xl relative animate-in zoom-in-95 duration-300">
                <button 
                  onClick={() => setShowAdminLogin(false)}
                  className="absolute top-6 right-6 text-slate-300 hover:text-red-500 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
                <div className="text-center space-y-2">
                  <div className="w-16 h-16 bg-blue-50 rounded-3xl flex items-center justify-center text-blue-900 mx-auto">
                    <ShieldCheck className="w-8 h-8" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 uppercase tracking-widest font-serif">Admin Authorization</h3>
                  <p className="text-[10px] text-blue-600 uppercase tracking-widest font-black">Secure Access Required</p>
                </div>

                <form onSubmit={handleAdminLogin} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 uppercase tracking-widest ml-1 font-black">Admin Credentials</label>
                    <input
                      type="password"
                      autoFocus
                      required
                      placeholder="••••••••"
                      className="immersive-input w-full text-center tracking-[0.4em] font-mono text-slate-900 text-lg"
                      value={adminPin}
                      onChange={(e) => setAdminPin(e.target.value)}
                    />
                    {adminError && <p className="text-red-600 text-[10px] uppercase font-bold text-center mt-2">{adminError}</p>}
                  </div>
                  <button type="submit" className="immersive-button-primary w-full py-5 uppercase text-[10px] tracking-widest font-black">
                    Authorize Entry
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Floating Action Button for Sales on mobile screens */}
      <button 
          onClick={() => setActiveTab('sales')}
          className="md:hidden fixed bottom-8 right-8 w-16 h-16 bg-blue-900 text-white rounded-3xl shadow-2xl flex items-center justify-center z-50 animate-bounce active:scale-95 shadow-blue-900/40"
        >
          <ShoppingBag className="w-7 h-7" />
      </button>
    </div>
  );
}

// Simple cn helper since I can't easily import it here without risk
function cn(...classes: any[]) {
  return classes.filter(Boolean).join(' ');
}
