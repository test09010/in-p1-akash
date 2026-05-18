import { ShieldCheck } from 'lucide-react';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function Header({ activeTab, setActiveTab }: HeaderProps) {
  return (
    <header className="h-20 px-8 flex items-center justify-between border-b border-slate-100 bg-white/80 backdrop-blur-md sticky top-0 z-40 shrink-0">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl border border-slate-200 shadow-sm overflow-hidden bg-white p-1.5">
          <img 
            src="https://i.ibb.co.com/ccQyJLwn/Whats-App-Image-2026-02-07-at-4-17-41-PM.jpg" 
            alt="Logo" 
            className="w-full h-full object-contain"
            referrerPolicy="no-referrer"
          />
        </div>
        <div>
          <h1 className="text-2xl font-serif font-black tracking-tight text-slate-900 uppercase">
            {activeTab === 'customers' ? 'PARTIES' : 
             activeTab === 'profit' ? 'ANALYTICS' : 
             activeTab === 'steadfast' ? 'STEADFAST' :
             activeTab} <span className="text-blue-900 opacity-20">NETWORK</span>
          </h1>
          <p className="text-[9px] tracking-[0.2em] uppercase text-slate-400 mt-1 font-bold flex items-center gap-2">
            STATION_01 <ShieldCheck className="w-2.5 h-2.5 text-blue-900/40" /> DESIGN BY <span className="text-blue-900/60 font-black">MR. ABUHURIRA</span>
          </p>
        </div>
      </div>

      <div className="flex items-center space-x-6">

      </div>
    </header>
  );
}
