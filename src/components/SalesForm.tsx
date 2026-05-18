import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { ref, push, update, onValue, get, serverTimestamp } from 'firebase/database';
import { Product, Sale, SaleItem } from '../types';
import { ShoppingCart, Plus, Trash2, Search, MapPin, Phone, User, Package, FileText, X, AlertCircle, TrendingDown, Truck, Tag, StickyNote, CheckCircle2, Loader2 } from 'lucide-react';
import { cn, formatCurrency } from '../lib/utils';
import CashMemo from './CashMemo';

interface SalesFormProps {
  isAdmin: boolean;
  isMasterAdmin?: boolean;
  currentAdmin: string;
  editingSale?: Sale | null;
  onCancelEdit?: () => void;
  onSuccess?: () => void;
}

export default function SalesForm({ isAdmin, isMasterAdmin, currentAdmin, editingSale, onCancelEdit, onSuccess }: SalesFormProps) {
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [showMemo, setShowMemo] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [nextOrderId, setNextOrderId] = useState('HM99991');
  
  const [formData, setFormData] = useState({
    customerName: '',
    customerPhone: '',
    customerLocation: '',
    totalPaidAmount: 0,
    deliveryCharge: 0,
    deliveryType: 'point' as 'home' | 'point',
    discount: 0,
    vatPercentage: 0,
    extraCostAmount: 0,
    extraCostDescription: '',
    saleType: 'retail' as 'retail' | 'wholesale',
    courierName: '',
    isCondition: false,
    isCharge: false,
    notes: '',
    invoiceUrl: ''
  });

  const [activeItem, setActiveItem] = useState({
    productId: '',
    quantity: '',
    unit: 'KG',
    salePrice: '',
    variation: ''
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [showProductDropdown, setShowProductDropdown] = useState(false);

  useEffect(() => {
    if (editingSale) {
      setFormData({
        customerName: editingSale.customerName || '',
        customerPhone: editingSale.customerPhone || '',
        customerLocation: editingSale.customerLocation || '',
        totalPaidAmount: editingSale.totalPaidAmount || 0,
        deliveryCharge: editingSale.deliveryCharge || 0,
        deliveryType: editingSale.deliveryType || 'point',
        discount: editingSale.discount || 0,
        vatPercentage: editingSale.vatPercentage || 0,
        extraCostAmount: editingSale.extraCostAmount || 0,
        extraCostDescription: editingSale.extraCostDescription || '',
        saleType: (editingSale.saleType as any) || 'retail',
        courierName: editingSale.courierName || '',
        isCondition: editingSale.isCondition || false,
        isCharge: editingSale.isCharge || false,
        notes: editingSale.notes || '',
        invoiceUrl: editingSale.invoiceUrl || ''
      });
      setCart(editingSale.items || []);
    } else {
      setFormData({
        customerName: '',
        customerPhone: '',
        customerLocation: '',
        totalPaidAmount: 0,
        deliveryCharge: 0,
        deliveryType: 'point',
        discount: 0,
        vatPercentage: 0,
        extraCostAmount: 0,
        extraCostDescription: '',
        saleType: 'retail',
        courierName: '',
        isCondition: false,
        isCharge: false,
        notes: '',
        invoiceUrl: ''
      });
      setCart([]);
    }
  }, [editingSale]);

  useEffect(() => {
    const productsRef = ref(db, 'products');
    const unsubProds = onValue(productsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const productList = Object.entries(data).map(([id, val]: [string, any]) => ({
          ...val,
          id
        }));
        setProducts(productList.filter(p => (p.quantity || 0) > 0));
      }
    });

    const salesRef = ref(db, 'sales');
    const unsubSales = onValue(salesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const count = Object.keys(data).length;
        setNextOrderId(`HM${(99991 + count).toString()}`);
      } else {
        setNextOrderId('HM99991');
      }
    });

    return () => {
      unsubProds();
      unsubSales();
    };
  }, []);

  const addToCart = () => {
    if (!activeItem.productId || !activeItem.quantity || !activeItem.salePrice) return;

    const selectedProduct = products.find(p => p.id === activeItem.productId);
    if (!selectedProduct) return;

    const quantity = parseFloat(activeItem.quantity);
    const saleQuantityInKg = activeItem.unit === 'GM' ? quantity / 1000 : quantity;

    if (saleQuantityInKg > selectedProduct.quantity) {
      alert(`Insufficient stock. Available: ${selectedProduct.quantity}${selectedProduct.unit}`);
      return;
    }

    const salePrice = parseFloat(activeItem.salePrice);
    
    // Profit calculation using unitPrice (purchase price per unit)
    const costPerUnit = selectedProduct.unitPrice || (selectedProduct.purchasePrice / (selectedProduct.quantity || 1)); 
    const profit = Math.round((salePrice - costPerUnit) * saleQuantityInKg * 100) / 100;

    const newItem: SaleItem = {
      productId: activeItem.productId,
      productName: selectedProduct.name,
      quantity: quantity,
      unit: activeItem.unit as 'KG' | 'GM' | 'Liter',
      salePrice: salePrice,
      profit: profit,
      variation: activeItem.variation
    };

    setCart([...cart, newItem]);
    setActiveItem({
      productId: '',
      quantity: '',
      unit: 'KG',
      salePrice: '',
      variation: ''
    });
    setSearchTerm('');
  };

  const removeFromCart = (index: number) => {
    setCart(cart.filter((_, i) => i !== index));
  };

  const calculateTotals = () => {
    const itemsTotal = Math.round(cart.reduce((sum, item) => {
      const q = item.unit === 'GM' ? item.quantity / 1000 : item.quantity;
      return sum + (item.salePrice * q);
    }, 0) * 100) / 100; 
    const subtotal = Math.round((itemsTotal - (formData.discount || 0)) * 100) / 100;
    const vatAmount = Math.round((subtotal * (formData.vatPercentage || 0) / 100) * 100) / 100;
    const total = Math.round((subtotal + vatAmount + (formData.deliveryCharge || 0) + (formData.extraCostAmount || 0)) * 100) / 100;
    const totalProfit = Math.round((cart.reduce((sum, item) => sum + item.profit, 0) + (formData.extraCostAmount || 0) - (formData.discount || 0)) * 100) / 100;
    
    return { 
      itemsTotal,
      subtotal,
      vatAmount,
      total, 
      totalProfit,
      due: Math.max(0, Math.round((total - formData.totalPaidAmount) * 100) / 100) 
    };
  };

  const totals = calculateTotals();

  const handleSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if (!formData.customerName || !formData.customerPhone) {
      alert("Customer details required");
      return;
    }

    setLoading(true);
    try {
      const updates: any = {};
      const saleKey = editingSale ? editingSale.id : push(ref(db, 'sales')).key;
      
      // Stock Adjustment for Edit Mode
      if (editingSale && editingSale.items) {
        // Return existing items back to stock first
        for (const oldItem of editingSale.items) {
          const productRef = ref(db, `products/${oldItem.productId}`);
          const snapshot = await get(productRef);
          const productData = snapshot.val();
          if (productData) {
            const oldQInKg = oldItem.unit === 'GM' ? oldItem.quantity / 1000 : oldItem.quantity;
            const currentStockInUpdates = updates[`/products/${oldItem.productId}/quantity`];
            const baseQuantity = currentStockInUpdates !== undefined ? currentStockInUpdates : (productData.quantity || 0);
            updates[`/products/${oldItem.productId}/quantity`] = baseQuantity + oldQInKg;
          }
        }
      }

      const saleData: any = {
        items: cart,
        totalSalePrice: totals.total,
        totalProfit: totals.totalProfit,
        totalPaidAmount: formData.totalPaidAmount,
        totalDueAmount: totals.due,
        customerName: formData.customerName,
        customerPhone: formData.customerPhone,
        customerLocation: formData.customerLocation,
        deliveryCharge: formData.deliveryCharge,
        deliveryType: formData.deliveryType,
        discount: formData.discount,
        vatPercentage: formData.vatPercentage,
        vatAmount: totals.vatAmount,
        extraCostAmount: formData.extraCostAmount,
        extraCostDescription: formData.extraCostDescription,
        saleType: formData.saleType,
        courierName: formData.courierName,
        isCondition: formData.isCondition,
        isCharge: formData.isCharge,
        notes: formData.notes,
        invoiceUrl: formData.invoiceUrl,
        date: editingSale ? editingSale.date : serverTimestamp(), 
        addedBy: editingSale ? (editingSale.addedBy || currentAdmin) : currentAdmin,
        orderId: editingSale ? (editingSale.orderId || nextOrderId) : nextOrderId,
        lastEditedBy: editingSale ? currentAdmin : null,
        lastEditedAt: editingSale ? serverTimestamp() : null
      };

      updates[`/sales/${saleKey}`] = saleData;

      // Update customer profile
      const customerKey = formData.customerPhone.replace(/\s+/g, '');
      updates[`/customers/${customerKey}`] = {
        name: formData.customerName,
        phone: formData.customerPhone,
        location: formData.customerLocation,
        lastPurchaseDate: new Date().toISOString()
      };

      // Subtract new items from stock (including those returned above in updates object)
      for (const item of cart) {
        const productRef = ref(db, `products/${item.productId}`);
        const snapshot = await get(productRef);
        const productData = snapshot.val();
        
        if (productData) {
          const qInKg = item.unit === 'GM' ? item.quantity / 1000 : item.quantity;
          const currentInUpdates = updates[`/products/${item.productId}/quantity`];
          const baseQuantity = currentInUpdates !== undefined ? currentInUpdates : (productData.quantity || 0);
          updates[`/products/${item.productId}/quantity`] = baseQuantity - qInKg;
        }
      }

      await update(ref(db), updates);
      
      if (!editingSale) {
        // Update local state for memo viewing (only for new sales)
        const saleForMemo = { ...saleData, id: saleKey!, date: new Date().toISOString() };
        setLastSale(saleForMemo as Sale);
        setShowMemo(true);
      } else if (onSuccess) {
        onSuccess();
      }
      
      // Reset form if not editing (if editing, onSuccess will handle it)
      if (!editingSale) {
        setCart([]);
        setFormData({
          customerName: '',
          customerPhone: '',
          customerLocation: '',
          totalPaidAmount: 0,
          saleType: 'retail',
          deliveryCharge: 0,
          deliveryType: 'point',
          discount: 0,
          vatPercentage: 0,
          extraCostAmount: 0,
          extraCostDescription: '',
          courierName: '',
          isCondition: false,
          isCharge: false,
          notes: '',
          invoiceUrl: ''
        });
      }
    } catch (error) {
      console.error(error);
      alert('Error recording sale');
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = searchTerm 
    ? products.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()))
    : products;

  const selectedProduct = products.find(p => p.id === activeItem.productId);

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-4xl font-serif font-bold text-slate-900 tracking-tight uppercase">
            {editingSale ? 'Edit Sale' : 'Cash Sell'}
          </h2>
          <p className="text-blue-900 font-bold uppercase tracking-[0.3em] text-[10px] mt-1 italic">
            {editingSale ? `Correction Mode: ${editingSale.orderId}` : 'Archive Transaction & Product Clearance'}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {editingSale && (
            <button 
              onClick={onCancelEdit}
              className="px-6 py-3 bg-red-50 text-red-600 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-red-600 hover:text-white transition-all flex items-center gap-2 border border-red-100"
            >
              <X className="w-4 h-4" /> Cancel Edit
            </button>
          )}
          <div className="flex items-center gap-3 px-6 py-3 bg-white border-2 border-slate-900 rounded-2xl shadow-[8px_8px_0px_0px_rgba(15,23,42,1)]">
             <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">BATCH_REF:</span>
             <span className="text-lg font-black text-slate-900 font-mono tracking-tighter">
               {editingSale ? editingSale.orderId : nextOrderId}
             </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Product Selection & Cart */}
        <div className="lg:col-span-2 space-y-8">
           <div className="immersive-card bg-white p-8">
              <div className="flex items-center gap-4 mb-8">
                <div className="p-4 bg-blue-900/5 text-blue-900 rounded-2xl shadow-inner border border-blue-900/10">
                  <Package className="w-6 h-6" />
                </div>
                <div>
                   <h3 className="text-[12px] font-black uppercase tracking-[0.3em] text-slate-900">Inventory Clearance</h3>
                   <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest mt-1">Add items to the current transaction</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div className="relative group">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">System Search</label>
                    <div className="relative">
                        <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
                        <input 
                          type="text"
                          className="immersive-input pl-14"
                          placeholder="Search Product..."
                         value={searchTerm}
                         onChange={(e) => {
                           setSearchTerm(e.target.value);
                           setShowProductDropdown(true);
                         }}
                         onFocus={() => setShowProductDropdown(true)}
                       />
                       {showProductDropdown && (
                          <div className="absolute z-50 top-full left-0 right-0 mt-3 bg-white border-2 border-slate-900 rounded-3xl shadow-2xl max-h-80 overflow-y-auto p-2">
                             {filteredProducts.length === 0 ? (
                                <div className="p-8 text-center text-slate-400 text-[10px] font-black uppercase tracking-widest italic">Database mismatch - No product ID found</div>
                             ) : (
                                filteredProducts.map(p => (
                                   <button
                                     key={p.id}
                                     type="button"
                                     onClick={() => {
                                       setActiveItem({
                                         ...activeItem, 
                                         productId: p.id,
                                         salePrice: p.unitPrice.toString()
                                       });
                                       setSearchTerm(p.name);
                                       setShowProductDropdown(false);
                                     }}
                                     className="w-full p-4 flex items-center justify-between hover:bg-blue-50 rounded-2xl transition-all border-b border-slate-50 last:border-0 group"
                                   >
                                      <div className="text-left">
                                         <p className="text-lg font-black text-slate-900 uppercase tracking-tight group-hover:text-blue-900">{p.name}</p>
                                         <p className="text-[12px] text-slate-400 font-mono mt-1 font-black uppercase tracking-wider">BALANCE: <span className="text-slate-900">{p.quantity} {p.unit}</span> | MSRP: <span className="text-blue-900">৳{p.unitPrice}</span></p>
                                      </div>
                                      <Plus className="w-5 h-5 text-slate-200 group-hover:text-blue-900 group-hover:translate-x-1 transition-all" />
                                   </button>
                                ))
                             )}
                          </div>
                       )}
                    </div>
                 </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                     <div className="md:col-span-2 space-y-4">
                        <div className="space-y-2">
                           <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Allocation Quantity</label>
                           <input 
                             type="number"
                             className="w-[100px] h-[40px] bg-white rounded-lg border-2 border-slate-200 text-sm font-black px-2 outline-none text-slate-900 placeholder:text-slate-200 focus:border-blue-600 transition-all shadow-sm"
                             placeholder="0.0"
                             value={activeItem.quantity}
                             onChange={(e) => setActiveItem({...activeItem, quantity: e.target.value})}
                           />
                        </div>
                        <div className="flex items-center gap-2">
                           {['KG', 'GM', 'Liter'].map((u) => (
                              <button
                                key={u}
                                type="button"
                                onClick={() => setActiveItem({...activeItem, unit: u as any})}
                                className={cn(
                                   "h-9 px-3 rounded-lg text-[10px] font-black uppercase transition-all duration-300 border-2 flex items-center justify-center gap-1.5",
                                   activeItem.unit === u 
                                     ? "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/20" 
                                     : "bg-white border-slate-100 text-slate-400 hover:border-blue-900/10 hover:bg-slate-50"
                                )}
                              >
                                 <CheckCircle2 className={cn("w-3 h-3 transition-all", activeItem.unit === u ? "opacity-100 scale-100" : "opacity-0 scale-50")} />
                                 {u === 'Liter' ? 'LTR' : u}
                              </button>
                           ))}
                        </div>
                     </div>
                     <div className="space-y-2 flex flex-col">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block underline underline-offset-4 decoration-blue-900/10 mb-1">Sell Rate (৳)</label>
                        <div className="relative">
                           <span className="absolute left-2 top-1/2 -translate-y-1/2 text-blue-900 font-black text-xs">৳</span>
                           <input 
                             type="number"
                             className="w-[100px] h-[40px] pl-5 bg-white border-2 border-slate-200 rounded-lg text-blue-900 text-sm font-black focus:border-blue-600 outline-none transition-all"
                             placeholder="0"
                             value={activeItem.salePrice}
                             onChange={(e) => setActiveItem({...activeItem, salePrice: e.target.value})}
                           />
                        </div>
                     </div>
                  </div>

                 <div className="md:col-span-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">Item Variations / Specifics</label>
                    <div className="flex gap-4">
                       <input 
                         type="text"
                         className="immersive-input h-14"
                         placeholder="e.g. Premium Glass, Type-A, 500gm Pack, etc..."
                         value={activeItem.variation}
                         onChange={(e) => setActiveItem({...activeItem, variation: e.target.value})}
                       />
                       <button 
                         onClick={addToCart}
                         disabled={!activeItem.productId || !activeItem.quantity}
                         className="px-10 h-14 bg-blue-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-blue-700 transition-all disabled:opacity-30 flex items-center gap-3 whitespace-nowrap shadow-lg active:scale-95 shadow-blue-500/20"
                       >
                         <Plus className="w-5 h-5" /> Add to Cart
                       </button>
                    </div>
                 </div>
              </div>
           </div>

           <div className="immersive-card bg-white p-8">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="p-4 bg-slate-900 text-white rounded-2xl shadow-[4px_4px_0px_0px_rgba(30,58,138,0.3)]">
                    <ShoppingCart className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-[12px] font-black uppercase tracking-[0.3em] text-slate-900">Pending Goods ({cart.length})</h3>
                    <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest mt-1 italic">Authorized items for clearance</p>
                  </div>
                </div>
              </div>

              {cart.length === 0 ? (
                <div className="py-20 flex flex-col items-center justify-center border-4 border-dashed border-slate-50 rounded-[2.5rem]">
                   <Package className="w-16 h-16 text-slate-100 mb-4" />
                   <div className="text-center">
                      <p className="text-slate-400 font-black uppercase tracking-[0.2em] text-xs">Awaiting Inventory Input</p>
                      <p className="text-[10px] text-slate-300 uppercase mt-2 font-bold tracking-widest">Queue is currently empty</p>
                   </div>
                </div>
              ) : (
                <div className="space-y-4">
                   {cart.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between p-6 bg-slate-50/50 rounded-3xl border border-slate-100 hover:border-blue-900/20 transition-all group">
                         <div className="flex items-center gap-6">
                            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center font-black text-blue-900 border-2 border-slate-100 group-hover:border-blue-900/10 transition-all shadow-sm">
                               {idx + 1}
                            </div>
                            <div>
                               <h4 className="text-lg font-black text-slate-900 uppercase tracking-tight">{item.productName}</h4>
                               <div className="flex flex-wrap items-center gap-4 mt-1">
                                  <p className="text-[10px] font-black text-blue-900 bg-blue-50 px-3 py-1 rounded-full uppercase tracking-widest">{item.quantity} {item.unit} x ৳{item.salePrice}</p>
                                  <span className="text-[10px] font-black text-slate-900 uppercase tracking-widest">Total: ৳{item.unit === 'GM' ? (item.salePrice * item.quantity / 1000).toLocaleString() : (item.salePrice * item.quantity).toLocaleString()}</span>
                                  {item.variation && (
                                     <p className="text-[10px] font-black text-white bg-slate-900 px-3 py-1 rounded-full uppercase tracking-tighter opacity-80">REF: {item.variation}</p>
                                  )}
                               </div>
                            </div>
                         </div>
                         <button 
                           onClick={() => removeFromCart(idx)}
                           className="p-4 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all"
                         >
                            <Trash2 className="w-6 h-6" />
                         </button>
                      </div>
                   ))}
                </div>
              ) }
           </div>
        </div>

        {/* Right Column: Checkout Sidebar */}
        <div className="space-y-8">
           <form onSubmit={handleSale} className="immersive-card bg-white p-8 border-t-8 border-t-blue-900 flex flex-col gap-6 shadow-2xl">
              <div className="flex items-center gap-4 mb-2">
                <div className="p-4 bg-emerald-50 text-emerald-600 rounded-2xl">
                  <User className="w-6 h-6" />
                </div>
                <div>
                   <h3 className="text-[12px] font-black uppercase tracking-[0.2em] text-slate-900">Legal Recipient</h3>
                   <p className="text-[9px] text-emerald-600 font-black uppercase tracking-widest mt-1">Secure Identity Mapping</p>
                </div>
              </div>

              <div className="space-y-5">
                 <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block italic">Engagement Protocol</label>
                    <div className="grid grid-cols-2 gap-3">
                       <button 
                         type="button"
                         onClick={() => setFormData({...formData, saleType: 'retail'})}
                         className={cn(
                           "py-4 rounded-2xl text-[10px] font-black uppercase transition-all border-2",
                           formData.saleType === 'retail' 
                            ? "bg-blue-900 border-blue-900 text-white shadow-xl shadow-blue-900/20" 
                            : "bg-white border-slate-100 text-slate-400 hover:border-blue-900/10"
                         )}
                       >
                          RETAIL
                       </button>
                       <button 
                         type="button"
                         onClick={() => setFormData({...formData, saleType: 'wholesale'})}
                         className={cn(
                           "py-4 rounded-2xl text-[10px] font-black uppercase transition-all border-2",
                           formData.saleType === 'wholesale' 
                            ? "bg-slate-900 border-slate-900 text-white shadow-xl shadow-slate-900/20" 
                            : "bg-white border-slate-100 text-slate-400 hover:border-slate-900/10"
                         )}
                       >
                          WHOLESALE
                       </button>
                    </div>
                 </div>

                 <div className="space-y-4 pt-2">
                    <div className="space-y-2">
                       <label className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em] ml-1 block">Customer Name</label>
                       <input 
                         required
                         className="immersive-input h-14"
                         placeholder="Full name"
                         value={formData.customerName}
                         onChange={(e) => setFormData({...formData, customerName: e.target.value})}
                       />
                    </div>
                    <div className="space-y-2">
                       <label className="text-[11px] text-slate-400 font-black uppercase tracking-[0.3em] ml-1 block">SECURE_TEL</label>
                       <input 
                         required
                         className="immersive-input h-20 bg-white border-2 border-slate-100 text-slate-900 font-black tracking-[0.2em]"
                         placeholder="01XXXXXXXXX"
                         value={formData.customerPhone}
                         onChange={(e) => setFormData({...formData, customerPhone: e.target.value})}
                       />
                    </div>
                    <div className="space-y-2">
                       <label className="text-[11px] text-slate-400 font-black uppercase tracking-[0.3em] ml-1 block">CARGO_LOCATION</label>
                       <textarea 
                         rows={2}
                         className="immersive-input bg-white border-2 border-slate-100 p-6 text-base font-black min-h-[100px] placeholder:text-slate-200"
                         placeholder="LOGISTICS_TARGET_ADDRESS..."
                         value={formData.customerLocation}
                         onChange={(e) => setFormData({...formData, customerLocation: e.target.value})}
                       />
                    </div>
                    <div className="space-y-2">
                       <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1 block italic">ORDER_MEMO_NOTES</label>
                       <textarea 
                         rows={2}
                         className="immersive-input bg-slate-50 border-slate-100 p-4 text-sm font-medium min-h-[80px]"
                         placeholder="Any special instructions for this order..."
                         value={formData.notes}
                         onChange={(e) => setFormData({...formData, notes: e.target.value})}
                       />
                    </div>
                 </div>

                 <div className="pt-4 border-t border-slate-100">
                    <div className="mb-4">
                       <label className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em] ml-1 block">Courier Name</label>
                       <input 
                         className="immersive-input h-12 bg-slate-50 text-xs font-black"
                         placeholder="e.g. SA Paribahan"
                         value={formData.courierName}
                         onChange={(e) => setFormData({...formData, courierName: e.target.value})}
                       />
                    </div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-3 block">Cargo Protocol</label>
                    <div className="grid grid-cols-2 gap-3 mb-4">
                       <button 
                         type="button"
                         onClick={() => setFormData({...formData, deliveryType: 'point'})}
                         className={cn(
                           "py-4 rounded-2xl text-[10px] font-black uppercase transition-all flex items-center justify-center gap-2 border-2",
                           formData.deliveryType === 'point' ? "bg-blue-900 border-blue-900 text-white shadow-lg" : "bg-white border-slate-100 text-slate-400"
                         )}
                       >
                          Counter Pick
                       </button>
                       <button 
                         type="button"
                         onClick={() => setFormData({...formData, deliveryType: 'home'})}
                         className={cn(
                           "py-4 rounded-2xl text-[10px] font-black uppercase transition-all flex items-center justify-center gap-2 border-2",
                           formData.deliveryType === 'home' ? "bg-blue-900 border-blue-900 text-white shadow-lg" : "bg-white border-slate-100 text-slate-400"
                         )}
                       >
                          Courier Base
                       </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                       <div className="space-y-1">
                          <label className="text-[9px] text-slate-400 font-black uppercase ml-1">Freight (৳)</label>
                          <input 
                            type="number"
                            className="immersive-input bg-slate-50 h-14 text-sm font-black"
                            placeholder="Charge"
                            value={formData.deliveryCharge || ''}
                            onChange={(e) => setFormData({...formData, deliveryCharge: parseFloat(e.target.value) || 0})}
                          />
                       </div>
                       <div className="space-y-1">
                          <label className="text-[9px] text-red-600 font-black uppercase ml-1 underline decoration-red-200">Rebate (৳)</label>
                          <input 
                            type="number"
                            className="immersive-input bg-red-50/10 border-red-900/10 h-14 text-red-600 font-black"
                            placeholder="Disc."
                            value={formData.discount || ''}
                            onChange={(e) => setFormData({...formData, discount: parseFloat(e.target.value) || 0})}
                          />
                       </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-2">
                       <div className="space-y-1">
                          <label className="text-[9px] text-blue-600 font-black uppercase ml-1">VAT (%)</label>
                          <input 
                            type="number"
                            className="immersive-input bg-blue-50/10 border-blue-900/10 h-14 text-sm font-black"
                            placeholder="0"
                            value={formData.vatPercentage || ''}
                            onChange={(e) => setFormData({...formData, vatPercentage: parseFloat(e.target.value) || 0})}
                          />
                       </div>
                       <div className="space-y-1">
                          <label className="text-[9px] text-blue-600 font-black uppercase ml-1">Extra (৳)</label>
                          <input 
                            type="number"
                            className="immersive-input bg-blue-50/10 border-blue-900/10 h-14 text-sm font-black"
                            placeholder="0.00"
                            value={formData.extraCostAmount || ''}
                            onChange={(e) => setFormData({...formData, extraCostAmount: parseFloat(e.target.value) || 0})}
                          />
                       </div>
                       <div className="space-y-1">
                          <label className="text-[9px] text-slate-400 font-black uppercase ml-1">Reason</label>
                          <input 
                            type="text"
                            className="immersive-input bg-slate-50 h-14 text-[10px]"
                            placeholder="e.g. Packing..."
                            value={formData.extraCostDescription}
                            onChange={(e) => setFormData({...formData, extraCostDescription: e.target.value})}
                          />
                       </div>
                    </div>
                 </div>

                 <div className="pt-6 border-t-2 border-slate-900/5">
                    <div className="flex justify-between items-center text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">
                       <span>Clearance Total</span>
                       <span className="font-mono text-slate-900">৳{totals.itemsTotal.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center py-4 px-6 bg-slate-900 rounded-3xl shadow-2xl">
                       <span className="text-[11px] font-black text-blue-300 uppercase tracking-widest">NET PAYABLE</span>
                       <span className="text-2xl font-black text-white font-mono italic">
                          ৳{totals.total.toLocaleString()}
                       </span>
                    </div>
                    
                    <div className="mt-8">
                       <label className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em] ml-1 mb-2 block underline underline-offset-4 decoration-emerald-500/10">Received Amount (৳)</label>
                       <input 
                         type="number"
                         className="immersive-input h-16 text-2xl font-bold bg-emerald-50/10 border-emerald-500/10 text-emerald-700 text-center"
                         placeholder="0.00"
                         value={formData.totalPaidAmount || ''}
                         onChange={(e) => setFormData({...formData, totalPaidAmount: parseFloat(e.target.value) || 0})}
                       />
                       <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest text-center mt-3 animate-pulse italic">Verify input before execution</p>
                    </div>
                 </div>

                 <button 
                   type="submit"
                   disabled={loading || cart.length === 0}
                   className="w-full py-6 bg-blue-900 text-white rounded-[2rem] font-black uppercase tracking-[0.3em] shadow-2xl shadow-blue-900/30 hover:bg-black transition-all disabled:opacity-50 active:scale-95 text-lg"
                 >
                    {loading ? <Loader2 className="w-6 h-6 animate-spin mx-auto" /> : (editingSale ? "UPDATE ARCHIVE ENTRY" : "EXECUTE MEMO ARTIFACT")}
                 </button>
              </div>
           </form>
        </div>
      </div>

      {showMemo && lastSale && (
         <CashMemo 
           sale={lastSale}
           onClose={() => setShowMemo(false)}
         />
      )}
    </div>
  );
}
