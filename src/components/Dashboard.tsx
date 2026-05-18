import { useState, useEffect } from 'react';
import { TrendingUp, Package, ShoppingCart, DollarSign, Image as ImageIcon, X } from 'lucide-react';
import { Stats, Product } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { motion } from 'motion/react';
import { ref, query, orderByChild, limitToLast, onValue } from 'firebase/database';
import { db } from '../lib/firebase';
import InventoryAnalytics from './InventoryAnalytics';

interface DashboardProps {
  stats: Stats;
  isAdmin: boolean;
  isMasterAdmin?: boolean;
  currentAdmin: string;
}

export default function Dashboard({ stats, isAdmin, isMasterAdmin, currentAdmin }: DashboardProps) {
  const [recentProducts, setRecentProducts] = useState<Product[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [selectedMemo, setSelectedMemo] = useState<string | null>(null);
 
  useEffect(() => {
    // Recent products for the table
     const recentRef = query(ref(db, 'products'), orderByChild('date'), limitToLast(5));
     const unsubRecent = onValue(recentRef, (snapshot) => {
       const data = snapshot.val();
       if (data) {
         const prods = Object.entries(data).map(([id, val]) => ({
           id,
           ...(val as Product)
         })) as Product[];
         setRecentProducts(prods.sort((a, b) => {
           const dateA = a.date ? new Date(a.date).getTime() : 0;
           const dateB = b.date ? new Date(b.date).getTime() : 0;
           return dateB - dateA;
         }));
       } else {
         setRecentProducts([]);
       }
     });

    // All products for analytics
    const allRef = ref(db, 'products');
    const unsubAll = onValue(allRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setAllProducts(Object.entries(data).map(([id, val]) => ({ id, ...(val as Product) })));
      } else {
        setAllProducts([]);
      }
    });
 
     return () => {
       unsubRecent();
       unsubAll();
     };
   }, []);

  const cards = [
    { label: 'Total Items', value: stats.totalProductCount, icon: Package, meta: '+12 New' },
    { label: 'Stock Value', value: formatCurrency(stats.totalStockValue), icon: TrendingUp, meta: 'Inventory' },
    { label: 'Total Sales', value: formatCurrency(stats.totalSales), icon: ShoppingCart, meta: 'Live Update' },
    { label: 'Today Profit', value: formatCurrency(stats.todayProfit), icon: DollarSign, meta: 'Daily Sync' },
  ];

  return (
    <div className="space-y-10 animate-in fade-in duration-700">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card, idx) => (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            key={card.label} 
            className="bg-white border border-slate-100 rounded-[2rem] p-8 flex flex-col justify-between shadow-[0_8px_30px_rgb(0,0,0,0.02)] h-40 transition-all hover:shadow-xl hover:border-blue-100"
          >
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{card.label}</span>
            <div className="flex flex-col gap-2">
              <span className={cn(
                "font-black text-slate-900 font-mono italic transition-all duration-300",
                String(card.value).length > 15 ? "text-lg" : 
                String(card.value).length > 12 ? "text-xl" :
                String(card.value).length > 9 ? "text-2xl" : "text-3xl"
              )}>
                {card.value}
              </span>
              <span className="text-[9px] bg-blue-900 text-white px-3 py-1 rounded-full font-black uppercase tracking-widest self-start">
                {card.meta}
              </span>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Inventory Visualizations */}
      {allProducts.length > 0 && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 ml-1">
             <div className="w-1.5 h-8 bg-blue-900 rounded-full" />
             <div>
                <h4 className="text-[12px] font-black uppercase tracking-[0.2em] text-slate-900">Inventory Intelligence</h4>
                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Real-time supply visualization</p>
             </div>
          </div>
          <InventoryAnalytics products={allProducts} />
        </div>
      )}

      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 lg:col-span-8 immersive-card">
           <div className="flex justify-between items-center mb-8">
            <h2 className="text-xl font-bold flex items-center gap-3 text-slate-900 uppercase tracking-tight">
              <span className="w-1.5 h-8 bg-blue-900 rounded-full"></span> 
              Live Stock Feed
            </h2>
          </div>
          <div className="space-y-4">
            {recentProducts.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-[10px] text-slate-400 uppercase font-black tracking-[0.2em] border-b border-slate-50">
                      <th className="pb-6">Specification</th>
                      <th className="pb-6">Net Stock</th>
                      <th className="pb-6">Buy Rate</th>
                      <th className="pb-6 text-right">Ledger</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {recentProducts.map(product => (
                      <tr key={product.id} className="group hover:bg-slate-50/50 transition-colors">
                        <td className="py-6">
                          <div className="flex flex-col">
                            <span className="text-base font-black text-slate-900 uppercase tracking-tight">{product.name}</span>
                            <span className="text-[9px] text-blue-600 font-black uppercase tracking-[0.1em] mt-1">{product.supplierName || 'System Entry'}</span>
                          </div>
                        </td>
                        <td className="py-6">
                          <span className="text-sm font-black font-mono text-slate-900 bg-slate-100 px-3 py-1 rounded-lg">
                            {product.quantity.toFixed(2)} {product.unit}
                          </span>
                        </td>
                        <td className="py-6 text-sm text-blue-900 font-black font-mono italic">{formatCurrency(product.purchasePrice)}</td>
                        <td className="py-6 text-right">
                          {product.memoUrl ? (
                             <button 
                               onClick={() => setSelectedMemo(product.memoUrl!)}
                               className="p-2.5 bg-blue-900 text-white rounded-xl shadow-lg hover:bg-black transition-all active:scale-90"
                             >
                                <ImageIcon className="w-4 h-4" />
                             </button>
                          ) : (
                            <span className="text-[9px] text-slate-300 uppercase font-black tracking-widest italic">No Data</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] text-center py-20 border-2 border-dashed border-slate-100 rounded-[2rem]">
                Archive Empty. Awaiting initial stock synchronization...
              </p>
            )}
          </div>
        </div>

        <div className="col-span-12 lg:col-span-4 space-y-8">
          <div className="immersive-card">
            <h2 className="text-lg font-bold mb-8 flex items-center gap-3 text-slate-900 uppercase tracking-tight">
              <span className="w-1.5 h-6 bg-blue-900 rounded-full"></span> 
              Logistics Insights
            </h2>
            <ul className="space-y-6">
              {[
                "Monitor high-value stock levels.",
                "Review daily profit margins.",
                "Customer database growing successfully.",
                "Supply chain status: Operational"
              ].map((tip, i) => (
                <li key={i} className="flex gap-4 text-xs font-bold text-slate-600 items-center uppercase tracking-wide">
                  <div className="w-2 h-2 rounded-full bg-blue-900 shadow-[0_0_10px_rgba(30,58,138,0.5)]" />
                  {tip}
                </li>
              ))}
            </ul>
          </div>
          
          <div className="bg-blue-900 border border-blue-950 rounded-[2rem] p-8 flex items-center space-x-6 shadow-2xl shadow-blue-900/20 group">
            <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center text-white transition-transform group-hover:rotate-12">
              <TrendingUp className="w-8 h-8" />
            </div>
            <div>
              <p className="text-[9px] uppercase font-black tracking-[0.2em] text-blue-300">Terminal Access</p>
              <h3 className="text-lg font-black text-white uppercase mt-1">
                {isAdmin ? (
                  currentAdmin === 'Mr. ABUHURIRA' ? 'MR. ABUHURIRA' : currentAdmin
                ) : 'GUEST'}
              </h3>
              <p className="text-[10px] font-bold text-blue-200 mt-2 flex items-center gap-2">
                <span className="w-1 h-3 bg-red-500 rounded-full animate-pulse" />
                SYSTEM ONLINE
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Memo Viewer Modal */}
      {selectedMemo && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-8 bg-white/95 backdrop-blur-xl animate-in fade-in duration-500">
           <div className="relative max-w-5xl w-full flex flex-col items-center">
              <button 
                onClick={() => setSelectedMemo(null)}
                className="absolute -top-16 right-0 p-4 bg-red-500 text-white rounded-full hover:bg-black transition-all shadow-xl"
              >
                <X className="w-8 h-8" />
              </button>
              <img 
                src={selectedMemo} 
                alt="Stock Memo" 
                className="max-h-[75vh] w-auto border border-slate-200 rounded-[2.5rem] shadow-[0_30px_100px_rgba(0,0,0,0.1)]"
                referrerPolicy="no-referrer"
              />
              <div className="mt-8 text-center">
                 <p className="text-slate-900 font-black uppercase tracking-[0.4em] text-sm glitch-text">Supply Audit Verification</p>
                 <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mt-2 italic">Inventory Demo Ledger Entry Control</p>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
