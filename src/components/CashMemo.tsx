import React, { useRef, useEffect } from 'react';
import { format } from 'date-fns';
import { Sale } from '../types';
import { Printer, X, Download, Eye, Image as ImageIcon } from 'lucide-react';
import { toPng } from 'html-to-image';
import { cn } from '../lib/utils';

interface CashMemoProps {
  sale: Sale;
  onClose: () => void;
}

export default function CashMemo({ sale, onClose }: CashMemoProps) {
  const memoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'p') {
          e.preventDefault();
          handlePrint();
        }
        if (e.key === 's') {
          e.preventDefault();
          handleDownloadImage();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sale]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-BD', {
      style: 'currency',
      currency: 'BDT',
      minimumFractionDigits: 0
    }).format(amount).replace('BDT', '৳');
  };

  const calculateSubtotal = () => {
    return sale.items.reduce((sum, item) => {
      const q = item.unit === 'GM' ? item.quantity / 1000 : item.quantity;
      return sum + (item.salePrice * q);
    }, 0);
  };

  const getItemRowStyles = () => {
    const count = sale.items.length;
    if (count <= 3) return { py: 'py-6', text: 'text-[12px]', desc: 'text-[14px]', icon: 'w-6 h-6' };
    if (count <= 6) return { py: 'py-3', text: 'text-[10px]', desc: 'text-[12px]', icon: 'w-5 h-5' };
    return { py: 'py-1', text: 'text-[9px]', desc: 'text-[10px]', icon: 'w-4 h-4' };
  };

  const itemStyles = getItemRowStyles();

  const handlePrint = () => {
    if (!memoRef.current) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to print the memo');
      return;
    }

    const content = memoRef.current.innerHTML;
    const allStyles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map(style => style.outerHTML)
      .join('\n');

    printWindow.document.write(`
      <html>
        <head>
          <title>Inventory Demo Memo - ${sale.orderId || 'NEW'}</title>
          ${allStyles}
          <style>
            @media print {
              @page { size: A5 portrait; margin: 0.5in; }
              body { background: white !important; margin: 0 !important; padding: 0 !important; }
              .memo-container { 
                display: block !important;
                width: 100% !important;
              }
              .memo-unit {
                width: 100% !important;
                height: 184mm !important; /* A5 (210mm) - 1in (25.4mm) total margins */
                padding: 0 !important;
                border: none !important;
                box-sizing: border-box !important;
                page-break-after: always !important;
                display: flex !important;
                flex-direction: column !important;
              }
              .no-print { display: none !important; }
            }
            body { font-family: ui-sans-serif, system-ui, sans-serif; background: #f8fafc; margin: 0; padding: 20px; }
            .memo-container { display: flex; justify-content: center; }
            .memo-unit { background: white; width: 148.5mm; min-height: 210mm; padding: 12.7mm; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1); display: flex; flex-direction: column; }
          </style>
        </head>
        <body>
          <div class="memo-container">
            <div class="memo-unit">${content}</div>
          </div>
          <script>
            window.onload = () => {
              setTimeout(() => {
                window.print();
                window.close();
              }, 800);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleDownloadImage = async () => {
    if (memoRef.current === null) return;
    
    try {
      const dataUrl = await toPng(memoRef.current, { 
        cacheBust: true, 
        backgroundColor: '#ffffff',
        pixelRatio: 3, // Still HD but more compatible
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left',
        }
      });
      const link = document.createElement('a');
      link.download = `HM-${sale.customerName}-${format(new Date(), 'dd-MM')}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Save error:', err);
    }
  };

  const logoUrl = "https://i.ibb.co.com/ccQyJLwn/Whats-App-Image-2026-02-07-at-4-17-41-PM.jpg";  return (
    <div className="cash-memo-overlay fixed inset-0 z-[150] flex flex-col items-center justify-center bg-black/95 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full flex flex-col items-center gap-6">
        <div className="bg-[#f8fafc] p-6 rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 print:bg-white print:p-0 print:shadow-none">
          <div ref={memoRef} className="memo-container">
            <div className="memo-unit font-sans text-gray-900 bg-white flex flex-col relative w-[148.5mm] min-h-[210mm] p-[8mm]">
              <div className="absolute top-0 right-0 w-32 h-32 bg-gold-50/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 print:hidden" />
              
              <div className="flex justify-between items-start mb-3 relative z-10 shrink-0 border-b-2 border-gray-100 pb-2">
                 <div className="flex items-center gap-2">
                    <div className="w-10 h-10 bg-white border border-gold-500/20 rounded flex items-center justify-center overflow-hidden shadow-sm">
                        <img 
                          src={logoUrl} 
                          alt="Inventory Demo"
                          className="w-full h-full object-cover"
                          crossOrigin="anonymous"
                        />
                    </div>
                    <div>
                       <h1 className="text-lg font-black text-gray-900 tracking-tighter uppercase leading-none">Inventory Demo</h1>
                       <p className="text-[8px] font-bold text-gold-600 uppercase tracking-widest leading-none mt-1">আমতলা, কাটিয়া, সাতক্ষীরা</p>
                    </div>
                 </div>
                 <div className="text-right flex flex-col items-end gap-1">
                    <div className="flex items-center gap-1.5">
                       <span className="text-[7px] font-extrabold text-gray-400 bg-gray-50 px-1 py-0.5 rounded">01911-272277</span>
                       <span className="text-[7px] font-extrabold text-gray-400 bg-gray-50 px-1 py-0.5 rounded">01400-844407</span>
                    </div>
                    <div className="px-2 py-0.5 bg-gray-900 text-white rounded-full text-[5.5px] font-black uppercase tracking-widest leading-none">
                       Support 24/7
                    </div>
                 </div>
              </div>

              <div className="w-full text-center mb-1.5 shrink-0 flex items-center justify-center gap-4">
                 <div className="h-[1px] flex-grow bg-gray-200" />
                 <h2 className="px-6 py-0.5 bg-white border-2 border-gray-900 text-gray-900 font-black uppercase tracking-[0.3em] text-[10px] rounded-full">
                    Cash Memo
                 </h2>
                 <div className="h-[1px] flex-grow bg-gray-200" />
              </div>

              <div className="grid grid-cols-2 gap-4 mb-2 pb-1.5 shrink-0">
                 <div className="space-y-0.5 border-l-2 border-gold-500 pl-2">
                    <p className="text-[6px] font-black text-gray-400 uppercase leading-none">Customer</p>
                    <h3 className="text-[11px] font-bold text-gray-900 uppercase leading-tight">{sale.customerName}</h3>
                    <p className="font-mono text-[11px] text-gray-500 font-bold leading-tight">{sale.customerPhone}</p>
                    <p className="text-[11px] text-black leading-tight">{sale.customerLocation}</p>
                 </div>
                 <div className="text-right space-y-1">
                    <div className="flex justify-end gap-3 mb-0.5">
                       <div className="flex items-center gap-1.5">
                          <div className={cn("w-3.5 h-3.5 border-2 border-black flex items-center justify-center rounded-sm", sale.isCondition ? "bg-black" : "")}>
                             {sale.isCondition && <span className="text-white text-[8px] font-black">✓</span>}
                          </div>
                          <span className="text-[11px] font-black uppercase text-black">Condition</span>
                       </div>
                       <div className="flex items-center gap-1.5">
                          <div className={cn("w-3.5 h-3.5 border-2 border-black flex items-center justify-center rounded-sm", sale.isCharge ? "bg-black" : "")}>
                             {sale.isCharge && <span className="text-white text-[8px] font-black">✓</span>}
                          </div>
                          <span className="text-[11px] font-black uppercase text-black">Charge</span>
                       </div>
                    </div>
                    <p className="font-mono text-[10px] font-black text-gray-900 leading-none">ID: {sale.orderId || 'NEW'}</p>
                    <p className="text-[8px] font-black text-gray-500">{format(new Date(sale.date), 'dd MMM yyyy')}</p>
                    {sale.courierName && (
                       <p className="text-[7px] font-black text-blue-900 uppercase mt-0.5 leading-none">Courier: {sale.courierName}</p>
                    )}
                 </div>
              </div>

              <div className="flex-grow">
                 <table className="w-full">
                    <thead>
                       <tr className="border-b-2 border-gray-900">
                          <th className="text-left py-1.5 text-[7px] font-black uppercase text-gray-400">Sl.</th>
                          <th className="text-left py-1.5 text-[7px] font-black uppercase text-gray-400">Description</th>
                          <th className="text-center py-1.5 text-[7px] font-black uppercase text-gray-400">Qty</th>
                          <th className="text-right py-1.5 text-[7px] font-black uppercase text-gray-400">Rate</th>
                          <th className="text-right py-1.5 text-[7px] font-black uppercase text-gray-400">Amount</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                       {sale.items.map((item, idx) => (
                          <tr key={idx} className="border-b border-gray-50/50">
                             <td className={cn(itemStyles.py, "font-mono text-[8px] text-gray-400")}>{(idx + 1).toString().padStart(2, '0')}</td>
                             <td className={itemStyles.py}>
                                <p className={cn("font-black text-gray-900 uppercase tracking-tight", itemStyles.desc)}>{item.productName}</p>
                                {item.variation && <p className="text-[7.5px] text-gold-600 font-bold leading-none italic mt-0.5">{item.variation}</p>}
                             </td>
                             <td className={cn(itemStyles.py, "text-center")}>
                                <span className={cn("font-mono font-black text-gray-900", itemStyles.text)}>{item.quantity}</span>
                                <span className="text-[7px] font-black text-gray-400 uppercase ml-0.5">{item.unit}</span>
                             </td>
                             <td className={cn(itemStyles.py, "text-right font-mono text-gray-500", itemStyles.text)}>{(item.salePrice).toLocaleString()}</td>
                             <td className={cn(itemStyles.py, "text-right font-mono font-black text-gray-900", itemStyles.text)}>
                                {(item.unit === 'GM' ? (item.salePrice * item.quantity / 1000) : (item.salePrice * item.quantity)).toFixed(2)}
                             </td>
                          </tr>
                       ))}
                    </tbody>
                 </table>
              </div>

              <div className="shrink-0 pt-3 border-t-2 border-gray-900 mt-auto">
                 <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col justify-between">
                       {sale.notes && (
                          <div className="bg-gray-50 p-1.5 rounded border border-gray-100 max-w-[150px]">
                             <p className="text-[7.5px] text-gray-600 leading-tight italic">"{sale.notes}"</p>
                          </div>
                       )}
                       <div className="mt-auto">
                          <p className="text-[7.5px] font-extrabold text-gray-900 uppercase italic">Taka {sale.totalSalePrice.toFixed(2)} only.</p>
                          <div className="pt-4 flex items-end gap-3">
                             <div className="flex flex-col items-center">
                                <div className="w-16 h-[1px] bg-gray-900 mb-1" />
                                <p className="text-[6.5px] font-black text-gray-400 uppercase">Auth By: <span className="text-gray-900">{sale.addedBy || 'ADMIN'}</span></p>
                             </div>
                          </div>
                       </div>
                    </div>

                    <div className="bg-gray-50/50 p-2.5 rounded-xl space-y-1.5 border border-gray-100">
                       <div className="flex justify-between items-center text-[7.5px]">
                          <span className="font-black text-gray-400 uppercase">Sub Total</span>
                          <span className="font-mono font-bold text-gray-900">৳{calculateSubtotal().toFixed(2)}</span>
                       </div>
                       {sale.deliveryCharge > 0 && (
                          <div className="flex justify-between items-center text-emerald-600 text-[7.5px]">
                             <span className="font-black uppercase">Courier/Delivery (+)</span>
                             <span className="font-mono font-bold">+{sale.deliveryCharge.toFixed(2)}</span>
                          </div>
                       )}
                       {sale.discount > 0 && (
                          <div className="flex justify-between items-center text-red-600 text-[7.5px]">
                             <span className="font-black uppercase">Discount (-)</span>
                             <span className="font-mono font-bold">-{sale.discount.toFixed(2)}</span>
                          </div>
                       )}
                       <div className="flex justify-between items-center text-blue-600 text-[7.5px]">
                          <span className="font-black uppercase">VAT ({sale.vatPercentage || 0}%) (+)</span>
                          <span className="font-mono font-bold">+{(sale.vatAmount || 0).toFixed(2)}</span>
                       </div>
                       {sale.extraCostAmount > 0 && (
                          <div className="flex justify-between items-center bg-white border-2 border-gray-900 p-1 px-1.5 rounded-lg shadow-sm">
                             <span className="font-black uppercase text-[7.5px] text-gray-900">{sale.extraCostDescription || 'EXTRA'}</span>
                             <span className="font-mono font-black text-[10px] text-gray-900">+{sale.extraCostAmount.toFixed(2)}</span>
                          </div>
                       )}
                       <div className="pt-1 mt-1 border-t-2 border-dashed border-gray-200">
                          <div className="flex justify-between items-end">
                             <span className="text-[10px] font-black text-gray-900 uppercase leading-none mb-1">Net Payable</span>
                             <span className="text-[20px] font-black text-gray-900 font-mono tracking-tighter leading-none">৳{sale.totalSalePrice.toFixed(2)}</span>
                          </div>
                       </div>
                       <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                          <div className="bg-emerald-50 p-1.5 rounded-lg text-center border border-emerald-100">
                             <p className="text-[5.5px] font-black text-emerald-700 uppercase leading-none mb-0.5">Paid Amount</p>
                             <p className="text-[12px] font-black text-emerald-600 font-mono leading-none">৳{sale.totalPaidAmount.toFixed(2)}</p>
                          </div>
                          <div className="bg-red-50 p-1.5 rounded-lg text-center border border-red-100">
                             <p className="text-[5.5px] font-black text-red-700 uppercase leading-none mb-0.5">Due Balance</p>
                             <p className="text-[12px] font-black text-red-600 font-mono leading-none">৳{sale.totalDueAmount.toFixed(2)}</p>
                          </div>
                       </div>
                    </div>
                 </div>
              </div>

              <div className="flex justify-between items-end mt-2 pt-1 border-t border-gray-50 opacity-40">
                 <p className="text-[6px] font-black text-gray-400">WEB COPYRIGHT ACTION BY MR. ABUHURIRA</p>
                 <p className="text-[6px] font-black text-gray-400">{format(new Date(), 'yyyy')}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-4 print:hidden">
          <button onClick={handlePrint} className="flex items-center gap-2 px-6 py-3 bg-white text-gray-900 rounded-xl font-black text-xs uppercase tracking-widest shadow-xl hover:bg-gold-500 hover:text-white transition-all">
            <Printer className="w-4 h-4" /> Print A5
          </button>
          <button onClick={handleDownloadImage} className="flex items-center gap-2 px-6 py-3 bg-gray-900 text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-xl hover:bg-black transition-all">
            <ImageIcon className="w-4 h-4" /> Save HD
          </button>
          <button onClick={onClose} className="p-3 bg-white/20 text-white rounded-xl hover:bg-red-500/20 hover:text-red-500 transition-all">
            <X className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
