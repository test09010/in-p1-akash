import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { ref, onValue, remove, update, get } from 'firebase/database';
import { Sale } from '../types';
import { Search, Trash2, Edit2, X, Eye, Calendar, Download, Truck, CreditCard } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '../lib/utils';
import CashMemo from './CashMemo';

interface HistoryListProps {
  isAdmin: boolean;
  isMasterAdmin?: boolean;
  onEditSale: (sale: Sale) => void;
}

export default function HistoryList({ isAdmin, isMasterAdmin, onEditSale }: HistoryListProps) {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showMemo, setShowMemo] = useState(false);
  const [memoSale, setMemoSale] = useState<Sale | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'wholesale' | 'retail'>('all');
  const [timeFilter, setTimeFilter] = useState<'all' | 'today' | 'month' | 'year' | 'custom'>('all');
  const [customDate, setCustomDate] = useState('');
  const [sellerFilter, setSellerFilter] = useState('all');
  const [selectedSales, setSelectedSales] = useState<string[]>([]);

  const sellers = Array.from(new Set(sales.map(s => s.addedBy || 'AUTHORIZED')));
  
  useEffect(() => {
    const salesRef = ref(db, 'sales');
    const unsub = onValue(salesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const salesList = Object.entries(data).map(([id, val]: [string, any]) => ({
          ...val,
          id
        })).sort((a, b) => {
          const dateA = a.date ? new Date(a.date).getTime() : 0;
          const dateB = b.date ? new Date(b.date).getTime() : 0;
          return dateB - dateA;
        });
        setSales(salesList);
      } else {
        setSales([]);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const handleEdit = (sale: Sale) => {
    onEditSale(sale);
  };

  const handleDelete = async (id: string) => {
    if (!isMasterAdmin) return alert('Only Master Admin (akash365) can delete records');
    const saleToDelete = sales.find(s => s.id === id);
    if (!saleToDelete) return;

    if (window.confirm('Delete this record? Stock will be returned.')) {
      try {
        const updates: any = { [`/sales/${id}`]: null };
        if (saleToDelete.items && Array.isArray(saleToDelete.items)) {
          for (const item of saleToDelete.items) {
            const productRef = ref(db, `products/${item.productId}`);
            const snapshot = await get(productRef);
            const productData = snapshot.val();
            if (productData) {
              const qInKg = item.unit === 'GM' ? item.quantity / 1000 : item.quantity;
              updates[`/products/${item.productId}/quantity`] = (productData.quantity || 0) + qInKg;
            }
          }
        }
        await update(ref(db), updates);
      } catch (error) {
        console.error(error);
        alert('Error deleting');
      }
    }
  };

  const deleteSelected = async () => {
    if (!isMasterAdmin || selectedSales.length === 0) return alert('Only Master Admin can delete');
    if (window.confirm(`Delete ${selectedSales.length} records? Stock will be returned.`)) {
      try {
        const updates: any = {};
        for (const id of selectedSales) {
          const sale = sales.find(s => s.id === id);
          if (sale) {
            updates[`/sales/${id}`] = null;
            if (sale.items && Array.isArray(sale.items)) {
              for (const item of sale.items) {
                const productRef = ref(db, `products/${item.productId}`);
                const snapshot = await get(productRef);
                const productData = snapshot.val();
                if (productData) {
                  const qInKg = item.unit === 'GM' ? item.quantity / 1000 : item.quantity;
                  const currentInUpdates = updates[`/products/${item.productId}/quantity`];
                  const baseQuantity = currentInUpdates !== undefined ? currentInUpdates : (productData.quantity || 0);
                  updates[`/products/${item.productId}/quantity`] = baseQuantity + qInKg;
                }
              }
            }
          }
        }
        await update(ref(db), updates);
        setSelectedSales([]);
      } catch (error) {
        console.error(error);
      }
    }
  };

  const filteredSales = sales.filter(s => {
    const matchesSearch = 
      s.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.customerPhone?.includes(searchTerm) ||
      s.orderId?.toLowerCase().includes(searchTerm.toLowerCase());
    
    let matchesTime = true;
    const saleDate = s.date ? new Date(s.date) : null;
    const now = new Date();

    if (timeFilter === 'today') {
      matchesTime = saleDate ? saleDate.toLocaleDateString('en-CA') === now.toLocaleDateString('en-CA') : false;
    } else if (timeFilter === 'month') {
      matchesTime = saleDate ? (saleDate.getMonth() === now.getMonth() && saleDate.getFullYear() === now.getFullYear()) : false;
    } else if (timeFilter === 'year') {
      matchesTime = saleDate ? saleDate.getFullYear() === now.getFullYear() : false;
    } else if (timeFilter === 'custom') {
      matchesTime = saleDate ? saleDate.toLocaleDateString('en-CA') === customDate : false;
    }

    const matchesFilter = filterType === 'all' || (s.saleType || 'retail') === filterType;
    const matchesSeller = sellerFilter === 'all' || (s.addedBy || 'AUTHORIZED') === sellerFilter;
    
    return matchesSearch && matchesFilter && matchesSeller && matchesTime;
  });

  const exportToCSV = () => {
    if (filteredSales.length === 0) return;
    const headers = ['Order ID', 'Sale Type', 'Customer Name', 'Phone', 'Location', 'Products', 'Sale Price', 'Charge', 'Paid', 'Due', 'Profit', 'Booked By', 'Date'];
    const rows = filteredSales.map(s => {
      const productList = s.items?.map(i => `${i.productName} (${i.quantity} ${i.unit})`).join(' | ') || 'N/A';
      return [
        s.orderId || 'HM-Legacy',
        s.saleType || 'retail',
        s.customerName,
        s.customerPhone ? `${s.customerPhone}\t` : 'N/A',
        s.customerLocation || 'N/A',
        productList,
        s.totalSalePrice || 0,
        s.deliveryCharge || 0,
        s.totalPaidAmount || 0,
        Math.round((s.totalDueAmount || 0) * 100) / 100,
        s.totalProfit || 0,
        s.addedBy || 'N/A',
        s.date ? `${format(new Date(s.date), 'yyyy-MM-dd HH:mm:ss')}\t` : 'N/A'
      ];
    });

    const csvContent = [headers.join(','), ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))].join('\n');
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `InventoryDemo_History_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
  };

  const viewMemo = (sale: Sale) => {
    setMemoSale(sale);
    setShowMemo(true);
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-2xl font-serif font-black text-slate-900 uppercase tracking-tight">Audit Trail</h2>
          <p className="text-blue-600/60 font-black uppercase tracking-widest text-[9px] mt-2">Sales Performance & Records</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
           <button 
             onClick={exportToCSV}
             className="px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-black transition-all"
           >
             <Download className="w-4 h-4" /> Export Ledger
           </button>
           <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              {(['all', 'retail', 'wholesale'] as const).map(t => (
                <button
                  key={t}
                  onClick={() => setFilterType(t)}
                  className={cn(
                    "px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
                    filterType === t ? "bg-white text-blue-900 shadow-sm" : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  {t}
                </button>
              ))}
           </div>
           {selectedSales.length > 0 && isMasterAdmin && (
              <button 
                onClick={deleteSelected}
                className="px-4 py-2 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 animate-pulse"
              >
                <Trash2 className="w-3 h-3" /> Purge ({selectedSales.length})
              </button>
           )}
        </div>
      </div>

      <div className="immersive-card bg-white p-0 overflow-hidden border-slate-100 shadow-sm">
        <div className="p-8 border-b-2 border-slate-900/5 flex flex-col md:flex-row gap-6 items-center bg-slate-50/50">
           <div className="relative flex-1 w-full group">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
              <input 
                type="text"
                className="immersive-input pl-14 h-14"
                placeholder="Search audit records..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
           </div>
           <div className="flex flex-wrap gap-4">
              <select className="immersive-input h-14 px-6 text-[10px] font-black uppercase w-48" value={timeFilter} onChange={e => setTimeFilter(e.target.value as any)}>
                <option value="all">Anytime</option>
                <option value="today">Today</option>
                <option value="month">Month</option>
                <option value="year">Year</option>
                <option value="custom">Date</option>
              </select>
              {timeFilter === 'custom' && <input type="date" className="immersive-input h-14 px-4 w-40" value={customDate} onChange={e => setCustomDate(e.target.value)} />}
              <select className="immersive-input h-14 px-4 text-[10px] font-black uppercase w-32" value={sellerFilter} onChange={e => setSellerFilter(e.target.value)}>
                <option value="all">Sellers</option>
                {sellers.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
           </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse">
            <thead className="bg-slate-50/80 border-b border-slate-100">
              <tr>
                <th className="px-8 py-6">
                   <input type="checkbox" className="w-5 h-5 rounded-lg border-slate-300 pointer-events-auto" checked={selectedSales.length === filteredSales.length && filteredSales.length > 0} onChange={() => setSelectedSales(selectedSales.length === filteredSales.length ? [] : filteredSales.map(s => s.id))} />
                </th>
                <th className="px-8 py-6 text-[11px] font-black uppercase text-slate-500 tracking-[0.2em]">Archival Ref</th>
                <th className="px-8 py-6 text-[11px] font-black uppercase text-slate-500 tracking-[0.2em] text-left">Recipient Authority</th>
                <th className="px-8 py-6 text-[11px] font-black uppercase text-slate-500 tracking-[0.2em]">Gross Settlement</th>
                <th className="px-8 py-6 text-[11px] font-black uppercase text-slate-500 tracking-[0.2em]">Fiscal Status</th>
                <th className="px-8 py-6 text-[11px] font-black uppercase text-slate-500 tracking-[0.2em]">Terminal Log</th>
                <th className="px-8 py-6 text-[11px] font-black uppercase text-slate-500 tracking-[0.2em] text-right">Ledger Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredSales.map(sale => (
                <tr key={sale.id} className="group hover:bg-blue-50/30 transition-all">
                  <td className="px-8 py-8">
                    <input type="checkbox" className="w-5 h-5 rounded-lg border-slate-300" checked={selectedSales.includes(sale.id)} onChange={() => setSelectedSales(prev => prev.includes(sale.id) ? prev.filter(i => i !== sale.id) : [...prev, sale.id])} />
                  </td>
                  <td className="px-8 py-8">
                    <span className="font-mono text-xs font-black text-slate-900 group-hover:text-blue-900 transition-colors uppercase">{sale.orderId || 'LEGACY-REF'}</span>
                    <div className="mt-2 text-center">
                       <span className="text-[9px] font-black uppercase bg-slate-900 text-white px-3 py-1 rounded-full tracking-widest">{sale.saleType || 'RETAIL'}</span>
                    </div>
                  </td>
                  <td className="px-8 py-8 text-left">
                    <p className="text-base font-black text-slate-900 uppercase tracking-tight">{sale.customerName}</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {sale.items?.map((item, i) => (
                        <div key={i} className="flex flex-col gap-0.5">
                          <span className="text-[9px] font-black text-blue-900 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 uppercase">
                            {item.productName} ({item.quantity} {item.unit})
                          </span>
                          {item.variation && (
                            <span className="text-[8px] text-slate-400 font-bold ml-1 italic tracking-tight">
                              SPEC: {item.variation}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                    {sale.extraCostAmount ? (
                      <div className="mt-2 flex items-center gap-2 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100 w-fit">
                        <span className="text-[9px] font-black text-blue-900 uppercase">Extra: ৳{sale.extraCostAmount}</span>
                        {sale.extraCostDescription && <span className="text-[8px] text-blue-600 font-bold italic">({sale.extraCostDescription})</span>}
                      </div>
                    ) : null}
                    {sale.notes && (
                      <p className="text-[9px] text-blue-600 bg-blue-50 p-2 rounded-lg mt-2 font-medium border-l-2 border-blue-900">
                        <span className="font-black uppercase text-[8px] block mb-0.5 opacity-50">Memo Note:</span>
                        {sale.notes}
                      </p>
                    )}
                    <p className="text-[10px] text-slate-400 font-mono italic mt-2 tracking-widest font-bold">{sale.customerPhone}</p>
                    <div className="flex items-center gap-2 mt-1">
                       <Truck className="w-3 h-3 text-slate-300" />
                       <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tight truncate max-w-[150px]">{sale.customerLocation || 'Loc: Unspecified'}</span>
                    </div>
                  </td>
                  <td className="px-8 py-8">
                    <p className="text-lg font-black text-slate-900 font-mono italic">৳{(sale.totalSalePrice).toLocaleString()}</p>
                    <div className="mt-1 flex items-center justify-center gap-1">
                       <CreditCard className="w-3 h-3 text-emerald-500" />
                       <p className="text-[10px] text-emerald-600 font-black uppercase tracking-tighter">Margin: ৳{(sale.totalProfit || 0).toLocaleString()}</p>
                    </div>
                  </td>
                  <td className="px-8 py-8">
                    <div className="flex flex-col gap-2 items-center">
                       <span className="text-[10px] font-black bg-emerald-500 text-white px-3 py-1 rounded-full uppercase tracking-widest shadow-lg shadow-emerald-500/10">PAID: ৳{sale.totalPaidAmount.toLocaleString()}</span>
                       {sale.totalDueAmount > 0 && <span className="text-[10px] font-black bg-red-500 text-white px-3 py-1 rounded-full uppercase tracking-widest animate-pulse shadow-lg shadow-red-500/20">DEBT: ৳{sale.totalDueAmount.toLocaleString()}</span>}
                    </div>
                  </td>
                  <td className="px-8 py-8 flex flex-col items-center justify-center pt-10">
                     <span className="text-[10px] font-black text-blue-900 uppercase tracking-[0.2em]">{sale.addedBy || 'SECURE_AUTH'}</span>
                     <p className="text-[9px] text-slate-400 font-mono mt-1 font-bold">{format(new Date(sale.date || Date.now()), 'dd/MM/yy')}</p>
                  </td>
                  <td className="px-8 py-8 text-right">
                    <div className="flex items-center justify-end gap-3 translate-y-2">
                       <button onClick={() => viewMemo(sale)} className="p-3 bg-blue-900 text-white rounded-xl hover:bg-black shadow-xl transition-all active:scale-90" title="Visual Memo">
                         <Eye className="w-5 h-5" />
                       </button>
                       {isAdmin && (
                        <>
                          <button onClick={() => handleEdit(sale)} className="p-3 bg-white border border-slate-200 text-slate-400 hover:text-blue-600 hover:border-blue-600 rounded-xl shadow-sm transition-all" title="Modify Record">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {isMasterAdmin && (
                            <button onClick={() => handleDelete(sale.id)} className="p-3 bg-white border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-500 rounded-xl shadow-sm transition-all" title="Terminal Purge">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showMemo && memoSale && <CashMemo sale={memoSale} onClose={() => setShowMemo(false)} />}
    </div>
  );
}
