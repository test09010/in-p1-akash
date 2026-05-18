import { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  Wallet, 
  Calendar, 
  Filter, 
  Download, 
  ArrowUpRight, 
  ArrowDownRight,
  PieChart as PieChartIcon,
  BarChart as BarChartIcon
} from 'lucide-react';
import { ref, onValue } from 'firebase/database';
import { db } from '../lib/firebase';
import { Sale } from '../types';
import { format, startOfDay, endOfDay, startOfMonth, endOfMonth, startOfYear, endOfYear, isWithinInterval, parseISO } from 'date-fns';
import { cn, formatCurrency } from '../lib/utils';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart,
  Pie,
  Legend
} from 'recharts';

export default function ProfitAnalytics({ isAdmin, isMasterAdmin }: { isAdmin: boolean, isMasterAdmin?: boolean }) {
  const [sales, setSales] = useState<Sale[]>([]);
  const [filterType, setFilterType] = useState<'day' | 'month' | 'year' | 'all'>('month');
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [selectedYear, setSelectedYear] = useState(format(new Date(), 'yyyy'));

  useEffect(() => {
    const salesRef = ref(db, 'sales');
    const unsub = onValue(salesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setSales(Object.entries(data).map(([id, val]) => ({ id, ...val as Sale })));
      } else {
        setSales([]);
      }
    });
    return () => unsub();
  }, []);

  const getFilteredSales = () => {
    return sales.filter(sale => {
      const saleDate = sale.date ? new Date(sale.date) : new Date();
      
      if (filterType === 'day') {
        const targetDate = parseISO(selectedDate);
        return isWithinInterval(saleDate, { 
          start: startOfDay(targetDate), 
          end: endOfDay(targetDate) 
        });
      }
      
      if (filterType === 'month') {
        const targetMonth = parseISO(`${selectedMonth}-01`);
        return isWithinInterval(saleDate, { 
          start: startOfMonth(targetMonth), 
          end: endOfMonth(targetMonth) 
        });
      }
      
      if (filterType === 'year') {
        const targetYear = parseISO(`${selectedYear}-01-01`);
        return isWithinInterval(saleDate, { 
          start: startOfYear(targetYear), 
          end: endOfYear(targetYear) 
        });
      }
      
      return true;
    });
  };

  const filteredSales = getFilteredSales();

  const stats = filteredSales.reduce((acc, sale) => {
    const profit = sale.totalProfit || 0;
    const saleAmount = sale.totalSalePrice || 0;
    const isWholesale = sale.saleType === 'wholesale';
    
    if (isWholesale) {
      acc.wholesaleProfit += profit;
      acc.wholesaleSales += saleAmount;
      acc.wholesaleCount += 1;
    } else {
      acc.retailProfit += profit;
      acc.retailSales += saleAmount;
      acc.retailCount += 1;
    }
    acc.totalProfit += profit;
    acc.totalSales += saleAmount;
    return acc;
  }, {
    wholesaleProfit: 0,
    retailProfit: 0,
    totalProfit: 0,
    wholesaleSales: 0,
    retailSales: 0,
    totalSales: 0,
    wholesaleCount: 0,
    retailCount: 0
  });

  const chartData = [
    { name: 'Wholesale', profit: stats.wholesaleProfit, sales: stats.wholesaleSales },
    { name: 'Retail', profit: stats.retailProfit, sales: stats.retailSales }
  ];

  const pieData = [
    { name: 'Wholesale', value: stats.wholesaleProfit },
    { name: 'Retail', value: stats.retailProfit }
  ];

  const COLORS = ['#1e3a8a', '#64748b'];

  return (
    <div className="space-y-10 animate-in fade-in duration-1000 pb-24">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-10">
        <div>
          <h2 className="text-2xl font-serif font-black text-slate-900 uppercase tracking-tight">Profit Analytics</h2>
          <p className="text-blue-900/60 font-black uppercase tracking-widest text-[9px] mt-2 flex items-center gap-2">
            <span className="w-6 h-[1.5px] bg-blue-900/30"></span>
            Financial intelligence & performance metrics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div className="bg-slate-100 p-1 rounded-2xl border border-slate-200 flex gap-1">
            {(['day', 'month', 'year', 'all'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={cn(
                  "px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                  filterType === t 
                    ? "bg-white text-blue-900 shadow-sm" 
                    : "text-slate-400 hover:text-slate-900 hover:bg-white"
                )}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4">
            {filterType === 'day' && (
              <input
                type="date"
                className="immersive-input h-16 w-48 px-6 text-sm font-black border-2 border-slate-900 bg-white"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            )}
            {filterType === 'month' && (
              <input
                type="month"
                className="immersive-input h-16 w-48 px-6 text-sm font-black border-2 border-slate-900 bg-white"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
              />
            )}
            {filterType === 'year' && (
              <select
                className="immersive-input h-16 w-40 px-6 text-sm font-black border-2 border-slate-900 bg-white appearance-none cursor-pointer"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
              >
                {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(year => (
                  <option key={year} value={year.toString()}>{year}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
        <div className="immersive-card border-blue-600/10 bg-white p-8 relative overflow-hidden shadow-lg shadow-blue-900/5">
          <div className="flex items-start justify-between relative z-10">
            <div className="p-4 bg-blue-900 text-white rounded-2xl shadow-lg">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest border border-emerald-500/10">
              <ArrowUpRight className="w-3.5 h-3.5" /> TREND_POSITIVE
            </div>
          </div>
          <div className="mt-8 relative z-10">
            <p className="text-[10px] text-blue-900/60 font-black uppercase tracking-widest mb-3 italic">TOTAL_NET_YIELD</p>
            <h3 className="text-4xl font-black text-slate-900 font-mono tracking-tight italic">৳{stats.totalProfit.toLocaleString()}</h3>
          </div>
          <div className="mt-6 pt-6 border-t border-slate-50 relative z-10">
            <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold italic">VOLUME: ৳{stats.totalSales.toLocaleString()}</p>
          </div>
          {/* Abstract mesh background */}
          <div className="absolute -right-20 -bottom-20 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl"></div>
        </div>

        <div className="immersive-card border-slate-100 group hover:border-blue-900/10 transition-all bg-white p-10 hover:shadow-2xl">
          <div className="flex items-start justify-between">
            <div className="p-5 bg-slate-900 text-white rounded-[2rem] shadow-xl group-hover:scale-110 transition-transform">
              <Wallet className="w-8 h-8" />
            </div>
            <div className="text-[10px] font-black uppercase tracking-widest text-blue-900 bg-blue-50 px-3 py-1 rounded-lg">WHOLESALE</div>
          </div>
          <div className="mt-10">
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.3em] mb-4 italic">B2B_YIELD</p>
            <h3 className="text-4xl font-black text-slate-900 font-mono tracking-tight italic">৳{stats.wholesaleProfit.toLocaleString()}</h3>
          </div>
          <div className="mt-8 flex items-center justify-between border-t border-slate-50 pt-8">
            <span className="text-[10px] text-slate-900 font-black tracking-widest uppercase bg-slate-50 px-3 py-1 rounded-full">{stats.wholesaleCount} BATCHES</span>
            <span className="text-xs font-black text-blue-900 font-mono italic">
              {stats.wholesaleSales > 0 ? ((stats.wholesaleProfit / stats.wholesaleSales) * 100).toFixed(1) : 0}% MARGIN
            </span>
          </div>
        </div>

        <div className="immersive-card border-slate-100 group hover:border-blue-900/10 transition-all bg-white p-10 hover:shadow-2xl">
          <div className="flex items-start justify-between">
            <div className="p-5 bg-slate-100 text-slate-900 rounded-[2rem] shadow-sm group-hover:bg-slate-900 group-hover:text-white transition-all">
              <BarChartIcon className="w-8 h-8" />
            </div>
            <div className="text-[10px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-50 px-3 py-1 rounded-lg">DIRECT_SALE</div>
          </div>
          <div className="mt-10">
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.3em] mb-4 italic">B2C_YIELD</p>
            <h3 className="text-4xl font-black text-slate-900 font-mono tracking-tight italic">৳{stats.retailProfit.toLocaleString()}</h3>
          </div>
          <div className="mt-8 flex items-center justify-between border-t border-slate-50 pt-8">
            <span className="text-[10px] text-slate-900 font-black tracking-widest uppercase bg-slate-50 px-3 py-1 rounded-full">{stats.retailCount} TXNS</span>
            <span className="text-xs font-black text-emerald-600 font-mono italic">
              {stats.retailSales > 0 ? ((stats.retailProfit / stats.retailSales) * 100).toFixed(1) : 0}% MARGIN
            </span>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="immersive-card p-10 h-[500px] bg-white border-slate-100 shadow-sm hover:shadow-2xl transition-all">
          <div className="flex items-center justify-between mb-10 pb-6 border-b border-slate-50">
             <h4 className="text-xs font-black uppercase tracking-[0.4em] text-slate-900 flex items-center gap-4">
               <span className="w-2 h-6 bg-blue-900"></span> Profit Performance
             </h4>
          </div>
          <div className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="4 4" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="name" stroke="#cbd5e1" fontSize={11} fontWeight={900} tickLine={false} axisLine={false} padding={{ left: 20, right: 20 }} />
                <YAxis stroke="#cbd5e1" fontSize={11} fontWeight={900} tickLine={false} axisLine={false} tickFormatter={(val) => `৳${val/1000}k`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '16px', color: '#fff', padding: '16px', boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.5)' }}
                  itemStyle={{ color: '#fff', fontSize: '13px', fontWeight: '900', textTransform: 'uppercase' }}
                  cursor={{ fill: '#f8fafc' }}
                />
                <Bar dataKey="profit" radius={[12, 12, 12, 12]} barSize={80}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index === 0 ? '#1e3a8a' : '#0f172a'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="immersive-card p-10 h-[500px] bg-white border-slate-100 shadow-sm hover:shadow-2xl transition-all">
          <div className="flex items-center justify-between mb-10 pb-6 border-b border-slate-50">
             <h4 className="text-xs font-black uppercase tracking-[0.4em] text-slate-900 flex items-center gap-4">
               <span className="w-2 h-6 bg-blue-900"></span> Segment Distribution
             </h4>
          </div>
          <div className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={100}
                  outerRadius={140}
                  paddingAngle={8}
                  dataKey="value"
                  stroke="none"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '16px', color: '#fff', padding: '16px', boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.5)' }}
                  itemStyle={{ fontSize: '13px', fontWeight: '900', textTransform: 'uppercase' }}
                />
                <Legend verticalAlign="bottom" height={60} formatter={(value) => <span className="text-[11px] uppercase tracking-[0.3em] font-black text-slate-400 mx-4">{value}</span>} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
