import React from 'react';
import { 
  Scale, 
  DollarSign, 
  PieChart as PieChartIcon, 
  BarChart as BarChartIcon,
  TrendingUp,
  Package
} from 'lucide-react';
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
  Legend,
  LineChart,
  Line
} from 'recharts';
import { Product } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { format, startOfDay, subDays, isAfter } from 'date-fns';

interface InventoryAnalyticsProps {
  products: Product[];
}

export default function InventoryAnalytics({ products }: InventoryAnalyticsProps) {
  // 1. Stock levels by inferred category (first word of name)
  const categoryData = products.reduce((acc, p) => {
    const category = p.name.split(' ')[0] || 'Other';
    const existing = acc.find(item => item.name === category);
    if (existing) {
      existing.value = Math.round((existing.value + (p.quantity || 0)) * 100) / 100;
      existing.priceValue = Math.round((existing.priceValue + (p.purchasePrice || 0)) * 100) / 100;
    } else {
      acc.push({ name: category, value: p.quantity || 0, priceValue: p.purchasePrice || 0 });
    }
    return acc;
  }, [] as { name: string, value: number, priceValue: number }[]).sort((a, b) => b.value - a.value).slice(0, 8);

  // 2. Quantity distribution by unit
  const unitData = products.reduce((acc, p) => {
    const unit = p.unit?.toUpperCase() || 'KG';
    const existing = acc.find(item => item.name === unit);
    if (existing) {
      existing.value += 1;
      existing.quantity = Math.round((existing.quantity + (p.quantity || 0)) * 100) / 100;
    } else {
      acc.push({ name: unit, value: 1, quantity: p.quantity || 0 });
    }
    return acc;
  }, [] as { name: string, value: number, quantity: number }[]);

  // 3. Stock value over time (last 30 days)
  const last30Days = Array.from({ length: 30 }, (_, i) => {
    const date = subDays(new Date(), i);
    return {
      date: format(date, 'MMM dd'),
      rawDate: startOfDay(date),
      value: 0
    };
  }).reverse();

  products.forEach(p => {
    const pDate = p.date ? startOfDay(new Date(p.date)) : null;
    if (pDate) {
      last30Days.forEach(day => {
        if (pDate <= day.rawDate) {
          day.value = Math.round((day.value + (p.purchasePrice || 0)) * 100) / 100;
        }
      });
    }
  });

  const COLORS = ['#d4af37', '#4b5563', '#10b981', '#ef4444', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899'];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6 animate-in fade-in duration-700">
      {/* Category Wise Distribution */}
      <div className="immersive-card p-6 bg-white border-gold-500/10 min-h-[350px]">
        <div className="flex items-center justify-between mb-6">
          <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-900 flex items-center gap-2">
            <BarChartIcon className="w-4 h-4 text-gold-600" /> Stock by Category
          </h4>
        </div>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={categoryData} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={true} vertical={false} />
            <XAxis type="number" stroke="#999" fontSize={8} tickLine={false} axisLine={false} />
            <YAxis dataKey="name" type="category" stroke="#999" fontSize={8} tickLine={false} axisLine={false} width={60} />
            <Tooltip 
              contentStyle={{ backgroundColor: '#fff', border: '1px solid #d4af3720', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
              itemStyle={{ color: '#d4af37', fontSize: '10px', fontWeight: 'bold' }}
            />
            <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={20} fill="#d4af37" />
          </BarChart>
        </ResponsiveContainer>
        <p className="text-[8px] text-gray-400 uppercase font-bold tracking-widest mt-2 text-center">Top categories by total quantity</p>
      </div>

      {/* Value Trend */}
      <div className="immersive-card p-6 bg-white border-gold-500/10 min-h-[350px]">
        <div className="flex items-center justify-between mb-6">
          <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-gold-600" /> Stock Value Trend
          </h4>
        </div>
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={last30Days}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
            <XAxis dataKey="date" stroke="#999" fontSize={8} tickLine={false} axisLine={false} tick={{ dy: 10 }} />
            <YAxis stroke="#999" fontSize={8} tickLine={false} axisLine={false} tickFormatter={(val) => `৳${val/1000}k`} />
            <Tooltip 
              contentStyle={{ backgroundColor: '#fff', border: '1px solid #d4af3720', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
              itemStyle={{ color: '#d4af37', fontSize: '10px', fontWeight: 'bold' }}
            />
            <Line type="monotone" dataKey="value" stroke="#d4af37" strokeWidth={3} dot={false} activeDot={{ r: 4, fill: '#d4af37', stroke: '#fff' }} />
          </LineChart>
        </ResponsiveContainer>
        <p className="text-[8px] text-gray-400 uppercase font-bold tracking-widest mt-2 text-center">Cumulative inventory value (last 30 days)</p>
      </div>

      {/* Unit Distribution */}
      <div className="immersive-card p-6 bg-white border-gold-500/10 min-h-[350px]">
        <div className="flex items-center justify-between mb-6">
          <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-900 flex items-center gap-2">
            <PieChartIcon className="w-4 h-4 text-gold-600" /> Unit Distribution
          </h4>
        </div>
        <ResponsiveContainer width="100%" height={230}>
          <PieChart>
            <Pie
              data={unitData}
              cx="50%"
              cy="50%"
              innerRadius={50}
              outerRadius={80}
              paddingAngle={5}
              dataKey="quantity"
              nameKey="name"
              stroke="none"
            >
              {unitData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip 
              contentStyle={{ backgroundColor: '#fff', border: '1px solid #d4af3720', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
              itemStyle={{ fontSize: '10px', fontWeight: 'bold' }}
            />
            <Legend verticalAlign="bottom" height={36} formatter={(value) => <span className="text-[9px] uppercase tracking-widest font-black text-gray-400">{value}</span>} />
          </PieChart>
        </ResponsiveContainer>
        <p className="text-[8px] text-gray-400 uppercase font-bold tracking-widest mt-4 text-center">Volume distribution by unit type</p>
      </div>
    </div>
  );
}
