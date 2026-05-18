import React, { useState, useEffect } from 'react';
import { Truck, Save, RotateCcw, Loader2, CheckCircle2, AlertCircle, ChevronRight, MapPin } from 'lucide-react';
import { createParcel, SteadfastParcel } from '../../lib/steadfast';
import { ref, push, set } from 'firebase/database';
import { db } from '../../lib/firebase';
import { districts, districtThanas } from '../../constants/locations';
import { cn } from '../../lib/utils';

interface AddParcelProps {
  onSuccess: () => void;
}

export default function AddParcel({ onSuccess }: AddParcelProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState<SteadfastParcel>({
    recipient_name: '',
    recipient_phone: '',
    recipient_address: '',
    recipient_district: 'Dhaka City',
    recipient_thana: '',
    alternative_phone: '',
    recipient_email: '',
    invoice: '',
    cod_amount: 0,
    note: '',
    item_description: '',
    weight: 0,
    cod_type: '1',
  });
  const [deliveryType, setDeliveryType] = useState<'home' | 'point'>('home');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const apiData = {
        ...formData,
        recipient_address: `${formData.recipient_address}, ${formData.recipient_thana}, ${formData.recipient_district}`,
        delivery_type: deliveryType === 'home' ? '0' : '1'
      };
      const apiResponse = await createParcel(apiData);
      
      if (apiResponse && apiResponse.status === 200 && apiResponse.consignment) {
        const consignment = apiResponse.consignment;
        
        // Save to Firebase for history/tracking
        const newRef = ref(db, `steadfast_consignments/${consignment.consignment_id}`);
        await set(newRef, {
          ...formData,
          consignment_id: consignment.consignment_id,
          tracking_code: consignment.tracking_code,
          status: consignment.status,
          date: new Date().toISOString(),
          delivery_type: deliveryType
        });

        onSuccess();
      } else {
        setError(apiResponse?.message || 'Failed to create parcel. Check API credentials.');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.message || 'Error communicating with Steadfast API');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFormData({
      recipient_name: '',
      recipient_phone: '',
      recipient_address: '',
      recipient_district: 'Dhaka City',
      recipient_thana: '',
      alternative_phone: '',
      recipient_email: '',
      invoice: '',
      cod_amount: 0,
      note: '',
      item_description: '',
      weight: 0,
      cod_type: '1',
    });
    setDeliveryType('home');
    setError('');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl overflow-hidden p-8 md:p-12">
        <div className="flex items-center gap-4 mb-10">
          <div className="p-4 bg-blue-900 text-white rounded-3xl shadow-lg">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-3xl font-serif font-bold text-slate-900 uppercase">Create New Parcel</h2>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Steadfast Merchant Fulfillment</p>
          </div>
        </div>

        {error && (
          <div className="mb-8 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 animate-in shake duration-300">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <p className="text-xs font-black uppercase tracking-wider">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            {/* Left Column */}
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Phone# *</label>
                <input 
                  required
                  type="tel"
                  placeholder="Type Phone Number"
                  className="immersive-input h-14 text-lg font-bold"
                  value={formData.recipient_phone}
                  onChange={e => setFormData({...formData, recipient_phone: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Name *</label>
                <input 
                  required
                  type="text"
                  placeholder="Type Recipient Name"
                  className="immersive-input h-14"
                  value={formData.recipient_name}
                  onChange={e => setFormData({...formData, recipient_name: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                 <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Address *</label>
                 <textarea 
                   required
                   rows={3}
                   placeholder="Type Address"
                   className="immersive-input py-4 text-sm"
                   value={formData.recipient_address}
                   onChange={e => setFormData({...formData, recipient_address: e.target.value})}
                 />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">District *</label>
                <div className="relative group">
                  <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 w-4 h-4 group-focus-within:text-blue-900 transition-colors" />
                  <select 
                    required
                    className="immersive-input h-14 pl-12 appearance-none bg-white cursor-pointer"
                    value={formData.recipient_district}
                    onChange={e => {
                      setFormData({
                        ...formData, 
                        recipient_district: e.target.value,
                        recipient_thana: '' // Reset thana when district changes
                      });
                    }}
                  >
                    <option value="" disabled>Select District</option>
                    {districts.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 rotate-90" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Thana/Upazila *</label>
                <div className="relative group">
                  <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 w-4 h-4 group-focus-within:text-blue-900 transition-colors" />
                  <select 
                    required
                    disabled={!formData.recipient_district || !districtThanas[formData.recipient_district]}
                    className="immersive-input h-14 pl-12 appearance-none bg-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    value={formData.recipient_thana}
                    onChange={e => setFormData({...formData, recipient_thana: e.target.value})}
                  >
                    <option value="" disabled>Select Thana</option>
                    {formData.recipient_district && districtThanas[formData.recipient_district]?.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                    {!districtThanas[formData.recipient_district] && formData.recipient_district && (
                      <option value="Sadar">Sadar</option>
                    )}
                  </select>
                  <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 rotate-90" />
                </div>
                {!districtThanas[formData.recipient_district] && formData.recipient_district && (
                  <p className="text-[9px] text-blue-600 font-bold uppercase tracking-wider mt-1 px-1">
                    Selected district thanas are loading or generic.
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Alternative Phone</label>
                <input 
                  type="tel"
                  placeholder="Type Alternative Phone"
                  className="immersive-input h-14"
                  value={formData.alternative_phone}
                  onChange={e => setFormData({...formData, alternative_phone: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Recipient Email</label>
                <input 
                  type="email"
                  placeholder="Type Recipient Email"
                  className="immersive-input h-14"
                  value={formData.recipient_email}
                  onChange={e => setFormData({...formData, recipient_email: e.target.value})}
                />
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">COD Amount *</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">৳</span>
                  <input 
                    required
                    type="number"
                    className="immersive-input h-14 pl-10 text-xl font-black text-blue-900"
                    placeholder="Type Cash on Delivery Amount"
                    value={formData.cod_amount}
                    onChange={e => setFormData({...formData, cod_amount: parseFloat(e.target.value) || 0})}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Invoice</label>
                <input 
                  type="text"
                  placeholder="Type Invoice (If any)"
                  className="immersive-input h-14"
                  value={formData.invoice}
                  onChange={e => setFormData({...formData, invoice: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                 <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Item Description</label>
                 <textarea 
                   rows={3}
                   placeholder="Type Item description(max. 400 Chars)"
                   className="immersive-input py-4 text-sm"
                   value={formData.item_description}
                   onChange={e => setFormData({...formData, item_description: e.target.value})}
                 />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Note</label>
                <textarea 
                  rows={2}
                  placeholder="Type Note(max. 400 Chars)"
                  className="immersive-input py-4 text-sm"
                  value={formData.note}
                  onChange={e => setFormData({...formData, note: e.target.value})}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Weight (KG)</label>
                  <input 
                    type="number"
                    step="0.1"
                    className="immersive-input h-14 font-bold"
                    placeholder="0"
                    value={formData.weight}
                    onChange={e => setFormData({...formData, weight: parseFloat(e.target.value) || 0})}
                  />
                </div>
                <div className="flex flex-col justify-center gap-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Exchange</label>
                  <label className="relative inline-flex items-center cursor-pointer h-14 px-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <input 
                      type="checkbox" 
                      className="sr-only peer" 
                      checked={formData.cod_type === '2'}
                      onChange={e => setFormData({...formData, cod_type: e.target.checked ? '2' : '1'})}
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[16px] after:left-[20px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-900"></div>
                    <span className="ml-3 text-xs font-black text-slate-400 uppercase tracking-widest">{formData.cod_type === '2' ? 'Enabled' : 'Disabled'}</span>
                  </label>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">Delivery Type</label>
                <div className="flex gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-100 h-14">
                  {['home', 'point'].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setDeliveryType(type as any)}
                      className={cn(
                        "flex-1 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                        deliveryType === type 
                          ? "bg-blue-900 text-white shadow-lg" 
                          : "text-slate-400 hover:bg-white hover:text-slate-600"
                      )}
                    >
                      {type === 'home' ? 'Home' : 'Point'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-100 flex flex-col md:flex-row gap-4">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 h-16 bg-blue-900 text-white rounded-2xl font-black uppercase tracking-[0.2em] shadow-xl shadow-blue-900/20 hover:bg-black transition-all disabled:opacity-50 flex items-center justify-center gap-3 active:scale-95"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Truck className="w-5 h-5" />}
              Create Parcel
            </button>
            <button
              type="button"
              disabled={loading}
              className="px-8 h-16 bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-widest shadow-lg hover:bg-emerald-700 transition-colors flex items-center justify-center gap-3"
            >
              <Save className="w-5 h-5" />
              Draft
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-8 h-16 bg-white border-2 border-slate-100 text-slate-400 rounded-2xl font-black uppercase tracking-widest hover:border-red-500 hover:text-red-500 transition-all flex items-center justify-center gap-3"
            >
              <RotateCcw className="w-5 h-5" />
              Reset
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
