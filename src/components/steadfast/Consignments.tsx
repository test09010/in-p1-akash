import React, { useState, useEffect } from 'react';
import { Search, Filter, RefreshCw, Printer, ExternalLink, Trash2, Eye, ChevronDown, CheckCircle2, XCircle, Clock, AlertTriangle, Download } from 'lucide-react';
import { ref, onValue, update, remove, set } from 'firebase/database';
import { db } from '../../lib/firebase';
import { getStatus, getOrders } from '../../lib/steadfast';
import { format, isValid } from 'date-fns';
import { cn } from '../../lib/utils';

export default function Consignments() {
  const [parcels, setParcels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [isRefreshing, setIsRefreshing] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    const parcelsRef = ref(db, 'steadfast_consignments');
    const unsub = onValue(parcelsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.values(data).sort((a: any, b: any) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
        setParcels(list);
      } else {
        setParcels([]);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const syncFromSteadfast = async () => {
    setIsSyncing(true);
    try {
      const data = await getOrders();
      if (data && data.status === 404) {
        alert(data.message || 'Listing orders is not supported by this API version.');
        return;
      }

      // Handle common formats
      let orders = [];
      if (data && data.orders) orders = data.orders;
      else if (Array.isArray(data)) orders = data;
      else if (data && data.data && Array.isArray(data.data)) orders = data.data; // Common pagination format or payments list
      
      if (orders.length > 0) {
        let count = 0;
        for (const order of orders) {
          // Flatten if it's from payments or other sources
          const id = order.consignment_id || order.id || order.tracking_code;
          if (!id) continue;

          const parcelRef = ref(db, `steadfast_consignments/${id}`);
          await update(parcelRef, {
            ...order,
            consignment_id: id,
            date: order.created_at || order.date || new Date().toISOString(),
            status: order.delivery_status || order.status || 'unknown'
          });
          count++;
        }
        alert(`Successfully synced ${count} items.`);
      } else {
        alert('No orders found to sync. This API version might not support direct order listing. Try searching by tracking code instead.');
      }
    } catch (err: any) {
      console.error('Fetch error:', err);
      alert('Could not fetch data from Steadfast. The "list orders" endpoint might be restricted or uses different version.');
    } finally {
      setIsSyncing(false);
    }
  };

  const refreshStatus = async (trackingCode: string, id: number) => {
    setIsRefreshing(trackingCode);
    try {
      const data = await getStatus(trackingCode);
      if (data && data.status) {
        await update(ref(db, `steadfast_consignments/${id}`), {
          status: data.delivery_status || data.status,
          last_updated: new Date().toISOString()
        });
      }
    } catch (err) {
      console.error('Failed to refresh status', err);
    } finally {
      setIsRefreshing(null);
    }
  };

  const deleteParcel = async (id: number) => {
    if (confirm('Are you sure you want to remove this record from local database?')) {
      await remove(ref(db, `steadfast_consignments/${id}`));
    }
  };

  const filteredParcels = parcels.filter(p => {
    const matchesSearch = 
      p.recipient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.recipient_phone?.includes(searchTerm) ||
      p.tracking_code?.includes(searchTerm) ||
      p.invoice?.includes(searchTerm);
    
    if (activeFilter === 'all') return matchesSearch;
    return matchesSearch && p.status?.toLowerCase() === activeFilter.toLowerCase();
  });

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'delivered': return 'bg-emerald-50 text-emerald-600 border-emerald-100';
      case 'cancelled': return 'bg-red-50 text-red-600 border-red-100';
      case 'pending': return 'bg-amber-50 text-amber-600 border-amber-100';
      default: return 'bg-blue-50 text-blue-600 border-blue-100';
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input 
                type="text" 
                placeholder="Search Customer, Tracking, Phone..."
                className="immersive-input h-12 pl-10 text-sm"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>
            <button
              onClick={syncFromSteadfast}
              disabled={isSyncing}
              className="px-6 h-12 bg-blue-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 hover:bg-black transition-all disabled:opacity-50"
            >
              {isSyncing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>Sync Orders</span>
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
            {['all', 'pending', 'delivered', 'cancelled', 'in_review'].map((f) => (
              <button
                key={f}
                onClick={() => setActiveFilter(f)}
                className={cn(
                  "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border",
                  activeFilter === f 
                    ? "bg-slate-900 text-white border-slate-900 shadow-lg" 
                    : "bg-white text-slate-400 border-slate-100 hover:bg-slate-50"
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-100">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Parcel details</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Customer info</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Values</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest text-center">Status</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredParcels.map((p) => (
                <tr key={p.consignment_id} className="hover:bg-slate-50/30 transition-colors group">
                  <td className="px-6 py-5">
                    <div className="space-y-1">
                      <p className="text-xs font-black text-slate-900">{p.tracking_code || 'N/A'}</p>
                      <p className="text-[10px] font-bold text-slate-400 font-mono tracking-tighter italic">ID: {p.consignment_id}</p>
                      {p.invoice && <p className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md inline-block font-black uppercase tracking-widest border border-blue-100">INV: {p.invoice}</p>}
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="space-y-1">
                      <p className="text-xs font-black text-slate-900 uppercase">{p.recipient_name}</p>
                      <p className="text-[10px] font-bold text-slate-400">{p.recipient_phone}</p>
                      <p className="text-[10px] text-slate-500 truncate max-w-[180px]">{p.recipient_address}</p>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="space-y-1">
                      <p className="text-sm font-black text-blue-900">৳ {p.cod_amount}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{p.weight} KG</p>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex flex-col items-center gap-1">
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border shadow-sm",
                        getStatusColor(p.status)
                      )}>
                        {p.status}
                      </span>
                      <p className="text-[8px] text-slate-400 uppercase font-black">
                        {p.date && isValid(new Date(p.date)) ? format(new Date(p.date), 'dd MMM yy HH:mm') : ''}
                      </p>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => refreshStatus(p.tracking_code, p.consignment_id)}
                        disabled={isRefreshing === p.tracking_code}
                        className="p-2 border border-slate-200 text-slate-400 hover:text-blue-600 hover:border-blue-200 rounded-xl transition-all"
                        title="Refresh Status"
                      >
                        <RefreshCw className={cn("w-4 h-4", isRefreshing === p.tracking_code && "animate-spin")} />
                      </button>
                      <a 
                        href={`https://steadfast.com.bd/user/consignment/invoice/${p.consignment_id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 border border-slate-200 text-slate-400 hover:text-emerald-600 hover:border-emerald-200 rounded-xl transition-all"
                        title="Print Invoice"
                      >
                        <Printer className="w-4 h-4" />
                      </a>
                      <button 
                        onClick={() => deleteParcel(p.consignment_id)}
                        className="p-2 border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 rounded-xl transition-all"
                        title="Delete Record"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredParcels.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-20 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-3">
                      <Clock className="w-8 h-8 opacity-20" />
                      <p className="text-[10px] font-black uppercase tracking-[0.3em]">No matching consignments found</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
