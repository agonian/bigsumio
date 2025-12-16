import React, { useState, useEffect, useMemo } from 'react';
import CountUp from 'react-countup';
import { 
  PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer 
} from 'recharts';
import { 
  Settings, Moon, Sun, X, TrendingUp, Wallet, Coins, Bitcoin, Trash2, PieChart as PieIcon, 
  RefreshCw, PlusCircle, Car, Home, Calculator, ArrowRight, Building2, Banknote
} from 'lucide-react';

// --- STİL (CSS) ---
// Inputlardaki okları gizlemek için style etiketi
const globalStyles = `
  input[type=number]::-webkit-inner-spin-button, 
  input[type=number]::-webkit-outer-spin-button { 
    -webkit-appearance: none; 
    margin: 0; 
  }
  input[type=number] {
    -moz-appearance: textfield;
  }
  /* Özel Kaydırma Çubuğu */
  .custom-scrollbar::-webkit-scrollbar { width: 6px; }
  .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
  .custom-scrollbar::-webkit-scrollbar-thumb { background-color: rgba(156, 163, 175, 0.5); border-radius: 20px; }
`;

// --- RENKLER ---
const COLORS = ['#10B981', '#F59E0B', '#8B5CF6', '#EC4899']; // Döviz, Altın, Kripto, Diğer

const INITIAL_ASSETS = {
  fiat: { usd: 0, eur: 0, gbp: 0 },
  gold: { gram: 0, quarter: 0, half: 0, full: 0, bracelet22k: 0 },
  crypto: [],
  custom: [] // { id: 1, name: 'Ev', value: 5000000, currency: 'TRY' }
};

// --- YARDIMCI BİLEŞENLER ---
const AssetCard = ({ title, icon: Icon, children }) => (
  <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm mb-4 transition-colors">
    <div className="flex items-center gap-2 mb-3 text-gray-500 dark:text-gray-400 uppercase text-xs font-bold tracking-wider">
      <Icon size={14} />
      {title}
    </div>
    <div className="space-y-3">{children}</div>
  </div>
);

const InputField = ({ label, value, onChange, placeholder = "0" }) => (
  <div className="flex items-center justify-between gap-3">
    <label className="text-xs text-gray-500 dark:text-gray-400 w-1/3 truncate font-medium">{label}</label>
    <input
      type="number"
      min="0"
      className="w-2/3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-2 text-right text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none font-mono text-sm transition-all hover:border-gray-300 dark:hover:border-gray-600"
      placeholder={placeholder}
      value={value === 0 ? '' : value}
      onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
    />
  </div>
);

// --- ANA UYGULAMA ---
export default function App() {
  const [assets, setAssets] = useState(() => JSON.parse(localStorage.getItem('bigsum_assets_v8')) || INITIAL_ASSETS);
  
  // Canlı Kurlar
  const [rates, setRates] = useState({
    usd: 0, eur: 0, gbp: 0,
    goldGram: 0,
    crypto: {} 
  });
  
  // Simülasyon Modu State'leri
  const [activeTab, setActiveTab] = useState('chart'); // 'chart' | 'simulation'
  const [simRates, setSimRates] = useState({ usd: 0, goldGram: 0, btc: 0 }); // Simülasyon değerleri

  const [allTickers, setAllTickers] = useState([]); 
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [currency, setCurrency] = useState('TRY');
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');
  const [lastUpdate, setLastUpdate] = useState(null);
  
  // Kripto & Custom Arama
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  
  // Custom Asset Ekleme
  const [newAssetName, setNewAssetName] = useState('');
  const [newAssetValue, setNewAssetValue] = useState('');

  // Kayıt & Tema
  useEffect(() => localStorage.setItem('bigsum_assets_v8', JSON.stringify(assets)), [assets]);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('theme', theme);
  }, [theme]);

  // --- VERİ MOTORU (BINANCE) ---
  const fetchPrices = async () => {
    try {
      const res = await fetch('https://api.binance.com/api/v3/ticker/price');
      const data = await res.json();
      setAllTickers(data);

      const getPriceUSDT = (symbol) => {
        const pair = symbol.toUpperCase() + 'USDT';
        const item = data.find(i => i.symbol === pair);
        return item ? parseFloat(item.price) : 0;
      };

      const usdtTry = parseFloat(data.find(i => i.symbol === 'USDTTRY')?.price || 0);
      const eurUsd = getPriceUSDT('EUR'); 
      const gbpUsd = getPriceUSDT('GBP'); 
      const paxgUsd = getPriceUSDT('PAXG');
      const gramGoldTry = (paxgUsd / 31.1035) * usdtTry;

      let cryptoMap = {};
      assets.crypto.forEach(coin => {
        let pairPrice = getPriceUSDT(coin.symbol);
        if (pairPrice === 0) {
             const btcPair = data.find(i => i.symbol === coin.symbol.toUpperCase() + 'BTC');
             const btcUsdt = getPriceUSDT('BTC');
             if (btcPair) pairPrice = parseFloat(btcPair.price) * btcUsdt;
        }
        cryptoMap[coin.symbol] = pairPrice * usdtTry; 
      });

      const btcPriceTry = getPriceUSDT('BTC') * usdtTry;

      const newRates = {
        usd: usdtTry,
        eur: eurUsd * usdtTry,
        gbp: gbpUsd * usdtTry,
        goldGram: gramGoldTry,
        crypto: cryptoMap,
        btcRaw: btcPriceTry // Simülasyon referansı için
      };

      setRates(newRates);
      
      // Simülasyon değerlerini ilk açılışta canlı değerlerle eşle (eğer değiştirilmediyse)
      if (simRates.usd === 0) {
          setSimRates({
              usd: usdtTry,
              goldGram: gramGoldTry,
              btc: getPriceUSDT('BTC') // USD cinsinden
          });
      }

      setLastUpdate(new Date().toLocaleTimeString());

    } catch (e) { console.error("Veri hatası:", e); }
  };

  useEffect(() => {
    fetchPrices();
    const interval = setInterval(fetchPrices, 5000);
    return () => clearInterval(interval);
  }, [assets.crypto]);

  // --- HESAPLAMALAR ---
  const calculateWealth = (currentRates, isSim = false) => {
      let total = 0;
      // Döviz
      total += assets.fiat.usd * currentRates.usd;
      total += assets.fiat.eur * (isSim ? (currentRates.usd * 1.05) : currentRates.eur); // Simülasyonda parite sabit kalır varsayıyoruz
      total += assets.fiat.gbp * (isSim ? (currentRates.usd * 1.26) : currentRates.gbp);

      // Altın
      const g = currentRates.goldGram;
      total += assets.gold.gram * g;
      total += assets.gold.quarter * (g * 1.63);
      total += assets.gold.half * (g * 3.26);
      total += assets.gold.full * (g * 6.52);
      total += assets.gold.bracelet22k * (g * 0.916);

      // Kripto
      assets.crypto.forEach(coin => {
          let price = 0;
          if (isSim) {
             // Simülasyon modunda BTC'nin artış oranına göre diğerlerini scale et (Basit yaklaşım)
             // Veya sadece BTC varsa BTC'yi simüle et.
             // Karışıklığı önlemek için simülasyonda sadece ana kur çarpanını kullanacağız.
             // Eğer coin BTC ise simülasyon fiyatını al, değilse oranla
             if (coin.symbol === 'BTC') {
                 price = currentRates.btc * currentRates.usd; // BTC(USD) * USD(TRY)
             } else {
                 // Diğer coinler dolar artışından etkilenir
                 const originalUsdPrice = rates.crypto[coin.symbol] / rates.usd;
                 price = originalUsdPrice * currentRates.usd;
             }
          } else {
              price = currentRates.crypto[coin.symbol] || 0;
          }
          total += coin.amount * price;
      });

      // Custom Varlıklar (Her zaman TRY kabul edilir, Dolar simülasyonunda artmazlar - Sabit varlık)
      // Ancak kullanıcı "Dolar artarsa evim de artar" diyebilir. Şimdilik sabit tutuyoruz.
      assets.custom.forEach(item => {
          total += item.value;
      });

      return total;
  };

  const totalWealth = useMemo(() => calculateWealth(rates), [assets, rates]);
  
  // Simülasyon Hesabı
  const simulatedWealth = useMemo(() => {
      // Simülasyon oranlarını TRY cinsine çevirerek gönderelim
      // Simülasyonda USD/TRY elle girilir.
      // Gram Altın elle girilir (veya ONS * USD formülü) - Biz elle giriş yaptırtacağız.
      const simRatePack = {
          usd: simRates.usd,
          goldGram: simRates.goldGram,
          btc: simRates.btc, // USD cinsinden
          // Diğerleri ana kurlardan türetilir hesap fonksiyonunda
          crypto: {} 
      };
      return calculateWealth(simRatePack, true);
  }, [assets, simRates]);


  // --- İŞLEMLER (Coin & Custom) ---
  const handleSearchChange = (e) => {
      const query = e.target.value.toUpperCase();
      setSearchQuery(query);
      if (query.length < 2) { setSuggestions([]); return; }
      const filtered = allTickers.filter(t => t.symbol.endsWith('USDT') && t.symbol.includes(query)).map(t => t.symbol.replace('USDT', '')).slice(0, 5);
      setSuggestions([...new Set(filtered)]);
  };

  const selectSuggestion = (symbol) => {
      if (assets.crypto.find(c => c.symbol === symbol)) return;
      setAssets(p => ({...p, crypto: [...p.crypto, { id: Date.now(), symbol, amount: 0 }]}));
      setSearchQuery(''); setSuggestions([]); setTimeout(fetchPrices, 300);
  };

  const addCustomAsset = () => {
      if (!newAssetName || !newAssetValue) return;
      setAssets(p => ({
          ...p, 
          custom: [...p.custom, { id: Date.now(), name: newAssetName, value: parseFloat(newAssetValue) }]
      }));
      setNewAssetName(''); setNewAssetValue('');
  };

  const removeAsset = (type, id) => {
      if (type === 'crypto') setAssets(p => ({...p, crypto: p.crypto.filter(c => c.id !== id)}));
      if (type === 'custom') setAssets(p => ({...p, custom: p.custom.filter(c => c.id !== id)}));
  };

  // Format
  const displayTotal = currency === 'TRY' ? totalWealth : (totalWealth / rates.usd);
  const formatMoney = (val) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(currency === 'TRY' ? val : val / rates.usd);

  // Pasta Verisi
  const pieData = useMemo(() => {
    if (totalWealth === 0) return [];
    const fiatVal = (assets.fiat.usd * rates.usd) + (assets.fiat.eur * rates.eur) + (assets.fiat.gbp * rates.gbp);
    const goldVal = (assets.gold.gram * rates.goldGram) + (assets.gold.quarter * rates.goldGram * 1.63) + (assets.gold.half * rates.goldGram * 3.26) + (assets.gold.full * rates.goldGram * 6.52) + (assets.gold.bracelet22k * rates.goldGram * 0.916);
    const cryptoVal = assets.crypto.reduce((acc, c) => acc + (c.amount * (rates.crypto[c.symbol] || 0)), 0);
    const customVal = assets.custom.reduce((acc, c) => acc + c.value, 0);

    return [
        { name: 'Döviz', value: fiatVal, color: COLORS[0] },
        { name: 'Altın', value: goldVal, color: COLORS[1] },
        { name: 'Kripto', value: cryptoVal, color: COLORS[2] },
        { name: 'Diğer', value: customVal, color: COLORS[3] }
    ].filter(x => x.value > 0);
  }, [totalWealth, rates, assets]);

  return (
    <>
    <style>{globalStyles}</style>
    <div className="h-screen w-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 font-sans overflow-hidden flex flex-col select-none transition-colors duration-300">
      
      {/* HEADER & TICKER */}
      <nav className="z-10 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 shrink-0">
        <div className="px-6 py-4 flex justify-between items-center">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-500 font-black text-2xl tracking-tighter">
                <TrendingUp size={28} />
                <span>BIGSUM.IO</span>
            </div>
            
            {/* KAYAN TICKER (Marquee) */}
            <div className="hidden md:flex flex-1 mx-10 overflow-hidden relative h-8 items-center bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
                <div className="whitespace-nowrap animate-[marquee_20s_linear_infinite] flex gap-8 items-center px-4 text-xs font-mono font-bold text-gray-600 dark:text-gray-300">
                    <span className="text-emerald-500">CANLI PİYASA:</span>
                    <span>USD/TRY: {rates.usd.toFixed(2)}</span>
                    <span>EUR/TRY: {rates.eur.toFixed(2)}</span>
                    <span>GA/TRY: {rates.goldGram.toFixed(0)}</span>
                    <span>BTC/USD: {(rates.btcRaw / rates.usd).toFixed(0)}</span>
                    <span className="text-gray-400">|</span>
                    <span>GÜNCELLEME: {lastUpdate}</span>
                </div>
            </div>

            <div className="flex gap-2">
                <button onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} className="p-2.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition">
                    {theme === 'dark' ? <Moon size={18} className="text-blue-400" /> : <Sun size={18} className="text-orange-400" />}
                </button>
                <button onClick={() => setSidebarOpen(true)} className="flex items-center gap-2 bg-gray-900 dark:bg-white text-white dark:text-black px-4 py-2 rounded-lg font-bold shadow hover:scale-105 transition text-sm">
                    <Settings size={16} />
                    <span>Varlıklarım</span>
                </button>
            </div>
        </div>
      </nav>

      {/* SIDEBAR */}
      <div className={`fixed inset-y-0 right-0 w-full sm:w-[400px] bg-white dark:bg-gray-900 shadow-2xl z-50 transform transition-transform duration-300 ${isSidebarOpen ? 'translate-x-0' : 'translate-x-full'} border-l border-gray-200 dark:border-gray-800 flex flex-col`}>
        <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center bg-gray-50 dark:bg-gray-900">
            <h2 className="font-bold text-lg">Portföy Girişi</h2>
            <button onClick={() => setSidebarOpen(false)} className="p-2 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-full transition-colors"><X size={20} /></button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-5 pb-20 space-y-4 custom-scrollbar">
          <AssetCard title="Döviz" icon={Wallet}>
            <InputField label="USD ($)" value={assets.fiat.usd} onChange={v => setAssets(p => ({...p, fiat: {...p.fiat, usd: v}}))} />
            <InputField label="EUR (€)" value={assets.fiat.eur} onChange={v => setAssets(p => ({...p, fiat: {...p.fiat, eur: v}}))} />
            <InputField label="GBP (£)" value={assets.fiat.gbp} onChange={v => setAssets(p => ({...p, fiat: {...p.fiat, gbp: v}}))} />
          </AssetCard>

          <AssetCard title="Altın" icon={Coins}>
            <InputField label="Gram" value={assets.gold.gram} onChange={v => setAssets(p => ({...p, gold: {...p.gold, gram: v}}))} />
            <InputField label="Çeyrek" value={assets.gold.quarter} onChange={v => setAssets(p => ({...p, gold: {...p.gold, quarter: v}}))} />
            <InputField label="Yarım" value={assets.gold.half} onChange={v => setAssets(p => ({...p, gold: {...p.gold, half: v}}))} />
            <InputField label="Tam" value={assets.gold.full} onChange={v => setAssets(p => ({...p, gold: {...p.gold, full: v}}))} />
            <InputField label="22 Ayar" value={assets.gold.bracelet22k} onChange={v => setAssets(p => ({...p, gold: {...p.gold, bracelet22k: v}}))} />
          </AssetCard>

          <AssetCard title="Kripto Varlıklar" icon={Bitcoin}>
             <div className="relative mb-3 z-20">
                 <div className="flex items-center bg-gray-100 dark:bg-gray-950 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2">
                     <input type="text" className="flex-1 bg-transparent text-xs outline-none uppercase font-bold" placeholder="Coin Ara (BTC, ETH)" value={searchQuery} onChange={handleSearchChange} />
                     <RefreshCw size={12} className={`text-gray-400 ${searchQuery ? 'animate-spin' : ''}`} />
                 </div>
                 {suggestions.length > 0 && (
                     <div className="absolute top-full left-0 w-full mt-1 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                         {suggestions.map(symbol => (
                             <button key={symbol} onClick={() => selectSuggestion(symbol)} className="w-full text-left px-4 py-2 hover:bg-emerald-50 dark:hover:bg-gray-700 flex justify-between items-center group transition-colors">
                                 <span className="font-bold text-sm text-gray-700 dark:text-gray-200">{symbol}</span>
                                 <PlusCircle size={14} className="text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                             </button>
                         ))}
                     </div>
                 )}
             </div>
             <div className="space-y-2">
               {assets.crypto.map(c => (
                 <div key={c.id} className="flex items-center gap-2 bg-gray-50 dark:bg-gray-900/50 p-2 rounded-lg border border-gray-100 dark:border-gray-800">
                   <div className="w-8 h-8 rounded bg-gray-200 dark:bg-gray-800 flex items-center justify-center font-bold text-[10px]">{c.symbol}</div>
                   <input type="number" placeholder="Adet" className="flex-1 bg-transparent text-sm outline-none text-right font-mono font-bold" value={c.amount === 0 ? '' : c.amount} onChange={e => {
                         const val = parseFloat(e.target.value) || 0;
                         setAssets(prev => ({ ...prev, crypto: prev.crypto.map(x => x.id === c.id ? {...x, amount: val} : x) }));
                   }} />
                   <button onClick={() => removeAsset('crypto', c.id)} className="text-red-400 hover:text-red-500 p-1"><Trash2 size={14} /></button>
                 </div>
               ))}
             </div>
          </AssetCard>

          <AssetCard title="Diğer Varlıklar (Ev, Araba, Nakit)" icon={Home}>
              <div className="flex gap-2 mb-3">
                  <input type="text" placeholder="Tanım (Örn: Arabam)" className="flex-1 bg-gray-100 dark:bg-gray-950 border border-gray-200 dark:border-gray-700 rounded-lg px-2 text-xs" 
                    value={newAssetName} onChange={e => setNewAssetName(e.target.value)} />
                  <input type="number" placeholder="Değer (TL)" className="w-24 bg-gray-100 dark:bg-gray-950 border border-gray-200 dark:border-gray-700 rounded-lg px-2 text-xs" 
                    value={newAssetValue} onChange={e => setNewAssetValue(e.target.value)} />
                  <button onClick={addCustomAsset} className="bg-emerald-500 text-white rounded-lg px-3"><PlusCircle size={16}/></button>
              </div>
              <div className="space-y-2">
                  {assets.custom.map(item => (
                      <div key={item.id} className="flex justify-between items-center bg-gray-50 dark:bg-gray-900/50 p-2 rounded-lg border border-gray-100 dark:border-gray-800">
                          <div className="flex items-center gap-2">
                             {item.name.toLowerCase().includes('ara') ? <Car size={14} className="text-gray-400"/> : 
                              item.name.toLowerCase().includes('ev') ? <Building2 size={14} className="text-gray-400"/> : <Banknote size={14} className="text-gray-400"/>}
                             <span className="text-sm font-medium">{item.name}</span>
                          </div>
                          <div className="flex items-center gap-3">
                              <span className="text-sm font-bold font-mono">{new Intl.NumberFormat('tr-TR').format(item.value)}₺</span>
                              <button onClick={() => removeAsset('custom', item.id)} className="text-red-400"><Trash2 size={12}/></button>
                          </div>
                      </div>
                  ))}
                  {assets.custom.length === 0 && <div className="text-center text-[10px] text-gray-400">Eklenmiş özel varlık yok.</div>}
              </div>
          </AssetCard>
        </div>
      </div>
      {isSidebarOpen && <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm" />}

      {/* ANA EKRAN */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 min-h-0 relative z-0">
        
        {/* DEVASA RAKAM */}
        <div className="flex-1 flex flex-col justify-center items-center w-full">
            <div className="flex justify-center items-baseline gap-2 sm:gap-4 scale-75 sm:scale-100 md:scale-125 lg:scale-150 transition-transform duration-500">
                <span className="text-4xl sm:text-5xl text-gray-400 font-light translate-y-[-10px] sm:translate-y-[-24px]">
                    {currency === 'USD' ? '$' : '₺'}
                </span>
                <h1 className="text-[5rem] sm:text-[7rem] md:text-[9rem] font-black text-gray-900 dark:text-white tracking-tighter leading-none select-none drop-shadow-2xl font-mono">
                    <CountUp end={displayTotal} decimals={0} duration={0.4} separator="." preserveValue={true} />
                </h1>
            </div>

            <button 
                onClick={() => setCurrency(c => c === 'TRY' ? 'USD' : 'TRY')}
                className="mt-10 px-6 py-2 bg-gray-100 dark:bg-gray-800 rounded-full font-bold text-[10px] sm:text-xs hover:bg-gray-200 dark:hover:bg-gray-700 transition-all border border-gray-200 dark:border-gray-700 shadow"
            >
                {currency === 'TRY' ? 'USD GÖRÜNÜMÜNE GEÇ' : 'TRY GÖRÜNÜMÜNE GEÇ'}
            </button>
        </div>

        {/* ALT PANEL (TABLI SİSTEM) */}
        {totalWealth > 0 && (
            <div className="h-[40vh] w-full max-w-5xl bg-white dark:bg-gray-900/80 backdrop-blur-xl rounded-t-[2rem] border-t border-x border-gray-200 dark:border-gray-800 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-700">
                
                {/* TABS HEADER */}
                <div className="flex border-b border-gray-100 dark:border-gray-800">
                    <button 
                        onClick={() => setActiveTab('chart')} 
                        className={`flex-1 py-4 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 ${activeTab === 'chart' ? 'text-emerald-500 bg-gray-50 dark:bg-gray-800/50' : 'text-gray-400 hover:text-gray-600'}`}
                    >
                        <PieIcon size={16} /> Varlık Dağılımı
                    </button>
                    <button 
                        onClick={() => setActiveTab('simulation')} 
                        className={`flex-1 py-4 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 ${activeTab === 'simulation' ? 'text-purple-500 bg-gray-50 dark:bg-gray-800/50' : 'text-gray-400 hover:text-gray-600'}`}
                    >
                        <Calculator size={16} /> Simülasyon (Ne Olurdu?)
                    </button>
                </div>

                {/* TAB CONTENT */}
                <div className="flex-1 relative p-6">
                    
                    {/* 1. GRAFİK TABI */}
                    {activeTab === 'chart' && (
                        <div className="flex items-center justify-around h-full gap-8 animate-in fade-in zoom-in-95 duration-300">
                            <div className="h-full aspect-square relative flex-shrink-0">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={pieData} cx="50%" cy="50%" innerRadius="60%" outerRadius="80%" paddingAngle={5} dataKey="value" stroke="none">
                                            {pieData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                                        </Pie>
                                        <RechartsTooltip contentStyle={{ backgroundColor: theme === 'dark' ? '#1f2937' : '#fff', borderRadius: '8px', border: 'none' }} itemStyle={{ color: theme === 'dark' ? '#fff' : '#000', fontWeight: 'bold' }} formatter={(val) => formatMoney(val)} />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20 text-gray-400 dark:text-gray-500"><PieIcon size={64} /></div>
                            </div>

                            <div className="flex-1 h-full overflow-y-auto custom-scrollbar flex flex-col justify-center space-y-3">
                                {pieData.map((item, index) => (
                                    <div key={index} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700/50">
                                        <div className="flex items-center gap-3">
                                            <div className="w-2 h-8 rounded-full shadow-sm" style={{ backgroundColor: item.color }} />
                                            <div>
                                                <div className="text-[10px] text-gray-500 dark:text-gray-400 font-bold uppercase">{item.name}</div>
                                                <div className="text-base font-bold dark:text-white">{formatMoney(item.value)}</div>
                                            </div>
                                        </div>
                                        <span className="text-[10px] font-bold bg-white dark:bg-gray-700 px-2 py-1 rounded text-gray-500 dark:text-gray-300 shadow-sm border border-gray-100 dark:border-gray-600">
                                            %{((item.value / totalWealth) * 100).toFixed(1)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 2. SİMÜLASYON TABI */}
                    {activeTab === 'simulation' && (
                        <div className="h-full flex flex-col md:flex-row gap-6 animate-in fade-in slide-in-from-right-4 duration-300">
                            {/* Ayarlar */}
                            <div className="flex-1 bg-gray-50 dark:bg-gray-800/30 rounded-xl p-4 border border-gray-100 dark:border-gray-700/50 overflow-y-auto custom-scrollbar">
                                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Senaryo Kurulumu</h3>
                                
                                <div className="space-y-4">
                                    <div>
                                        <div className="flex justify-between text-xs mb-1">
                                            <span>Dolar Kuru ($)</span>
                                            <span className="text-emerald-500 font-bold">{simRates.usd}₺</span>
                                        </div>
                                        <input type="range" min="30" max="100" step="0.5" className="w-full accent-emerald-500 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700"
                                            value={simRates.usd} onChange={e => setSimRates(p => ({...p, usd: parseFloat(e.target.value)}))} />
                                    </div>

                                    <div>
                                        <div className="flex justify-between text-xs mb-1">
                                            <span>Gram Altın (TL)</span>
                                            <span className="text-yellow-500 font-bold">{simRates.goldGram.toFixed(0)}₺</span>
                                        </div>
                                        <input type="range" min="2000" max="10000" step="50" className="w-full accent-yellow-500 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700"
                                            value={simRates.goldGram} onChange={e => setSimRates(p => ({...p, goldGram: parseFloat(e.target.value)}))} />
                                    </div>
                                    
                                    <div>
                                        <div className="flex justify-between text-xs mb-1">
                                            <span>Bitcoin ($)</span>
                                            <span className="text-purple-500 font-bold">${simRates.btc.toLocaleString()}</span>
                                        </div>
                                        <input type="range" min="50000" max="500000" step="1000" className="w-full accent-purple-500 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700"
                                            value={simRates.btc} onChange={e => setSimRates(p => ({...p, btc: parseFloat(e.target.value)}))} />
                                    </div>
                                </div>
                            </div>

                            {/* Sonuç Kartı */}
                            <div className="flex-1 flex flex-col justify-center items-center bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-900 rounded-xl p-6 border border-white/10 relative overflow-hidden group">
                                <div className="absolute inset-0 bg-emerald-500/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                <div className="text-xs font-bold text-gray-500 uppercase mb-2">Tahmini Toplam Servet</div>
                                <div className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 to-blue-500 mb-4">
                                    <CountUp end={simulatedWealth} decimals={0} duration={0.5} separator="." />₺
                                </div>
                                
                                <div className="flex items-center gap-3 text-sm bg-white/50 dark:bg-black/20 px-4 py-2 rounded-full backdrop-blur-sm">
                                    <span className="text-gray-500">Fark:</span>
                                    <span className={`font-bold ${simulatedWealth >= totalWealth ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {simulatedWealth >= totalWealth ? '+' : ''}
                                        {new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(simulatedWealth - totalWealth)}₺
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}

                </div>
            </div>
        )}
      </main>
    </div>
    </>
  );
}