import React, { useState, useEffect } from 'react';
import { Wallet, RefreshCw, Loader2, ArrowUpRight, TrendingUp, Clock, History, AlertCircle } from 'lucide-react';
import { getBalance } from '../../lib/steadfast';
import { format } from 'date-fns';
import { cn } from '../../lib/utils';

export default function Balance() {
  const [loading, setLoading] = useState(true);
  const [balanceData, setBalanceData] = useState<any | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchBalance();
  }, []);

  const fetchBalance = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getBalance();
      if (data && typeof data === 'object') {
        setBalanceData(data);
        setUpdatedAt(new Date());
      } else {
        throw new Error('Invalid response format from Steadfast API');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.message || err.message || 'Failed to fetch balance');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-serif font-bold text-slate-900 uppercase">Merchant Balance</h2>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Real-time Settlement Hub</p>
        </div>
        <button 
          onClick={fetchBalance}
          disabled={loading}
          className="flex items-center gap-2 px-6 py-3 bg-white border-2 border-slate-900 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-900 hover:text-white transition-all active:scale-95"
        >
          <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
          Sync
        </button>
      </div>

      {error && (
        <div className="p-6 bg-red-50 border-2 border-red-100 rounded-[2rem] flex items-center gap-4 text-red-600 animate-in shake duration-500">
          <div className="p-3 bg-white rounded-xl shadow-sm">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-[10px] font-black uppercase tracking-widest">Connection Error</h4>
            <p className="text-sm font-bold mt-0.5">{error}</p>
            <p className="text-[9px] opacity-70 mt-1 uppercase leading-tight">
              Please verify your API Key & Secret in settings. Also check if the base URL is correct.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Main Balance Card */}
        <div className="bg-slate-900 rounded-[2.5rem] p-10 text-white shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2 transition-all group-hover:scale-150 duration-700"></div>
          <div className="relative z-10 space-y-8">
            <div className="flex items-center gap-4">
              <div className="p-4 bg-white/10 rounded-3xl">
                <Wallet className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold uppercase tracking-widest">Available BDT</h3>
            </div>
            
            <div>
              <div className="flex items-baseline gap-4">
                <h4 className="text-6xl font-black italic tracking-tighter">
                  {loading ? '---' : `৳ ${balanceData?.current_balance || '0.00'}`}
                </h4>
                <div className="flex items-center gap-1 text-emerald-400">
                  <TrendingUp className="w-4 h-4" />
                  <span className="text-[10px] font-black uppercase">Active</span>
                </div>
              </div>
              <div className="flex items-center gap-2 mt-6 text-white/40">
                <Clock className="w-4 h-4" />
                <p className="text-[10px] font-black uppercase tracking-widest italic">
                  Last Sync: {updatedAt ? format(updatedAt, 'HH:mm:ss') : 'Never'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Pending Settlement Card */}
        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl p-10 flex flex-col justify-between group">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-4 bg-blue-50 text-blue-900 rounded-3xl">
                  <ArrowUpRight className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900 uppercase tracking-widest">Pending</h3>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Processing Settlement</p>
                </div>
              </div>
            </div>
            
            <h4 className="text-5xl font-black text-slate-900 italic tracking-tighter">
              {loading ? '---' : `৳ ${balanceData?.pending_settlement || '0.00'}`}
            </h4>
          </div>

          <div className="pt-8 border-t border-slate-100 mt-8 flex items-center gap-4">
            <div className="p-3 bg-slate-50 text-slate-400 rounded-xl">
              <History className="w-5 h-5" />
            </div>
            <p className="text-[10px] text-slate-500 font-bold uppercase leading-relaxed tracking-wider">
              Settlements are usually processed within 24-48 working hours after delivery confirmation.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
