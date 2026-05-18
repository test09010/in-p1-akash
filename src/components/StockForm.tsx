import { useState, useEffect } from 'react';
import { Package, Plus, Loader2, Image as ImageIcon, Search, X, Trash2 } from 'lucide-react';
import { ref, push, serverTimestamp, update, onValue } from 'firebase/database';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Product } from '../types';
import { cn } from '../lib/utils';

interface StockFormProps {
  isAdmin: boolean;
  isMasterAdmin?: boolean;
  currentAdmin: string;
}

export default function StockForm({ isAdmin, isMasterAdmin, currentAdmin }: StockFormProps) {
  const [loading, setLoading] = useState(false);
  const [existingProducts, setExistingProducts] = useState<Product[]>([]);
  const [items, setItems] = useState<Array<{
    id?: string;
    name: string;
    quantity: string;
    unit: string;
    unitPrice: string;
    totalPrice: string;
  }>>([{ name: '', quantity: '', unit: 'KG', unitPrice: '', totalPrice: '' }]);

  useEffect(() => {
    const productsRef = ref(db, 'products');
    const unsub = onValue(productsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data).map(([id, val]) => ({
          id,
          ...(val as any)
        })) as Product[];
        setExistingProducts(list);
      }
    });
    return () => unsub();
  }, []);

  const [supplierData, setSupplierData] = useState({
    supplierName: '',
    supplierPhone: '',
    paidAmount: '',
    date: new Date().toISOString().split('T')[0],
    memoUrl: ''
  });

  const addItem = () => {
    setItems([...items, { name: '', quantity: '', unit: 'KG', unitPrice: '', totalPrice: '' }]);
  };

  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const updateItem = (index: number, field: string, value: string) => {
    const newItems = [...items];
    const item = { ...newItems[index], [field]: value };
    
    // Improved precision calculations
    if (field === 'quantity' || field === 'unitPrice') {
      const q = parseFloat(field === 'quantity' ? value : item.quantity) || 0;
      const p = parseFloat(field === 'unitPrice' ? value : item.unitPrice) || 0;
      item.totalPrice = (Math.round(q * p * 100) / 100).toFixed(2);
    } else if (field === 'totalPrice') {
      const t = parseFloat(value) || 0;
      const q = parseFloat(item.quantity) || 1;
      item.unitPrice = (Math.round((t / q) * 100) / 100).toFixed(2);
    }

    newItems[index] = item;
    setItems(newItems);
  };

  const totalPurchasePrice = Math.round(items.reduce((acc, item) => acc + (parseFloat(item.totalPrice) || 0), 0) * 100) / 100;
  const dueAmount = Math.round((totalPurchasePrice - (parseFloat(supplierData.paidAmount) || 0)) * 100) / 100;

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    if (!isAdmin) return alert('Admin Access Required to add stock.');
    if (items.some(item => !item.name || !item.quantity || !item.totalPrice)) {
      return alert('Please fill in all product details');
    }
    setLoading(true);
    
    try {
      const updates: any = {};
      const batchDate = serverTimestamp();
      const batchId = `BATCH-${Date.now()}`;
      
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const quantityValue = parseFloat(item.quantity) || 0;
        const finalQuantity = item.unit === 'GM' ? quantityValue / 1000 : quantityValue;
        
        const price = parseFloat(item.totalPrice) || 0;
        const proportion = price / (totalPurchasePrice || 1);
        const itemPaid = Math.round(((parseFloat(supplierData.paidAmount) || 0) * proportion) * 100) / 100;
        const itemDue = Math.round((price - itemPaid) * 100) / 100;

        let productId = item.id;

        if (!productId) {
          // New Product Definition
          productId = push(ref(db, 'products')).key || `P-${Date.now()}`;
          updates[`/products/${productId}`] = {
            id: productId,
            name: item.name,
            quantity: finalQuantity,
            unit: item.unit as 'KG' | 'GM' | 'Liter',
            unitPrice: parseFloat(item.unitPrice) || 0,
            purchasePrice: parseFloat(item.unitPrice) || 0,
            addedBy: currentAdmin
          };
        } else {
          // Update Existing Product Total
          const existingProduct = existingProducts.find(p => p.id === productId);
          if (existingProduct) {
             updates[`/products/${productId}/quantity`] = (existingProduct.quantity || 0) + finalQuantity;
             updates[`/products/${productId}/purchasePrice`] = parseFloat(item.unitPrice) || existingProduct.purchasePrice;
          }
        }

        // Independent Purchase Entry
        const purchaseKey = push(ref(db, 'purchases')).key;
        updates[`/purchases/${purchaseKey}`] = {
          id: purchaseKey,
          productId,
          productName: item.name,
          quantity: finalQuantity,
          unit: item.unit,
          purchasePrice: parseFloat(item.unitPrice) || 0,
          totalPrice: price,
          paidAmount: itemPaid,
          dueAmount: itemDue,
          supplierName: supplierData.supplierName,
          supplierPhone: supplierData.supplierPhone,
          date: batchDate,
          batchId: batchId,
          memoUrl: supplierData.memoUrl || '',
          addedBy: currentAdmin
        };
      }

      await update(ref(db), updates);
      
      alert('Stock successfully updated!');
      setItems([{ name: '', quantity: '', unit: 'KG', unitPrice: '', totalPrice: '' }]);
      setSupplierData({
        supplierName: '',
        supplierPhone: '',
        paidAmount: '',
        date: new Date().toISOString().split('T')[0],
        memoUrl: ''
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: any) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert("File size too large (max 2MB)");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setSupplierData({ ...supplierData, memoUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in slide-in-from-bottom-4 duration-700 pb-20">
      <div className="flex items-center gap-4">
        <div className="p-3 bg-blue-900/10 rounded-2xl border border-blue-900/20">
          <Package className="w-8 h-8 text-blue-900" />
        </div>
        <div>
          <h2 className="text-2xl font-serif font-black text-slate-900 uppercase tracking-tight">Supply Inflow</h2>
          <p className="text-slate-400 font-bold uppercase tracking-widest text-[9px]">Independent Stock Ledger Entry</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Supplier Info Section */}
        <div className="immersive-card border-slate-100 bg-white shadow-sm overflow-hidden">
           <div className="bg-slate-900 px-6 py-2">
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-white flex items-center gap-2">
                <Plus className="w-3 h-3" /> Supplier Logistics
              </h3>
           </div>
            <div className="p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              <div className="space-y-2">
                <label className="text-[10px] text-slate-400 uppercase tracking-[0.2em] ml-1 font-black">Supplier Identity</label>
                <input
                  required
                  className="immersive-input"
                  placeholder="Honey Farm / Entity name"
                  value={supplierData.supplierName}
                  onChange={(e) => setSupplierData({...supplierData, supplierName: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] text-slate-400 uppercase tracking-[0.2em] ml-1 font-black">Secure Line</label>
                <input
                  required
                  type="tel"
                  className="immersive-input"
                  placeholder="01XXXXXXXXX"
                  value={supplierData.supplierPhone}
                  onChange={(e) => setSupplierData({...supplierData, supplierPhone: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] text-slate-400 uppercase tracking-[0.2em] ml-1 font-black">Entry Timestamp</label>
                <input
                  required
                  type="date"
                  className="immersive-input [color-scheme:light]"
                  value={supplierData.date}
                  onChange={(e) => setSupplierData({...supplierData, date: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] text-emerald-600 uppercase tracking-[0.2em] ml-1 font-black underline underline-offset-4">Settlement Paid (৳)</label>
                <input
                  required
                  type="number"
                  className="immersive-input border-emerald-500/10 bg-emerald-50/10 text-emerald-700 font-bold"
                  placeholder="0.00"
                  value={supplierData.paidAmount}
                  onChange={(e) => setSupplierData({...supplierData, paidAmount: e.target.value})}
                />
              </div>
           </div>
        </div>

        {/* Invoice/Memo Attachment */}
        <div className="immersive-card border-slate-100 bg-white py-6 px-10 flex items-center justify-between shadow-sm">
           <div className="flex items-center gap-6">
              <div className="p-4 bg-blue-900/5 text-blue-900 rounded-2xl border border-blue-900/10 shadow-inner">
                 <ImageIcon className="w-8 h-8" />
              </div>
              <div>
                 <p className="text-sm font-black text-slate-900 uppercase tracking-widest">Digital Ledger Proof</p>
                 <p className="text-[10px] text-slate-400 uppercase font-bold tracking-[0.1em] mt-1 italic">Attach Physical Memo / Transaction Screenshot</p>
              </div>
           </div>
           <div className="relative">
              <input type="file" accept="image/*" className="hidden" id="memo-up" onChange={handleFileChange} />
              <label htmlFor="memo-up" className="px-10 py-4 bg-slate-900 text-white text-[10px] font-black uppercase tracking-[0.2em] rounded-2xl cursor-pointer hover:bg-black transition-all shadow-xl active:scale-95 flex items-center gap-3">
                <Search className="w-4 h-4" />
                {supplierData.memoUrl ? 'REPLACE ARCHIVE' : 'UPLOAD MEMO'}
              </label>
           </div>
        </div>

        {/* Product Items Section */}
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <div>
               <h3 className="text-[12px] font-black uppercase tracking-[0.3em] text-slate-900">Inventory Payload</h3>
               <p className="text-[9px] text-slate-400 uppercase font-bold mt-1">Specify items entering the warehouse</p>
            </div>
            <button 
              type="button" 
              onClick={addItem}
              className="flex items-center gap-3 px-8 py-3 bg-blue-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-black transition-all shadow-xl active:scale-95"
            >
              <Plus className="w-4 h-4" /> Add Item Line
            </button>
          </div>

          <div className="space-y-4">
            {items.map((item, index) => (
              <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-4 p-6 bg-white border border-slate-100 rounded-3xl animate-in fade-in slide-in-from-left-4 duration-500 shadow-sm relative group">
                <div className="md:col-span-12 lg:col-span-4 space-y-2">
                  <label className="text-[10px] text-slate-400 uppercase tracking-[0.2em] font-black ml-1">Product Description</label>
                  <div className="relative">
                    <input
                      required
                      className="immersive-input"
                      placeholder="e.g. Mustard Honey Premium..."
                      value={item.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        const newItems = [...items];
                        newItems[index] = { ...newItems[index], name: val };
                        setItems(newItems);
                      }}
                    />
                    {/* Search results dropdown */}
                    {item.name.length > 0 && !item.id && (
                      <div className="absolute z-20 left-0 right-0 top-full mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl max-h-60 overflow-y-auto p-2">
                        {existingProducts
                          .filter(p => (p.name || '').toLowerCase().includes(item.name.toLowerCase()))
                          .map(p => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                const newItems = [...items];
                                newItems[index] = { 
                                  ...newItems[index], 
                                  id: p.id, 
                                  name: p.name, 
                                  unit: p.unit,
                                  unitPrice: p.unitPrice?.toString() || ''
                                };
                                setItems(newItems);
                              }}
                              className="w-full text-left px-6 py-3 hover:bg-blue-50 rounded-xl transition-all flex justify-between items-center group/item"
                            >
                              <div>
                                <p className="text-sm font-bold text-slate-900 uppercase tracking-tight group-hover/item:text-blue-900">{p.name}</p>
                                <p className="text-[9px] text-slate-400 uppercase font-bold mt-0.5">Stock Balance: <span className="text-slate-900">{p.quantity} {p.unit}</span></p>
                              </div>
                              <Plus className="w-3.5 h-3.5 text-slate-300 group-hover/item:text-blue-900 transition-all" />
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="md:col-span-6 lg:col-span-3 space-y-2">
                  <label className="text-[10px] text-slate-400 uppercase tracking-[0.2em] font-black ml-1">Mass / Volume</label>
                  <div className="flex items-center gap-3">
                    <div className="flex bg-white rounded-lg border-2 border-slate-200 overflow-hidden transition-all duration-300 focus-within:ring-2 focus-within:ring-blue-100/30 focus-within:border-blue-900 shadow-sm h-[40px] w-[100px]">
                      <input
                        required
                        type="number"
                        step="0.01"
                        className="w-full h-full text-xs font-black px-2 outline-none text-slate-900 placeholder:text-slate-300"
                        placeholder="0.0"
                        value={item.quantity}
                        onChange={(e) => updateItem(index, 'quantity', e.target.value)}
                      />
                    </div>
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
                      {['KG', 'GM', 'Liter'].map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => updateItem(index, 'unit', u)}
                          className={cn(
                            "px-2 h-7 rounded-md text-[9px] font-black uppercase transition-all duration-200",
                            item.unit === u 
                              ? "bg-blue-600 text-white shadow-sm" 
                              : "text-slate-400 hover:bg-white hover:text-slate-600"
                          )}
                        >
                          {u === 'Liter' ? 'LTR' : u}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="md:col-span-6 lg:col-span-2 space-y-2">
                  <label className="text-[10px] text-slate-400 uppercase tracking-[0.2em] font-black ml-1">Purchase Rate</label>
                  <input
                    required
                    type="number"
                    className="immersive-input border-blue-900/5 bg-blue-50/10 text-blue-900"
                    placeholder="Rate"
                    value={item.unitPrice}
                    onChange={(e) => updateItem(index, 'unitPrice', e.target.value)}
                  />
                </div>
                <div className="md:col-span-12 lg:col-span-3 space-y-2">
                  <label className="text-[10px] text-slate-900 uppercase tracking-[0.2em] font-black ml-1 underline underline-offset-4 decoration-blue-900/10">Line Total (৳)</label>
                  <div className="flex items-center gap-3">
                    <input
                      required
                      type="number"
                      className="immersive-input border-slate-900/5 bg-slate-900 text-white font-bold"
                      placeholder="Total"
                      value={item.totalPrice}
                      onChange={(e) => updateItem(index, 'totalPrice', e.target.value)}
                    />
                    <button 
                      type="button" 
                      onClick={() => removeItem(index)}
                      className="p-3 text-slate-300 hover:text-red-500 transition-all hover:bg-red-50 rounded-xl"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Calculation Summary */}
        <div className="immersive-card border-slate-100 bg-white shadow-md p-8 flex flex-col md:flex-row items-center justify-between gap-8 border-t-4 border-t-blue-900">
           <div className="flex flex-wrap gap-12 text-slate-900">
              <div>
                 <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest mb-1">Payload Count</p>
                 <p className="text-xl font-bold font-mono">{items.length}</p>
              </div>
              <div>
                 <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest mb-1">Stock Valuation</p>
                 <p className="text-xl font-bold text-blue-900 font-mono">৳{totalPurchasePrice.toLocaleString()}</p>
              </div>
              <div>
                 <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest mb-1">Final Debt</p>
                 <p className={cn("text-xl font-bold font-mono", dueAmount > 0 ? "text-red-600" : "text-emerald-600")}>
                    ৳{dueAmount.toLocaleString()}
                 </p>
              </div>
           </div>
           
           <button
            type="submit"
            disabled={loading || !isAdmin}
            className={cn(
              "bg-blue-900 text-white px-12 py-4 rounded-2xl flex items-center justify-center gap-3 transition-all hover:bg-black active:scale-95 shadow-xl shadow-blue-900/10",
              (loading || !isAdmin) && "opacity-50 cursor-not-allowed"
            )}
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
              <>
                <Package className="w-4 h-4" />
                <span className="text-[10px] font-black uppercase tracking-widest">Execute Stock Payload</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
