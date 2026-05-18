import React, { useState } from 'react';
import { ShieldCheck, Search, Loader2, AlertTriangle, CheckCircle2, XCircle, BarChart3, AlertCircle } from 'lucide-react';
import { checkFraud } from '../../lib/steadfast';
import { cn } from '../../lib/utils';

export default function FraudChecker() {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState('');

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.length < 11) return;
    
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const cleanPhone = phone.replace(/[^0-9]/g, '');
      if (cleanPhone.length < 11) {
        setError('Please enter a valid 11-digit phone number');
        setLoading(false);
        return;
      }
      const data = await checkFraud(cleanPhone);
      if (data && (data.status === 200 || data.status === '200')) {
        setResult(data);
      } else if (data && data.status === 404) {
        // Fallback for restricted API
        setError(data.message || 'Fraud check is not available for this API Key.');
        setResult({
          fallback: true,
          official_link: data.official_link,
          message: data.message
        });
      } else {
        setError(data?.message || 'Unable to check fraud status for this number');
      }
    } catch (err: any) {
      console.error(err);
      const msg = err.response?.data?.message || err.message || 'Error connecting to Steadfast Guard';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const getRiskLevel = (successRate: number) => {
    if (successRate >= 90) return { label: 'Low Risk', color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-100', icon: CheckCircle2, text: 'Safe to Confirm' };
    if (successRate >= 70) return { label: 'Medium Risk', color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-100', icon: AlertTriangle, text: 'Need Verification' };
    return { label: 'High Risk', color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-100', icon: XCircle, text: 'High Fraud Probability' };
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-white rounded-[2.5rem] p-8 md:p-12 border border-slate-100 shadow-xl space-y-10 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-slate-50 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2"></div>
        
        <div className="text-center space-y-3 relative z-10">
          <div className="w-20 h-20 bg-blue-900 border-4 border-white shadow-xl text-white rounded-3xl flex items-center justify-center mx-auto animate-pulse">
            <ShieldCheck className="w-10 h-10" />
          </div>
          <h2 className="text-3xl font-serif font-bold text-slate-900 uppercase">Fraud Checker</h2>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Steadfast Intelligence Network</p>
        </div>

        <form onSubmit={handleCheck} className="relative z-10">
          <div className="flex bg-slate-50 border-2 border-slate-100 p-2 rounded-3xl focus-within:border-blue-900 transition-all shadow-inner">
            <input 
              type="tel" 
              placeholder="Enter Customer Phone Number..."
              className="flex-1 h-14 px-6 bg-transparent outline-none text-xl font-black text-slate-900 placeholder:text-slate-300"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              required
            />
            <button 
              disabled={loading}
              className="h-14 px-10 bg-blue-900 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-black transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
              Scan
            </button>
          </div>
        </form>

        {error && (
          <div className="p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-[10px] font-black uppercase tracking-widest text-center animate-in shake duration-300">
            {error}
          </div>
        )}

        {result && !result.fallback && (
          <div className="space-y-8 animate-in zoom-in-95 duration-500 relative z-10">
            {(() => {
              const successRate = result.delivery_success_rate || 0;
              const risk = getRiskLevel(successRate);
              return (
                <>
                  <div className={cn("p-8 rounded-[2rem] border-2 text-center space-y-4", risk.bg, risk.border)}>
                    <risk.icon className={cn("w-12 h-12 mx-auto", risk.color)} />
                    <div>
                      <h3 className={cn("text-3xl font-black uppercase tracking-tighter", risk.color)}>{risk.label}</h3>
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60">Customer Assessment</p>
                    </div>
                    <div className="pt-4 border-t border-white/50">
                       <span className={cn("px-6 py-2 rounded-full text-xs font-black uppercase tracking-widest shadow-sm border", risk.bg, risk.color, risk.border)}>
                         {risk.text}
                       </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="bg-slate-50 p-6 rounded-3xl text-center space-y-1">
                      <p className="text-2xl font-black text-slate-900">{result.total_parcels || 0}</p>
                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Total Parcels</p>
                    </div>
                    <div className="bg-emerald-50 p-6 rounded-3xl text-center space-y-1">
                      <p className="text-2xl font-black text-emerald-600">{result.total_delivered || 0}</p>
                      <p className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">Delivered</p>
                    </div>
                    <div className="bg-red-50 p-6 rounded-3xl text-center space-y-1">
                      <p className="text-2xl font-black text-red-600">{result.total_cancelled || 0}</p>
                      <p className="text-[9px] font-black text-red-400 uppercase tracking-widest">Cancelled</p>
                    </div>
                  </div>

                  <div className="bg-slate-900 rounded-3xl p-8 text-white relative overflow-hidden">
                    <BarChart3 className="absolute right-6 top-1/2 -translate-y-1/2 w-20 h-20 text-white/5" />
                    <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                      <div>
                        <h4 className="text-4xl font-black italic">{successRate}%</h4>
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-300">Delivery Success Rate</p>
                      </div>
                      <div className="h-2 flex-1 md:max-w-[200px] bg-white/10 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-blue-400 transition-all duration-1000" 
                          style={{ width: `${successRate}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}
        {result && result.fallback && (
          <div className="p-10 bg-amber-50 border-2 border-amber-100 rounded-[3rem] text-center space-y-8 animate-in zoom-in-95 duration-500 relative z-10 shadow-xl shadow-amber-900/5">
            <div className="w-24 h-24 bg-white rounded-3xl flex items-center justify-center mx-auto shadow-sm border border-amber-200">
              <AlertCircle className="w-12 h-12 text-amber-500" />
            </div>
            <div className="space-y-4 max-w-md mx-auto">
              <h3 className="text-2xl font-black text-amber-900 uppercase tracking-tighter">Steadfast API Limit</h3>
              <p className="text-sm font-medium text-amber-800/60 leading-relaxed italic">
                Steadfast V1 API does not support direct fraud checking via API Key. 
                Please use the official web portal for accurate fraud analysis.
              </p>
            </div>
            <div className="pt-4">
              <a 
                href={result.official_link} 
                target="_blank" 
                rel="noreferrer"
                className="inline-flex items-center gap-4 px-10 py-5 bg-slate-900 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-black transition-all shadow-xl hover:-translate-y-1 active:scale-95"
              >
                Open Official Fraud Checker
                <RefreshCw className="w-4 h-4" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
