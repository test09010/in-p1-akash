import React, { useState } from 'react';
import { Search, Hash, Truck, User, MapPin, Phone, Calendar, RefreshCw, Printer, AlertCircle, Loader2 } from 'lucide-react';
import { ref, get, query, orderByChild, equalTo } from 'firebase/database';
import { db } from '../../lib/firebase';
import { getStatus } from '../../lib/steadfast';
import { format } from 'date-fns';

export default function SearchConsignment() {
  const [query_str, setQueryStr] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState('');

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query_str) return;

    setLoading(true);
    setError('');
    setResult(null);

    try {
      // 1. Search in Firebase first (by Consignment ID, Tracking Code, or Invoice)
      const parcelsRef = ref(db, 'steadfast_consignments');
      
      // Try Direct ID match
      const directRef = ref(db, `steadfast_consignments/${query_str}`);
      const directSnap = await get(directRef);
      
      let foundInFirebase = false;

      if (directSnap.exists()) {
        setResult(directSnap.val());
        foundInFirebase = true;
      } else {
        // Try query by scanning (fallback for tracking labels/invoices)
        const snapshot = await get(parcelsRef);
        const data = snapshot.val();
        if (data) {
          const list = Object.values(data);
          const found = list.find((p: any) => 
            p.tracking_code === query_str || 
            p.invoice === query_str || 
            p.recipient_phone === query_str
          );
          
          if (found) {
            setResult(found);
            foundInFirebase = true;
          }
        }
      }

      // 2. If not in Firebase, try API directly
      if (!foundInFirebase) {
        try {
          const apiData = await getStatus(query_str);
          if (apiData && (apiData.status === 200 || apiData.status === '200')) {
            const info = apiData.consignment || {
              tracking_code: apiData.tracking_code || query_str,
              consignment_id: apiData.consignment_id || query_str,
              status: apiData.delivery_status || apiData.status_name || 'Active',
              delivery_status: apiData.delivery_status || apiData.status_name,
              cod_amount: apiData.cod_amount || 0,
              recipient_name: apiData.recipient_name || apiData.customer_name || 'N/A',
              recipient_phone: apiData.recipient_phone || apiData.customer_phone || 'N/A',
              recipient_address: apiData.recipient_address || apiData.customer_address || 'N/A',
              ...apiData
            };
            setResult(info);
          } else if (apiData && apiData.status === 404) {
            setError(apiData.message || 'No record found on Steadfast servers. This might be due to API cache lag.');
          } else {
            setError('No consignment matching this record found on Steadfast.');
          }
        } catch (err) {
          console.error('API Search Error:', err);
          setError('Search failed. The record might not exist or the ID is incorrect.');
        }
      }
    } catch (err) {
      console.error('Firebase Search Error:', err);
      setError('Internal search failure. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl overflow-hidden">
        <div className="p-8 md:p-12 border-b border-slate-50 bg-slate-50/30">
          <div className="max-w-2xl mx-auto space-y-6 text-center">
             <div>
               <h2 className="text-3xl font-serif font-bold text-slate-900 uppercase">Search Consignment</h2>
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1 italic">Full Trace Audit Engine</p>
             </div>
             
             <form onSubmit={handleSearch} className="flex gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                  <input 
                    type="text" 
                    placeholder="Tracking Code, ID, Invoice or Phone..."
                    className="immersive-input h-16 pl-14 pr-6 text-lg font-bold"
                    value={query_str}
                    onChange={e => setQueryStr(e.target.value)}
                  />
                </div>
                <button 
                  disabled={loading}
                  className="h-16 px-10 bg-blue-900 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-black transition-all flex items-center gap-3 shadow-xl shadow-blue-900/20 active:scale-95"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                  Audit
                </button>
             </form>
          </div>
        </div>

        <div className="p-8 md:p-12 min-h-[300px] flex items-center justify-center">
          {error && (
            <div className="text-center space-y-4 animate-in zoom-in-95 duration-300">
               <AlertCircle className="w-16 h-16 text-red-100 mx-auto" />
               <div>
                  <h4 className="text-xl font-bold text-slate-900 uppercase">Not Found</h4>
                  <p className="text-xs text-slate-400 font-bold max-w-xs mx-auto mt-1 tracking-wider uppercase">{error}</p>
               </div>
            </div>
          )}

          {!result && !error && !loading && (
             <div className="text-center opacity-20 space-y-4">
                <Hash className="w-20 h-20 mx-auto" />
                <p className="text-[10px] font-black uppercase tracking-[0.4em]">Awaiting Input Sequence</p>
             </div>
          )}

          {result && (
            <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-12 animate-in slide-in-from-bottom-8 duration-700">
              {/* Consignment Profile */}
              <div className="space-y-8">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 bg-blue-900 text-white text-[9px] font-black uppercase tracking-widest rounded-md">Consignment</span>
                    <h3 className="text-3xl font-black italic tracking-tighter text-slate-900">{result.tracking_code || result.consignment_id}</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-4 py-1 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm">{result.status || 'Active'}</span>
                    {result.invoice && <span className="px-4 py-1 bg-slate-900 text-white rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm">INV: {result.invoice}</span>}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  <div className="flex items-start gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="p-3 bg-white text-blue-900 rounded-xl shadow-sm border border-slate-100"><User className="w-5 h-5" /></div>
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Recipient</p>
                      <p className="text-lg font-black text-slate-900 uppercase">{result.recipient_name || result.name}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="p-3 bg-white text-blue-900 rounded-xl shadow-sm border border-slate-100"><Phone className="w-5 h-5" /></div>
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Contact</p>
                      <p className="text-lg font-black text-slate-900">{result.recipient_phone || result.phone}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="p-3 bg-white text-blue-900 rounded-xl shadow-sm border border-slate-100"><MapPin className="w-5 h-5" /></div>
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Address</p>
                      <p className="text-sm font-bold text-slate-600 leading-relaxed uppercase">{result.recipient_address || result.address}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Status & Actions */}
              <div className="space-y-8">
                <div className="bg-slate-900 p-8 rounded-[2rem] text-white space-y-6 shadow-2xl relative overflow-hidden">
                  <Truck className="absolute -right-4 -bottom-4 w-32 h-32 opacity-5 -rotate-12" />
                  <div className="relative z-10 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-blue-300">Financial Audit</p>
                    <h4 className="text-5xl font-black italic tracking-tighter">৳ {result.cod_amount || 0}</h4>
                    <p className="text-white/40 text-[10px] font-black uppercase tracking-widest">Amount to collect</p>
                  </div>
                  
                  <div className="relative z-10 pt-6 border-t border-white/10 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-black text-white/40 uppercase tracking-widest">Weight Class</p>
                      <p className="text-sm font-black italic">{result.weight || 0.5} KG</p>
                    </div>
                    {result.date && (
                      <div className="text-right">
                        <p className="text-[10px] font-black text-white/40 uppercase tracking-widest">Timestamp</p>
                        <p className="text-sm font-black italic">{format(new Date(result.date), 'dd MMM yyyy')}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                   <a 
                    href={`https://steadfast.com.bd/user/consignment/invoice/${result.consignment_id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="h-16 w-full bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-3 shadow-lg hover:bg-emerald-700 transition-all active:scale-95"
                  >
                    <Printer className="w-5 h-5" />
                    Print Official Label
                  </a>
                  <button className="h-16 w-full bg-white border-2 border-slate-100 text-slate-900 rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:border-blue-900 transition-all active:scale-95">
                    <RefreshCw className="w-5 h-5" />
                    Auto Status Refresh
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function cn(...classes: any[]) {
  return classes.filter(Boolean).join(' ');
}
