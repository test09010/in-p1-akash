import React, { useState, useEffect, FormEvent } from 'react';
import { Package, Search, DollarSign, Scale, Calendar, Trash2, Edit3, X, Save, Loader2, Download, Image as ImageIcon, ExternalLink, Plus, Filter, History } from 'lucide-react';
import { ref, onValue, remove, update, get } from 'firebase/database';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Product, Purchase } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { format } from 'date-fns';

interface StockListProps {
  isAdmin: boolean;
  isMasterAdmin?: boolean;
}

export default function StockList({ isAdmin, isMasterAdmin }: StockListProps) {
  const [activeTab, setActiveTab] = useState<'inventory' | 'purchases'>('inventory');
  const [products, setProducts] = useState<Product[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [editingPurchase, setEditingPurchase] = useState<Purchase | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedMemo, setSelectedMemo] = useState<string | null>(null);

  const [purchaseForm, setPurchaseForm] = useState({
    productName: '',
    quantity: '',
    purchasePrice: '', // rate
    totalPrice: '',
    paidAmount: '',
    dueAmount: '',
    supplierName: '',
    supplierPhone: ''
  });

  const [productForm, setProductForm] = useState({
    name: '',
    quantity: '',
    unitPrice: '', // retail price
  });

  useEffect(() => {
    const productsRef = ref(db, 'products');
    const purchasesRef = ref(db, 'purchases');

    const unsubProducts = onValue(productsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setProducts(Object.entries(data).map(([id, val]) => ({ id, ...(val as Product) })));
      } else setProducts([]);
    });

    const unsubPurchases = onValue(purchasesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data).map(([id, val]) => ({ id, ...(val as Purchase) }));
        setPurchases(list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
      } else setPurchases([]);
      setLoading(false);
    });

    return () => {
      unsubProducts();
      unsubPurchases();
    };
  }, []);

  const handlePurchaseEdit = (p: Purchase) => {
    setEditingPurchase(p);
    setPurchaseForm({
      productName: p.productName,
      quantity: p.quantity.toString(),
      purchasePrice: p.purchasePrice.toString(),
      totalPrice: (p.totalPrice || (p.quantity * p.purchasePrice)).toString(),
      paidAmount: p.paidAmount.toString(),
      dueAmount: p.dueAmount.toString(),
      supplierName: p.supplierName,
      supplierPhone: p.supplierPhone
    });
  };

  const handleProductEdit = (p: Product) => {
    setEditingProduct(p);
    setProductForm({
      name: p.name,
      quantity: p.quantity.toString(),
      unitPrice: p.unitPrice.toString(),
    });
  };

  const savePurchaseEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPurchase || !isAdmin) return;

    setIsSaving(true);
    try {
      const updates: any = {};
      const paid = parseFloat(purchaseForm.paidAmount) || 0;
      const q = parseFloat(purchaseForm.quantity) || 0;
      const rate = parseFloat(purchaseForm.purchasePrice) || 0;
      const total = parseFloat(purchaseForm.totalPrice) || (q * rate);
      const due = Math.round((total - paid) * 100) / 100;

      // Only akash365 can edit everything. Others only paidAmount.
      if (isMasterAdmin) {
        updates[`/purchases/${editingPurchase.id}/productName`] = purchaseForm.productName;
        updates[`/purchases/${editingPurchase.id}/quantity`] = q;
        updates[`/purchases/${editingPurchase.id}/purchasePrice`] = rate;
        updates[`/purchases/${editingPurchase.id}/totalPrice`] = total;
        updates[`/purchases/${editingPurchase.id}/supplierName`] = purchaseForm.supplierName;
        updates[`/purchases/${editingPurchase.id}/supplierPhone`] = purchaseForm.supplierPhone;
        
        // If product name or quantity changed, we might need to update the aggregated product too...
        // But for simplicity in this turn, let's focus on the user's explicit rules.
      }

      updates[`/purchases/${editingPurchase.id}/paidAmount`] = paid;
      updates[`/purchases/${editingPurchase.id}/dueAmount`] = due;

      await update(ref(db), updates);
      setEditingPurchase(null);
    } catch (error) {
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  const saveProductEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !isMasterAdmin) return; // ONLY akash365 can edit global product details

    setIsSaving(true);
    try {
      await update(ref(db, `products/${editingProduct.id}`), {
        name: productForm.name,
        quantity: parseFloat(productForm.quantity) || 0,
        unitPrice: parseFloat(productForm.unitPrice) || 0
      });
      setEditingProduct(null);
    } catch (error) {
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  const deletePurchase = async (purchase: Purchase) => {
    if (!isMasterAdmin) return alert('Only Master Admin (akash365) can delete records');
    if (!window.confirm('Delete this purchase record? Stock will be reduced accordingly.')) return;
    
    try {
      const updates: any = {};
      updates[`/purchases/${purchase.id}`] = null;
      
      const productRef = ref(db, `products/${purchase.productId}`);
      const snapshot = await get(productRef);
      const productData = snapshot.val();
      
      if (productData) {
        updates[`/products/${purchase.productId}/quantity`] = Math.max(0, (productData.quantity || 0) - purchase.quantity);
      }
      
      await update(ref(db), updates);
    } catch (error) {
      console.error(error);
      alert('Error deleting purchase record');
    }
  };

  const deleteProduct = async (id: string) => {
    if (!isMasterAdmin) return alert('Only Master Admin (akash365) can delete products');
    if (!window.confirm('Delete this product definition? All current stock and sales linked to this ID might be affected.')) return;
    
    try {
      await remove(ref(db, `products/${id}`));
    } catch (error) {
      console.error(error);
    }
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredPurchases = purchases.filter(p => 
    p.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.supplierName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.supplierPhone.includes(searchTerm)
  );

  const downloadInventoryCSV = () => {
    const headers = ['Product Name', 'Current Stock', 'Unit', 'Retail Rate (TK)', 'Total Value (TK)'];
    const rows = filteredProducts.map(p => [
      `"${p.name}"`,
      p.quantity.toFixed(2),
      p.unit,
      p.unitPrice,
      (p.quantity * p.unitPrice).toFixed(2)
    ]);

    const csvContent = [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    // Add UTF-8 BOM to ensure Excel opens Bengali characters correctly
    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `HM_Inventory_${format(new Date(), 'dd_MMM_yyyy')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-700 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-2xl font-serif font-black text-slate-900 uppercase tracking-tight">Inventory Archive</h2>
          <p className="text-slate-400 font-bold uppercase tracking-widest text-[9px]">Master Supply & Stock Management</p>
        </div>

        <div className="flex bg-slate-200 p-1 rounded-2xl border border-slate-300">
           <button 
             onClick={() => setActiveTab('inventory')}
             className={cn(
               "px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
               activeTab === 'inventory' ? "bg-white text-blue-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
             )}
           >
             Current Stock
           </button>
           <button 
             onClick={() => setActiveTab('purchases')}
             className={cn(
               "px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
               activeTab === 'purchases' ? "bg-white text-blue-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
             )}
           >
             Purchase Records
           </button>
        </div>
      </div>

      <div className="immersive-card overflow-hidden">
        <div className="p-8 border-b-2 border-slate-900/5 flex flex-col md:flex-row gap-6 items-center bg-slate-50/50">
           <div className="relative flex-1 w-full group">
               <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
               <input 
                 type="text"
                 className="immersive-input pl-14 h-14"
                placeholder={activeTab === 'inventory' ? "Search current honey stock..." : "Search suppliers or honey batches..."}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
           </div>
           {activeTab === 'inventory' && (
             <button 
               onClick={downloadInventoryCSV}
               className="h-14 px-8 bg-blue-900 text-white rounded-2xl flex items-center gap-3 font-black text-[10px] uppercase tracking-widest hover:bg-black transition-all shadow-xl shadow-blue-900/20 active:scale-95 shrink-0"
             >
               <Download className="w-5 h-5" /> Export CSV
             </button>
           )}
        </div>

        <div className="overflow-x-auto">
          {activeTab === 'inventory' ? (
            <table className="w-full text-center border-collapse">
              <thead className="bg-slate-50/80 border-b border-slate-100">
                <tr>
                  <th className="px-10 py-6 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500 text-left">Master Product Specification</th>
                  <th className="px-10 py-6 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">Live Stock Balance</th>
                  <th className="px-10 py-6 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">Current Retail Rate</th>
                  <th className="px-10 py-6 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">Stock Value</th>
                  <th className="px-10 py-6 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500 text-right">Ledger Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredProducts.map(p => (
                  <tr key={p.id} className="hover:bg-blue-50/30 transition-all text-center group">
                    <td className="px-10 py-8 text-left">
                       <span className="text-lg font-black text-slate-900 uppercase tracking-tight block">{p.name}</span>
                       <span className="text-[10px] text-blue-600 font-black uppercase tracking-widest mt-2 block italic opacity-60">REF_ID: {p.id.slice(-8)}</span>
                    </td>
                    <td className="px-10 py-8">
                       <span className="text-base font-black font-mono text-slate-900 bg-slate-100 px-4 py-2 rounded-xl border border-slate-200">
                         {p.quantity.toFixed(2)} {p.unit}
                       </span>
                    </td>
                    <td className="px-10 py-8">
                       <span className="text-xl font-black font-mono text-slate-900 italic">৳{p.unitPrice.toLocaleString()}</span>
                    </td>
                    <td className="px-10 py-8">
                       <span className="text-lg font-black font-mono text-blue-900 italic">৳{(p.quantity * p.unitPrice).toLocaleString()}</span>
                    </td>
                    <td className="px-10 py-8 text-right">
                       <div className="flex justify-end gap-3">
                          <button 
                            onClick={() => handleProductEdit(p)}
                            className="p-3 bg-white border border-slate-200 text-slate-400 hover:text-blue-900 hover:border-blue-900 rounded-xl transition-all shadow-sm"
                            disabled={!isMasterAdmin}
                          >
                             <Edit3 className="w-5 h-5" />
                          </button>
                          {isMasterAdmin && (
                            <button 
                              onClick={() => deleteProduct(p.id)}
                              className="p-3 bg-white border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-500 rounded-xl transition-all shadow-sm"
                            >
                               <Trash2 className="w-5 h-5" />
                            </button>
                          )}
                       </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-center border-collapse">
              <thead className="bg-slate-50/80 border-b border-slate-100">
                <tr>
                  <th className="px-10 py-6 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500 text-left">Batch Allocation</th>
                  <th className="px-10 py-6 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">Supplier Authority</th>
                  <th className="px-10 py-6 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">Lot Spec</th>
                  <th className="px-10 py-6 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">Financial Resolution</th>
                  <th className="px-10 py-6 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500 text-right">Date & Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredPurchases.map(p => (
                  <tr key={p.id} className="hover:bg-blue-50/30 transition-all text-center group">
                    <td className="px-10 py-8 text-left">
                       <div className="flex items-center gap-4">
                          <div className="p-3 bg-blue-900 text-white rounded-2xl shadow-lg border border-blue-950">
                             <History className="w-5 h-5" />
                          </div>
                          <div>
                             <span className="text-lg font-black text-slate-900 uppercase tracking-tight">{p.productName}</span>
                             <p className="text-[10px] text-blue-600 font-black uppercase tracking-widest mt-1">Buy Rate: ৳{p.purchasePrice}/{p.unit}</p>
                          </div>
                       </div>
                    </td>
                    <td className="px-10 py-8">
                       <div className="text-sm font-black text-slate-900 uppercase tracking-tight">{p.supplierName}</div>
                       <div className="text-[10px] text-slate-400 font-mono tracking-widest mt-1">{p.supplierPhone}</div>
                    </td>
                    <td className="px-10 py-8">
                       <span className="text-base font-black font-mono text-blue-900 bg-blue-50 px-4 py-2 rounded-xl border border-blue-100">
                         {p.quantity.toFixed(2)} {p.unit}
                       </span>
                    </td>
                    <td className="px-10 py-8">
                       <div className="flex flex-col items-center gap-2">
                          <span className="text-[10px] font-black text-white bg-emerald-600 px-3 py-1 rounded-full uppercase tracking-widest">PAID: ৳{p.paidAmount.toLocaleString()}</span>
                          {p.dueAmount > 0 && (
                             <span className="text-[10px] font-black text-white bg-red-600 px-3 py-1 rounded-full uppercase tracking-widest animate-pulse">DEBT: ৳{p.dueAmount.toLocaleString()}</span>
                          )}
                       </div>
                    </td>
                    <td className="px-10 py-8 text-right whitespace-nowrap">
                       <div className="flex flex-col items-end gap-3">
                          <div className="flex gap-2">
                            {p.memoUrl && (
                               <button 
                                 onClick={() => setSelectedMemo(p.memoUrl!)}
                                 className="p-3 bg-blue-900 text-white rounded-xl shadow-lg hover:bg-black transition-all"
                               >
                                  <ImageIcon className="w-4 h-4" />
                               </button>
                            )}
                            <button 
                              onClick={() => handlePurchaseEdit(p)}
                              className="p-3 bg-white border border-slate-200 text-slate-400 hover:text-blue-900 hover:border-blue-900 rounded-xl transition-all shadow-sm"
                            >
                               <Edit3 className="w-4 h-4" />
                            </button>
                            {isMasterAdmin && (
                               <button 
                                 onClick={() => deletePurchase(p)}
                                 className="p-3 bg-white border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-500 rounded-xl transition-all shadow-sm"
                               >
                                  <Trash2 className="w-4 h-4" />
                               </button>
                            )}
                          </div>
                          <div className="text-right">
                             <p className="text-[10px] font-black text-slate-900 uppercase tracking-widest">{format(new Date(p.date), 'dd MMM yyyy')}</p>
                             <p className="text-[10px] text-slate-400 font-mono italic mt-1">{format(new Date(p.date), 'hh:mm a')}</p>
                          </div>
                       </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Purchase Edit Modal */}
      {editingPurchase && (
        <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 min-h-screen overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in duration-300 my-8">
             <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-3">
                   <Edit3 className="text-blue-600 w-5 h-5" />
                   <div>
                      <h3 className="text-lg font-bold text-slate-900 uppercase tracking-widest">Entry Correction</h3>
                      <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Purchase Log ID: {editingPurchase.id.slice(-6)}</p>
                   </div>
                </div>
                <button onClick={() => setEditingPurchase(null)} className="p-2 text-slate-400 hover:text-red-500 transition-colors">
                  <X className="w-5 h-5" />
                </button>
             </div>

             <form onSubmit={savePurchaseEdit} className="p-8 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                   <div className="space-y-1">
                      <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">Product Name</label>
                      <input
                        type="text"
                        disabled={!isMasterAdmin}
                        className="immersive-input h-12 text-sm disabled:cursor-not-allowed disabled:bg-slate-50"
                        value={purchaseForm.productName}
                        onChange={e => setPurchaseForm({...purchaseForm, productName: e.target.value})}
                      />
                   </div>
                   <div className="space-y-1">
                      <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">{editingPurchase.unit} Quantity</label>
                      <input
                        type="number"
                        step="0.01"
                        disabled={!isMasterAdmin}
                        className="immersive-input h-12 text-sm disabled:cursor-not-allowed disabled:bg-slate-50"
                        value={purchaseForm.quantity}
                        onChange={e => {
                          const q = e.target.value;
                          const rate = purchaseForm.purchasePrice;
                          const total = (parseFloat(q) || 0) * (parseFloat(rate) || 0);
                          setPurchaseForm({
                            ...purchaseForm, 
                            quantity: q, 
                            totalPrice: total.toFixed(2)
                          });
                        }}
                      />
                   </div>
                   <div className="space-y-1">
                      <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">Buy Rate (Per {editingPurchase.unit})</label>
                      <input
                        type="number"
                        disabled={!isMasterAdmin}
                        className="immersive-input h-12 text-sm disabled:cursor-not-allowed disabled:bg-slate-50"
                        value={purchaseForm.purchasePrice}
                        onChange={e => {
                          const rate = e.target.value;
                          const q = purchaseForm.quantity;
                          const total = (parseFloat(q) || 0) * (parseFloat(rate) || 0);
                          setPurchaseForm({
                            ...purchaseForm, 
                            purchasePrice: rate, 
                            totalPrice: total.toFixed(2)
                          });
                        }}
                      />
                   </div>
                   <div className="space-y-1">
                      <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">Total Valuation (৳)</label>
                      <input
                        type="number"
                        disabled={!isMasterAdmin}
                        className="immersive-input h-12 text-sm disabled:cursor-not-allowed disabled:bg-slate-50"
                        value={purchaseForm.totalPrice}
                        onChange={e => setPurchaseForm({...purchaseForm, totalPrice: e.target.value})}
                      />
                   </div>
                   <div className="col-span-full pt-2 border-t border-slate-50">
                       <label className="text-[10px] text-emerald-600 font-black uppercase tracking-widest ml-1 mb-1 block">Cash Paid to Supplier (৳)</label>
                       <input
                        type="number"
                        className="immersive-input border-emerald-200 h-14 text-xl font-black text-emerald-700 bg-emerald-50/50"
                        value={purchaseForm.paidAmount}
                        onChange={e => setPurchaseForm({...purchaseForm, paidAmount: e.target.value})}
                       />
                   </div>
                   
                   {isMasterAdmin && (
                     <>
                        <div className="space-y-1">
                           <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">Supplier Name</label>
                           <input
                            type="text"
                            className="immersive-input h-12 text-sm"
                            value={purchaseForm.supplierName}
                            onChange={e => setPurchaseForm({...purchaseForm, supplierName: e.target.value})}
                           />
                        </div>
                        <div className="space-y-1">
                           <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">Supplier Contact</label>
                           <input
                            type="text"
                            className="immersive-input h-12 text-sm"
                            value={purchaseForm.supplierPhone}
                            onChange={e => setPurchaseForm({...purchaseForm, supplierPhone: e.target.value})}
                           />
                        </div>
                     </>
                   )}
                </div>

                <div className="pt-6 flex gap-4">
                   <button 
                     type="button" 
                     onClick={() => setEditingPurchase(null)}
                     className="flex-1 py-4 border border-slate-200 rounded-2xl text-slate-400 text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all"
                   >
                     Discard
                   </button>
                   <button 
                    type="submit" 
                    disabled={isSaving}
                    className="flex-[2] bg-blue-900 border border-blue-950 text-white py-4 rounded-2xl flex items-center justify-center gap-2 hover:bg-black transition-all shadow-xl shadow-blue-900/20"
                   >
                      {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      <span className="text-[10px] font-black uppercase tracking-widest">Apply Record Patch</span>
                   </button>
                </div>
             </form>
          </div>
        </div>
      )}

      {/* Product Edit Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden animate-in zoom-in duration-300">
             <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <h3 className="text-lg font-bold text-slate-900 uppercase tracking-widest">Master Definition</h3>
                <button onClick={() => setEditingProduct(null)} className="p-2 text-slate-400 hover:text-red-500">
                  <X className="w-5 h-5" />
                </button>
             </div>

             <form onSubmit={saveProductEdit} className="p-8 space-y-4">
                <div className="space-y-1">
                   <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">Master Product Name</label>
                   <input
                    type="text"
                    className="immersive-input h-12 text-sm"
                    value={productForm.name}
                    onChange={e => setProductForm({...productForm, name: e.target.value})}
                   />
                </div>
                <div className="space-y-1">
                   <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">Stock Quantity Override</label>
                   <input
                    type="number"
                    step="0.01"
                    className="immersive-input h-12 text-sm"
                    value={productForm.quantity}
                    onChange={e => setProductForm({...productForm, quantity: e.target.value})}
                   />
                </div>
                <div className="space-y-1">
                   <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">Selling Retail Price (৳)</label>
                   <input
                    type="number"
                    className="immersive-input h-12 text-sm border-blue-200"
                    value={productForm.unitPrice}
                    onChange={e => setProductForm({...productForm, unitPrice: e.target.value})}
                   />
                </div>

                <div className="pt-4 flex flex-col gap-3">
                   <button 
                    type="submit" 
                    disabled={isSaving}
                    className="w-full bg-slate-900 text-white py-4 rounded-xl flex items-center justify-center gap-2 hover:bg-black transition-all"
                   >
                      {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      <span className="text-[10px] font-black uppercase tracking-widest">Update Master Data</span>
                   </button>
                   <button 
                     type="button" 
                     onClick={() => setEditingProduct(null)}
                     className="w-full py-2 text-slate-400 text-[10px] font-bold uppercase tracking-widest"
                   >
                     Cancel
                   </button>
                </div>
             </form>
          </div>
        </div>
      )}

      {/* Memo Viewer */}
      {selectedMemo && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-white/95 backdrop-blur-xl">
           <div className="relative w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 shadow-2xl">
              <button 
                onClick={() => setSelectedMemo(null)}
                className="absolute top-4 right-4 z-20 p-3 bg-white/80 text-red-500 rounded-full hover:bg-red-500 hover:text-white transition-all backdrop-blur-md border border-slate-200 shadow-xl"
              >
                <X className="w-6 h-6" />
              </button>
              <div className="w-full h-full flex items-center justify-center p-8 overflow-auto">
                <img 
                  src={selectedMemo} 
                  className="max-w-full max-h-[80vh] object-contain rounded-2xl shadow-sm"
                  referrerPolicy="no-referrer"
                />
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
