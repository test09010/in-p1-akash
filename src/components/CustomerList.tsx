import { useState, useEffect } from 'react';
import { Users, Search, Phone, MapPin, Calendar, Building2, Package, Wallet, TrendingUp, Download } from 'lucide-react';
import { ref, onValue } from 'firebase/database';
import { db } from '../lib/firebase';
import { Customer, Sale, Product, Purchase } from '../types';
import { format } from 'date-fns';
import { cn, formatCurrency } from '../lib/utils';

interface CustomerListProps {
  isAdmin: boolean;
  isMasterAdmin?: boolean;
}

export default function CustomerList({ isAdmin, isMasterAdmin }: CustomerListProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showDueOnly, setShowDueOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'customers' | 'suppliers'>('customers');

  useEffect(() => {
    // Listen to customers
    const customersRef = ref(db, 'customers');
    const unsub = onValue(customersRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const customerList = Object.entries(data).map(([id, val]) => ({
          id,
          ...(val as Customer)
        })) as Customer[];
        setCustomers(customerList);
      } else {
        setCustomers([]);
      }
    });

    // Listen to sales
    const salesRef = ref(db, 'sales');
    const unsubSales = onValue(salesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setSales(Object.entries(data).map(([id, val]) => ({ id, ...(val as Sale) })));
      } else {
        setSales([]);
      }
    });

    // Listen to purchases for supplier tracking
    const purchasesRef = ref(db, 'purchases');
    const unsubPurchases = onValue(purchasesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setPurchases(Object.entries(data).map(([id, val]) => ({ id, ...(val as Purchase) })));
      } else {
        setPurchases([]);
      }
    });

    return () => {
      unsub();
      unsubSales();
      unsubPurchases();
    };
  }, []);

  const getCustomerStats = (phone: string) => {
    const normalize = (p: string) => p?.replace(/\s+/g, '') || '';
    const targetPhone = normalize(phone);
    const customerSales = sales.filter(s => normalize(s.customerPhone) === targetPhone);
    
    // totalAmount: totalSalePrice (new) or salePrice (legacy)
    const totalAmount = customerSales.reduce((acc, s) => {
      const price = parseFloat((s.totalSalePrice || (s as any).salePrice || 0) as any);
      return acc + (isNaN(price) ? 0 : price);
    }, 0);

    // totalDue: totalDueAmount (new) or dueAmount (legacy)
    const totalDue = customerSales.reduce((acc, s) => {
      const val = s.totalDueAmount !== undefined ? s.totalDueAmount : ((s as any).dueAmount || 0);
      const due = parseFloat(val as any);
      return acc + (isNaN(due) ? 0 : due);
    }, 0);

    // totalPaid: totalPaidAmount (new) or paidAmount (legacy)
    const totalPaid = customerSales.reduce((acc, s) => {
      const val = s.totalPaidAmount !== undefined ? s.totalPaidAmount : ((s as any).paidAmount || 0);
      const paid = parseFloat(val as any);
      return acc + (isNaN(paid) ? 0 : paid);
    }, 0);

    // totalKg: sum of items or quantity (legacy)
    const totalKg = customerSales.reduce((acc, s) => {
      if (s.items && Array.isArray(s.items)) {
        const batchWeight = s.items.reduce((w, i) => {
          const weight = i.unit === 'gm' ? parseFloat(i.quantity as any) / 1000 : parseFloat(i.quantity as any);
          return w + (isNaN(weight) ? 0 : weight);
        }, 0);
        return acc + batchWeight;
      }
      const legacyWeight = parseFloat(((s as any).quantity || 0) as any);
      return acc + (isNaN(legacyWeight) ? 0 : legacyWeight);
    }, 0);
    
    return {
      totalAmount,
      totalKg,
      purchaseCount: customerSales.length,
      totalDue,
      totalPaid
    };
  };

  const getSupplierStats = () => {
    const supplierGroups: Record<string, { 
      name: string, 
      phone: string, 
      productsCount: number, 
      totalValue: number, 
      totalKg: number, 
      totalPaid: number, 
      totalDue: number,
      lastDate: any
    }> = {};

    purchases.forEach(p => {
      const rawKey = p.supplierPhone || p.supplierName;
      if (!rawKey) return;
      
      const key = rawKey.replace(/\s+/g, '');

      if (!supplierGroups[key]) {
        supplierGroups[key] = {
          name: p.supplierName,
          phone: p.supplierPhone,
          productsCount: 0,
          totalValue: 0,
          totalKg: 0,
          totalPaid: 0,
          totalDue: 0,
          lastDate: p.date
        };
      }

      supplierGroups[key].productsCount += 1;
      supplierGroups[key].totalValue += parseFloat((p.totalPrice || 0) as any) || 0;
      supplierGroups[key].totalKg += parseFloat((p.quantity || 0) as any) || 0;
      supplierGroups[key].totalPaid += parseFloat((p.paidAmount || 0) as any) || 0;
      supplierGroups[key].totalDue += parseFloat((p.dueAmount || 0) as any) || 0;
      
      // Update last date
      const currentDate = p.date ? new Date(p.date).getTime() : 0;
      const storedDate = supplierGroups[key].lastDate ? new Date(supplierGroups[key].lastDate).getTime() : 0;
      if (currentDate > storedDate) {
        supplierGroups[key].lastDate = p.date;
      }
    });

    return Object.values(supplierGroups);
  };

  const filteredCustomers = customers.filter(c => {
    const customerSales = sales.filter(s => s.customerPhone === c.phone);
    const hasBoughtProduct = customerSales.some(s => {
      // Search in legacy productName
      const legacyMatch = (s as any).productName?.toLowerCase().includes(searchTerm.toLowerCase());
      // Search in items array
      const itemsMatch = s.items?.some(item => item.productName?.toLowerCase().includes(searchTerm.toLowerCase()));
      return legacyMatch || itemsMatch;
    });

    const matchesSearch = (c.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (c.phone || '').includes(searchTerm) ||
                        (c.location || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        hasBoughtProduct;
    
    const stats = getCustomerStats(c.phone);
    const matchesDue = !showDueOnly || stats.totalDue > 0;

    return matchesSearch && matchesDue;
  }).sort((a, b) => {
    const statsA = getCustomerStats(a.phone);
    const statsB = getCustomerStats(b.phone);
    return statsB.totalAmount - statsA.totalAmount;
  });

  const allSuppliers = getSupplierStats();
  
  const totalMarketReceivable = customers.reduce((acc, c) => acc + getCustomerStats(c.phone).totalDue, 0);
  const totalMarketPayable = allSuppliers.reduce((acc, s) => acc + s.totalDue, 0);

  const filteredSuppliers = allSuppliers.filter(s => {
    const matchesSearch = (s.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (s.phone || '').includes(searchTerm);
    
    const matchesDue = !showDueOnly || s.totalDue > 0;
    return matchesSearch && matchesDue;
  }).sort((a, b) => b.totalValue - a.totalValue);

  const exportToCSV = () => {
    const isCustomerView = viewMode === 'customers';
    const data = isCustomerView ? filteredCustomers : filteredSuppliers;
    
    if (data.length === 0) return;

    let headers: string[];
    let rows: any[][];

    if (isCustomerView) {
      headers = ['Customer Name', 'Phone', 'Location', 'Total Bought', 'Total Paid', 'Total Due', 'Last Purchase'];
      rows = filteredCustomers.map(c => {
        const stats = getCustomerStats(c.phone);
        return [
          c.name,
          c.phone ? `${c.phone}\t` : 'N/A',
          c.location || 'N/A',
          Math.round(stats.totalAmount * 100) / 100,
          Math.round(stats.totalPaid * 100) / 100,
          Math.round(stats.totalDue * 100) / 100,
          c.lastPurchaseDate ? `${format(new Date(c.lastPurchaseDate), 'yyyy-MM-dd HH:mm:ss')}\t` : 'N/A'
        ];
      });
    } else {
      headers = ['Supplier Name', 'Phone', 'Total Supplied Value', 'Total Paid', 'Total Due', 'Last Supply'];
      rows = filteredSuppliers.map(s => [
        s.name,
        s.phone ? `${s.phone}\t` : 'N/A',
        Math.round(s.totalValue * 100) / 100,
        Math.round(s.totalPaid * 100) / 100,
        Math.round(s.totalDue * 100) / 100,
        s.lastDate ? `${format(new Date(s.lastDate), 'yyyy-MM-dd HH:mm:ss')}\t` : 'N/A'
      ]);
    }

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => {
        const val = cell === null || cell === undefined ? '' : String(cell);
        return `"${val.replace(/"/g, '""')}"`;
      }).join(','))
    ].join('\n');

    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `InventoryDemo_${isCustomerView ? 'Customers' : 'Suppliers'}_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-2xl font-serif font-black text-slate-900 uppercase tracking-tight">Party Accounts</h2>
          <p className="text-blue-900/60 font-black uppercase tracking-widest text-[9px] mt-2">Authorized Entities & Supply Chain</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-4">
        <div className="bg-slate-100 p-1 rounded-2xl border border-slate-200 flex gap-1">
          <button 
            onClick={() => setViewMode('customers')}
            className={cn(
              "px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
              viewMode === 'customers' ? "bg-white text-blue-900 shadow-sm" : "text-slate-400 hover:text-slate-900 hover:bg-white"
            )}
          >
            Clients
          </button>
          <button 
            onClick={() => setViewMode('suppliers')}
            className={cn(
              "px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
              viewMode === 'suppliers' ? "bg-white text-blue-900 shadow-sm" : "text-slate-400 hover:text-slate-900 hover:bg-white"
            )}
          >
            Suppliers
          </button>
        </div>

          <button 
            onClick={() => setShowDueOnly(!showDueOnly)}
            className={cn(
              "px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border-2",
              showDueOnly 
                ? "bg-red-600 border-red-600 text-white animate-pulse shadow-xl" 
                : "bg-white border-slate-100 text-slate-400 hover:border-slate-900/10"
            )}
          >
            {showDueOnly ? 'DEBTORS_ONLY' : 'COMPLETE_LEDGER'}
          </button>
          {isAdmin && (
            <button 
              onClick={exportToCSV}
              className="flex items-center gap-3 px-6 py-4 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-black transition-all shadow-xl active:scale-95"
            >
              <Download className="w-5 h-5" />
              ARCHIVE CSV
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="immersive-card bg-white p-6 border-slate-100 shadow-sm flex items-center justify-between group hover:border-red-500/20 transition-all">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-red-50 text-red-600 rounded-2xl group-hover:bg-red-600 group-hover:text-white transition-all">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Market Receivable</p>
              <h3 className="text-2xl font-black text-slate-900 font-mono italic">৳{totalMarketReceivable.toLocaleString()}</h3>
            </div>
          </div>
          <div className="text-right">
             <p className="text-[8px] font-black text-red-600 uppercase tracking-widest opacity-60">Customer Debt</p>
          </div>
        </div>
        
        <div className="immersive-card bg-white p-6 border-slate-100 shadow-sm flex items-center justify-between group hover:border-blue-900/20 transition-all">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-50 text-blue-900 rounded-2xl group-hover:bg-blue-900 group-hover:text-white transition-all">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Market Payable</p>
              <h3 className="text-2xl font-black text-slate-900 font-mono italic">৳{totalMarketPayable.toLocaleString()}</h3>
            </div>
          </div>
          <div className="text-right">
             <p className="text-[8px] font-black text-blue-900 uppercase tracking-widest opacity-60">Supplier Debt</p>
          </div>
        </div>
      </div>

      <div className="relative group">
        <input
          className="immersive-input w-full pl-14 h-14"
          placeholder={viewMode === 'customers' ? "Search clients..." : "Search suppliers..."}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {viewMode === 'customers' ? (
          filteredCustomers.map((customer) => {
            const stats = getCustomerStats(customer.phone);
            return (
              <div key={customer.id} className="immersive-card group hover:border-blue-900/40 transition-all bg-white p-8 border-slate-100 shadow-sm hover:shadow-2xl">
                <div className="flex items-start justify-between mb-8">
                  <div className="p-4 bg-blue-900 text-white rounded-2xl shadow-xl shadow-blue-900/10 group-hover:scale-110 transition-transform">
                    <Users className="w-6 h-6" />
                  </div>
                  <div className={cn(
                    "text-[10px] font-black uppercase tracking-[0.2em] px-4 py-2 rounded-xl border-2",
                    stats.totalDue > 0 ? "text-red-600 bg-red-50 border-red-500/10 animate-pulse" : "text-emerald-600 bg-emerald-50 border-emerald-500/10"
                  )}>
                    {stats.totalDue > 0 ? `DEBT: ৳${stats.totalDue.toLocaleString()}` : 'SETTLED'}
                  </div>
                </div>
                
                <h3 className="text-2xl font-black text-slate-900 mb-2 tracking-tight uppercase truncate leading-tight">{customer.name}</h3>
                
                <div className="space-y-6 mt-8">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-emerald-50/50 rounded-2xl p-4 border border-emerald-500/5">
                      <p className="text-[10px] font-black uppercase tracking-widest text-emerald-900/30 mb-2 flex items-center gap-2">
                        <Wallet className="w-3 h-3" /> PAID
                      </p>
                      <p className="text-lg font-black text-emerald-700 font-mono italic">৳{stats.totalPaid.toLocaleString()}</p>
                    </div>
                    <div className="bg-red-50/50 rounded-2xl p-4 border border-red-500/5">
                      <p className="text-[10px] font-black uppercase tracking-widest text-red-900/30 mb-2 flex items-center gap-2">
                        <TrendingUp className="w-3 h-3" /> DEBT
                      </p>
                      <p className="text-lg font-black text-red-700 font-mono italic">৳{stats.totalDue.toLocaleString()}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">GROSS_VOLUME</p>
                      <p className="text-base font-black text-slate-900 font-mono">{stats.totalKg.toFixed(2)} <span className="text-xs opacity-40">Kg/L</span></p>
                    </div>
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">TXN_COUNT</p>
                      <p className="text-base font-black text-blue-900 font-mono">{stats.purchaseCount} <span className="text-xs opacity-40">Orders</span></p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between py-3 border-b border-slate-50">
                      <div className="flex items-center gap-3">
                        <Phone className="w-4 h-4 text-slate-300" />
                        <span className="uppercase tracking-[0.2em] font-black text-[10px] text-slate-400">CONTACT</span>
                      </div>
                      <span className="font-mono text-sm font-black text-slate-900">{customer.phone}</span>
                    </div>
                    
                    <div className="flex items-center justify-between py-3 border-b border-slate-50">
                      <div className="flex items-center gap-3">
                        <MapPin className="w-4 h-4 text-slate-300" />
                        <span className="uppercase tracking-[0.2em] font-black text-[10px] text-slate-400">POSITION</span>
                      </div>
                      <span className="text-xs font-black text-slate-900 uppercase truncate max-w-[150px]">{customer.location || 'UNSPECIFIED'}</span>
                    </div>
                  </div>

                  <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-300 italic">LAST_ENGAGEMENT</span>
                    <span className="text-[10px] font-black text-blue-900 bg-blue-50 px-3 py-1 rounded-full uppercase tracking-widest">
                      {customer.lastPurchaseDate ? format(new Date(customer.lastPurchaseDate), 'MMM dd, yyyy') : 'NO_TXN'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          filteredSuppliers.map((supplier, idx) => (
            <div key={idx} className="immersive-card group hover:border-emerald-500/40 transition-all bg-white p-8 border-slate-100 shadow-sm hover:shadow-2xl">
              <div className="flex items-start justify-between mb-8">
                <div className="p-4 bg-emerald-900 text-white rounded-2xl shadow-xl shadow-emerald-900/10">
                  <Building2 className="w-6 h-6" />
                </div>
                <div className={cn(
                  "text-[10px] font-black uppercase tracking-[0.2em] px-4 py-2 rounded-xl border-2",
                  supplier.totalDue > 0 ? "text-red-600 bg-red-50 border-red-500/10 animate-pulse" : "text-emerald-600 bg-emerald-50 border-emerald-500/10"
                )}>
                  {supplier.totalDue > 0 ? `DEBT: ৳${supplier.totalDue.toLocaleString()}` : 'SETTLED'}
                </div>
              </div>
              
              <h3 className="text-2xl font-black text-slate-900 mb-2 tracking-tight uppercase truncate leading-tight">{supplier.name}</h3>
              
              <div className="space-y-6 mt-8">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-emerald-50/50 rounded-2xl p-4 border border-emerald-500/5">
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-900/30 mb-2 flex items-center gap-2">
                       PAID
                    </p>
                    <p className="text-lg font-black text-emerald-700 font-mono italic">৳{supplier.totalPaid.toLocaleString()}</p>
                  </div>
                  <div className="bg-red-50/50 rounded-2xl p-4 border border-red-500/5">
                    <p className="text-[10px] font-black uppercase tracking-widest text-red-900/30 mb-2 flex items-center gap-2">
                       DEBT
                    </p>
                    <p className="text-lg font-black text-red-700 font-mono italic">৳{supplier.totalDue.toLocaleString()}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">PROCURED_VAL</p>
                    <p className="text-base font-black text-slate-900 font-mono">৳{supplier.totalValue.toLocaleString()}</p>
                  </div>
                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">BATCH_COUNT</p>
                    <p className="text-base font-black text-emerald-900 font-mono">{supplier.productsCount} <span className="text-xs opacity-40">Lots</span></p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between py-3 border-b border-slate-50">
                    <div className="flex items-center gap-3">
                      <Phone className="w-4 h-4 text-slate-300" />
                      <span className="uppercase tracking-[0.2em] font-black text-[10px] text-slate-400">CONTACT</span>
                    </div>
                    <span className="font-mono text-sm font-black text-slate-900">{supplier.phone}</span>
                  </div>
                  
                  <div className="flex items-center justify-between py-3 border-b border-slate-50">
                    <div className="flex items-center gap-3">
                      <Package className="w-4 h-4 text-slate-300" />
                      <span className="uppercase tracking-[0.2em] font-black text-[10px] text-slate-400">LOGISTICS_VOL</span>
                    </div>
                    <span className="text-xs font-black text-slate-900 uppercase">{supplier.totalKg.toFixed(2)} Kg/Ltr</span>
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-300 italic">LAST_LOGGED</span>
                  <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full uppercase tracking-widest">
                    {supplier.lastDate ? format(new Date(supplier.lastDate), 'MMM dd, yyyy') : 'NO_RECORD'}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
        {(viewMode === 'customers' ? filteredCustomers.length : filteredSuppliers.length) === 0 && (
          <div className="col-span-full py-40 text-center border-4 border-dashed border-slate-50 rounded-[4rem]">
            <p className="text-slate-200 font-black uppercase text-2xl tracking-[0.4em]">DATA_VOID</p>
            <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.2em] mt-4 italic">No matching records found in the archive</p>
          </div>
        )}
      </div>
    </div>
  );
}
