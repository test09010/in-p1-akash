import React, { useState, useEffect } from 'react';
import { PieChart, Truck, Hourglass, CheckCircle2, XCircle, AlertCircle, RefreshCw, PlusSquare, Printer, Wallet, Search, List } from 'lucide-react';
import { getBalance } from '../../lib/steadfast';
import { ref, onValue } from 'firebase/database';
import { db } from '../../lib/firebase';

interface DashboardProps {
  setTab: (tab: string) => void;
}

export default function SteadfastDashboard({ setTab }: DashboardProps) {
  const [balance, setBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [parcels, setParcels] = useState<any[]>([]);

  useEffect(() => {
    fetchBalance();
    
    const parcelsRef = ref(db, 'steadfast_consignments');
    const unsub = onValue(parcelsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setParcels(Object.values(data));
      } else {
        setParcels([]);
      }
    });

    return () => unsub();
  }, []);

  const fetchBalance = async () => {
    try {
      const data = await getBalance();
      if (data && data.current_balance !== undefined) {
        setBalance(data.current_balance);
      }
    } catch (err) {
      console.error('Failed to fetch balance', err);
    } finally {
      setLoading(false);
    }
  };

  const stats = [
    { label: 'Current Balance', value: balance !== null ? `৳ ${balance}` : '৳ 0.00', icon: Wallet, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Total Parcels', value: parcels.length, icon: Truck, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Pending Parcels', value: parcels.filter(p => p.status === 'pending').length, icon: Hourglass, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'Delivered', value: parcels.filter(p => p.status === 'delivered').length, icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Cancelled', value: parcels.filter(p => p.status === 'cancelled').length, icon: XCircle, color: 'text-red-600', bg: 'bg-red-50' },
    { label: 'Approval Pending', value: parcels.filter(p => p.status === 'approval_pending').length, icon: AlertCircle, color: 'text-slate-600', bg: 'bg-slate-50' },
    { label: 'In Review', value: parcels.filter(p => p.status === 'in_review').length, icon: RefreshCw, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: 'Exceptional', value: parcels.filter(p => p.status === 'exceptional').length, icon: AlertCircle, color: 'text-orange-600', bg: 'bg-orange-50' },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all group overflow-hidden relative">
            <div className={cn("absolute -right-4 -top-4 w-20 h-20 opacity-5 rounded-full transition-all group-hover:scale-150", stat.bg)}></div>
            <div className="flex items-center gap-4 relative z-10">
              <div className={cn("p-4 rounded-2xl", stat.bg, stat.color)}>
                <stat.icon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stat.label}</p>
                <h3 className="text-2xl font-black text-slate-900 mt-1">{stat.value}</h3>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Global Search Interface */}
      <div className="bg-blue-900 rounded-[2.5rem] p-8 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2"></div>
        <div className="relative z-10 space-y-6">
          <div>
            <h2 className="text-2xl font-serif font-bold">Search Consignment</h2>
            <p className="text-blue-100/60 text-[10px] font-black uppercase tracking-widest mt-1">Global Tracking Engine</p>
          </div>
          <div className="relative max-w-2xl">
            <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-blue-300 w-5 h-5" />
            <input 
              type="text" 
              placeholder="Enter Tracking Code, Invoice, Phone or Parcel ID..."
              className="w-full h-16 pl-14 pr-6 bg-white/10 border-2 border-white/10 rounded-2xl text-lg font-bold placeholder:text-white/30 focus:bg-white focus:text-slate-900 focus:border-white transition-all outline-none shadow-inner"
              onKeyUp={(e) => {
                if (e.key === 'Enter') setTab('search');
              }}
            />
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {[
          { label: 'Add Parcel', icon: PlusSquare, action: () => setTab('add'), color: 'bg-blue-600' },
          { label: 'Bulk Add', icon: List, action: () => {}, color: 'bg-indigo-600' },
          { label: 'Refresh Balance', icon: RefreshCw, action: fetchBalance, color: 'bg-emerald-600' },
          { label: 'Print Labels', icon: Printer, action: () => {}, color: 'bg-slate-900' },
          { label: 'Refresh All', icon: RefreshCw, action: () => window.location.reload(), color: 'bg-blue-900' },
        ].map((action, i) => (
          <button
            key={i}
            onClick={action.action}
            className="flex flex-col items-center justify-center p-6 bg-white border border-slate-100 rounded-3xl gap-3 hover:border-blue-900/20 hover:shadow-lg transition-all group active:scale-95"
          >
            <div className={cn("p-4 rounded-2xl text-white shadow-lg", action.color)}>
              <action.icon className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function cn(...classes: any[]) {
  return classes.filter(Boolean).join(' ');
}
