import React, { useState, useEffect, useMemo } from 'react';
import CountUp from 'react-countup';
import { 
  PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer 
} from 'recharts';
import { 
  Settings, Moon, Sun, X, TrendingUp, Wallet, Coins, Bitcoin, Trash2, PieChart as PieIcon, 
  RefreshCw, PlusCircle, Car, Home, Calculator, Building2, Banknote, TrendingDown, ArrowUpRight, ArrowDownRight
} from 'lucide-react';

// --- STİL (CSS) ---
const globalStyles = `
  input[type=number]::-webkit-inner-spin-button, 
  input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
  input[type=number] { -moz-appearance: textfield; }
  .custom-scrollbar::-webkit-scrollbar { width: 4px; }
  .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
  .custom-scrollbar::-webkit-scrollbar-thumb { background-color: rgba(156, 163, 175, 0.5); border-radius: 20px; }
`;

const COLORS = ['#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];

const INITIAL_ASSETS = {
  fiat: { usd: 0, eur: 0, gbp: 0 },
  gold: { gram: 0, quarter: 0, half: 0, full: 0, bracelet22k: 0 },
  crypto: [],
  custom: [] 
};

// --- YARDIMCI BİLEŞENLER ---
const AssetCard = ({ title, icon: Icon, children }) => (
  <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm mb-4">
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
      className="w-2/3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-2 text-right text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none font-mono text-sm transition-all"
      placeholder={placeholder}
      value={value === 0 ? '' : value}
      onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
    />
  </div>
);

export default function App() {
  const [assets, setAssets] = useState(() => JSON.parse(localStorage.getItem('bigsum_assets_v9')) || INITIAL_ASSETS);
  
  // Canlı Kurlar
  const [rates, setRates] = useState({ usd: 0, eur: 0, gbp: 0, goldGram: 0, crypto: {}, btcRaw: 0 });
  
  // Simülasyon
  const [activeTab, setActiveTab] = useState('chart'); 
  const [simRates, setSimRates] = useState({ usd: 0, goldGram: 0, btc: 0 }); 

  // Geçmiş Veri (24 Saatlik Değişim İçin)
  const [yesterdayWealth, setYesterdayWealth] = useState(0);

  const [allTickers, setAllTickers] = useState([]); 
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [currency, setCurrency] = useState('TRY');
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');
  const [lastUpdate, setLastUpdate] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [newAssetName, setNewAssetName] = useState('');
  const [newAssetValue, setNewAssetValue] = useState('');

  // --- KAYIT & TEMA ---
  useEffect(() => localStorage.setItem('bigsum_assets_v9', JSON.stringify(assets)), [assets]);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark'); else root.classList.remove('dark');
    localStorage.setItem('theme', theme);
  }, [theme]);

  // --- 24 SAATLİK DEĞİŞİM MANTIĞI ---
  useEffect(() => {
      const savedHistory = JSON.parse(localStorage.getItem('wealth_history')) || { date: '', value: 0 };
      const todayStr = new Date().toDateString();

      // Eğer kayıtlı tarih bugünden farklıysa, o değer "Dünün Değeri"dir.
      if (savedHistory.date !== todayStr) {
          // Bugünün değerini kaydetmek için toplam servet hesaplanmasını bekleyeceğiz
          // Ancak "Dünün değeri"ni state'e çekelim.
          // Eğer hiç kayıt yoksa 0 kalır.
          if(savedHistory.value > 0) setYesterdayWealth(savedHistory.value);
      } else {
          // Tarih aynıysa, demek ki gün içinde açtık. Saved value düne ait değil, bugüne ait olabilir.
          // Basitlik adına: Bir önceki günün kapanışını tutmak için ayrı bir "lastClose" tutmalıyız.
          // MVP çözümü: history_last_close tutalım.
          const lastClose = parseFloat(localStorage.getItem('wealth_last_close')) || 0;
          setYesterdayWealth(lastClose);
      }
  }, []);

  // --- VERİ MOTORU ---
  const fetchPrices = async () => {
    try {
      const res = await fetch('https://api.binance.com/api/v3/ticker/price');
      const data = await res.json();
      setAllTickers(data);

      const getPriceUSDT = (symbol) => {
        const item = data.find(i => i.symbol === symbol.toUpperCase() + 'USDT');
        return item ? parseFloat(item.price) : 0;
      };

      const usdtTry = parseFloat(data.find(i => i.symbol === 'USDTTRY')?.price || 0);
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

      const newRates = {
        usd: usdtTry,
        eur: getPriceUSDT('EUR') * usdtTry,
        gbp: getPriceUSDT('GBP') * usdtTry,
        goldGram: gramGoldTry,
        crypto: cryptoMap,
        btcRaw: getPriceUSDT('BTC') * usdtTry
      };

      setRates(newRates);
      
      // Simülasyon değerlerini SADECE İLK KEZ doldur (Kullanıcı değiştirince bozulmasın diye)
      setSimRates(prev => {
          if (prev.usd === 0 && usdtTry > 0) {
              return { usd: usdtTry, goldGram: gramGoldTry, btc: getPriceUSDT('BTC') };
          }
          return prev; 
      });

      setLastUpdate(new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second:'2-digit'}));

    } catch (e) { console.error("Veri hatası:", e); }
  };

  useEffect(() => {
    fetchPrices();
    const interval = setInterval(fetchPrices, 10000); // 10 saniyede bir (Binance limitini zorlamamak için)
    return () => clearInterval(interval);
  }, [assets.crypto]);

  // --- HESAPLAMA ---
  const calculateWealth = (currentRates, isSim = false) => {
      let total = 0;
      total += assets.fiat.usd * currentRates.usd;
      // Simülasyonda pariteleri sabit varsayıyoruz (Dolar artınca Euro da aynı oranda artar mantığı)
      const eurRate = isSim ? (currentRates.usd * 1.05) : currentRates.eur;
      const gbpRate = isSim ? (currentRates.usd * 1.26) : currentRates.gbp;
      
      total += assets.fiat.eur * eurRate;
      total += assets.fiat.gbp * gbpRate;

      const g = currentRates.goldGram;
      total += assets.gold.gram * g;
      total += assets.gold.quarter * (g * 1.63);
      total += assets.gold.half * (g * 3.26);
      total += assets.gold.full * (g * 6.52);
      total += assets.gold.bracelet22k * (g * 0.916);

      assets.crypto.forEach(coin => {
          let price = 0;
          if (isSim) {
             // BTC ise simüle edilen BTC fiyatını al
             if (coin.symbol === 'BTC') price = currentRates.btc * currentRates.usd;
             else {
                 // Altcoinler dolar bazında sabit kalır, kurla artar (Basit Simülasyon)
                 const originalUsd = rates.crypto[coin.symbol] / rates.usd;
                 price = originalUsd * currentRates.usd;
             }
          } else {
              price = currentRates.crypto[coin.symbol] || 0;
          }
          total += coin.amount * price;
      });

      assets.custom.forEach(item => total += item.value);
      return total;
  };

  const totalWealth = useMemo(() => calculateWealth(rates), [assets, rates]);
  const simulatedWealth = useMemo(() => calculateWealth({...simRates, crypto: {}}, true), [assets, simRates]);
  const wealthDiff = totalWealth - yesterdayWealth;
  
  // Gece Yarısı Kapanış Kaydı (Basit Mantık: Servet her değiştiğinde tarihi güncelle)
  useEffect(() => {
      if(totalWealth > 0) {
          const todayStr = new Date().toDateString();
          const stored = JSON.parse(localStorage.getItem('wealth_history')) || {};
          
          if (stored.date !== todayStr) {
              // Yeni gün! Dünü kaydet.
              localStorage.setItem('wealth_last_close', stored.value || totalWealth); // Dün yoksa bugünü baz al
              localStorage.setItem('wealth_history', JSON.stringify({ date: todayStr, value: totalWealth }));
          } else {
              // Gün içi güncelleme
              localStorage.setItem('wealth_history', JSON.stringify({ date: todayStr, value: totalWealth }));
          }
      }
  }, [totalWealth]);


  // --- FORMAT & PASTA ---
  const displayTotal = currency === 'TRY' ? totalWealth : (totalWealth / rates.usd);
  const formatMoney = (val) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(currency === 'TRY' ? val : val / rates.usd);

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

  // Arama & Ekleme Fonksiyonları
  const handleSearchChange = (e) => {
      const q = e.target.value.toUpperCase();
      setSearchQuery(q);
      if (q.length < 2) { setSuggestions([]); return; }
      const f = allTickers.filter(t => t.symbol.endsWith('USDT') && t.symbol.includes(q)).map(t => t.symbol.replace('USDT', '')).slice(0, 5);
      setSuggestions([...new Set(f)]);
  };
  const selectSuggestion = (s) => {
      if (!assets.crypto.find(c => c.symbol === s)) {
         setAssets(p => ({...p, crypto: [...p.crypto, { id: Date.now(), symbol: s, amount: 0 }]}));
         setTimeout(fetchPrices, 300);
      }
      setSearchQuery(''); setSuggestions([]);
  };
  const addCustomAsset = () => {
      if(newAssetName && newAssetValue) {
          setAssets(p => ({...p, custom: [...p.custom, { id: Date.now(), name: newAssetName, value: parseFloat(newAssetValue) }]}));
          setNewAssetName(''); setNewAssetValue('');
      }
  };
  const removeAsset = (type, id) => {
      if(type==='crypto') setAssets(p => ({...p, crypto: p.crypto.filter(c=>c.id!==id)}));
      if(type==='custom') setAssets(p => ({...p, custom: p.custom.filter(c=>c.id!==id)}));
  };

  return (
    <>
    <style>{globalStyles}</style>
    {/* MOBİL İÇİN H-SCREEN YERİNE MIN-H-SCREEN KULLANDIK (SCROLL SERBEST) */}
    <div className="min-h-screen w-full bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 font-sans flex flex-col transition-colors duration-300">
      
      {/* NAVBAR */}
      <nav className="sticky top-0 z-50 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-800">
        <div className="px-4 md:px-6 py-4 flex justify-between items-center">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-500 font-black text-xl md:text-2xl tracking-tighter">
                <TrendingUp size={24} />
                <span>BIGSUM.IO</span>
            </div>
            
            {/* Masaüstü Ticker */}
            <div className="hidden md:flex flex-1 mx-10 overflow-hidden relative h-8 items-center bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
                <div className="whitespace-nowrap animate-[marquee_25s_linear_infinite] flex gap-8 items-center px-4 text-xs font-mono font-bold text-gray-600 dark:text-gray-300">
                    <span className="text-emerald-500">CANLI:</span>
                    <span>USD: {rates.usd.toFixed(2)}</span>
                    <span>EUR: {rates.eur.toFixed(2)}</span>
                    <span>GR.ALTIN: {rates.goldGram.toFixed(0)}</span>
                    <span>BTC: {(rates.btcRaw / rates.usd).toFixed(0)}$</span>
                    <span className="text-gray-400">|</span>
                    <span>GÜNCEL: {lastUpdate}</span>
                </div>
            </div>

            <div className="flex gap-2">
                <button onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} className="p-2 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition">
                    {theme === 'dark' ? <Moon size={18} className="text-blue-400" /> : <Sun size={18} className="text-orange-400" />}
                </button>
                <button onClick={() => setSidebarOpen(true)} className="flex items-center gap-2 bg-gray-900 dark:bg-white text-white dark:text-black px-4 py-2 rounded-lg font-bold shadow hover:scale-105 transition text-sm">
                    <Settings size={16} />
                    <span>Ekle</span>
                </button>
            </div>
        </div>
        {/* Mobil Ticker */}
        <div className="md:hidden bg-gray-100 dark:bg-gray-800 py-1 px-4 text-[10px] font-mono font-bold flex justify-between text-gray-500 dark:text-gray-400 border-b dark:border-gray-700">
             <span>USD: <span className="text-black dark:text-white">{rates.usd.toFixed(2)}</span></span>
             <span>GA: <span className="text-black dark:text-white">{rates.goldGram.toFixed(0)}</span></span>
             <span>BTC: <span className="text-black dark:text-white">{(rates.btcRaw/rates.usd).toFixed(0)}$</span></span>
        </div>
      </nav>

      {/* SIDEBAR (VARLIK GİRİŞİ) */}
      <div className={`fixed inset-y-0 right-0 w-full md:w-[400px] bg-white dark:bg-gray-900 shadow-2xl z-[60] transform transition-transform duration-300 ${isSidebarOpen ? 'translate-x-0' : 'translate-x-full'} border-l border-gray-200 dark:border-gray-800 flex flex-col`}>
        <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center bg-gray-50 dark:bg-gray-900">
            <h2 className="font-bold text-lg">Varlık Yönetimi</h2>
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

          <AssetCard title="Kripto" icon={Bitcoin}>
             <div className="relative mb-3 z-20">
                 <div className="flex items-center bg-gray-100 dark:bg-gray-950 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2">
                     <input type="text" className="flex-1 bg-transparent text-xs outline-none uppercase font-bold" placeholder="Coin Ara (BTC, ETH)" value={searchQuery} onChange={handleSearchChange} />
                     <RefreshCw size={12} className={`text-gray-400 ${searchQuery ? 'animate-spin' : ''}`} />
                 </div>
                 {suggestions.length > 0 && (
                     <div className="absolute top-full left-0 w-full mt-1 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg shadow-xl overflow-hidden z-30">
                         {suggestions.map(s => (
                             <button key={s} onClick={() => selectSuggestion(s)} className="w-full text-left px-4 py-2 hover:bg-emerald-50 dark:hover:bg-gray-700 flex justify-between items-center group">
                                 <span className="font-bold text-sm">{s}</span>
                                 <PlusCircle size={14} className="text-emerald-500" />
                             </button>
                         ))}
                     </div>
                 )}
             </div>
             <div className="space-y-2">
               {assets.crypto.map(c => (
                 <div key={c.id} className="flex items-center gap-2 bg-gray-50 dark:bg-gray-900/50 p-2 rounded-lg border border-gray-100 dark:border-gray-800">
                   <div className="w-8 h-8 rounded bg-gray-200 dark:bg-gray-800 flex items-center justify-center font-bold text-[10px]">{c.symbol}</div>
                   <input type="number" className="flex-1 bg-transparent text-sm outline-none text-right font-mono font-bold" value={c.amount === 0 ? '' : c.amount} onChange={e => {
                         const val = parseFloat(e.target.value) || 0;
                         setAssets(prev => ({ ...prev, crypto: prev.crypto.map(x => x.id === c.id ? {...x, amount: val} : x) }));
                   }} />
                   <button onClick={() => removeAsset('crypto', c.id)} className="text-red-400 p-1"><Trash2 size={14} /></button>
                 </div>
               ))}
             </div>
          </AssetCard>

          <AssetCard title="Diğer (Ev, Araba)" icon={Home}>
              <div className="flex gap-2 mb-3">
                  <input type="text" placeholder="Örn: Arabam" className="flex-1 bg-gray-100 dark:bg-gray-950 border border-gray-200 dark:border-gray-700 rounded-lg px-2 text-xs" value={newAssetName} onChange={e => setNewAssetName(e.target.value)} />
                  <input type="number" placeholder="Değer (TL)" className="w-20 bg-gray-100 dark:bg-gray-950 border border-gray-200 dark:border-gray-700 rounded-lg px-2 text-xs" value={newAssetValue} onChange={e => setNewAssetValue(e.target.value)} />
                  <button onClick={addCustomAsset} className="bg-emerald-500 text-white rounded-lg px-2"><PlusCircle size={16}/></button>
              </div>
              <div className="space-y-2">
                  {assets.custom.map(item => (
                      <div key={item.id} className="flex justify-between items-center bg-gray-50 dark:bg-gray-900/50 p-2 rounded-lg border border-gray-100 dark:border-gray-800">
                          <span className="text-sm font-medium">{item.name}</span>
                          <div className="flex items-center gap-2">
                              <span className="text-sm font-bold font-mono">{new Intl.NumberFormat('tr-TR').format(item.value)}₺</span>
                              <button onClick={() => removeAsset('custom', item.id)} className="text-red-400"><Trash2 size={12}/></button>
                          </div>
                      </div>
                  ))}
              </div>
          </AssetCard>
        </div>
      </div>
      {isSidebarOpen && <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm" />}

      {/* ANA EKRAN İÇERİĞİ */}
      <main className="flex-1 flex flex-col items-center p-4 md:p-8 space-y-8 w-full max-w-6xl mx-auto">
        
        {/* DEVASA RAKAM & KAR ZARAR */}
        <div className="flex flex-col justify-center items-center w-full mt-4 md:mt-10">
            <div className="flex flex-col items-center">
                <div className="flex justify-center items-baseline gap-2 sm:gap-4">
                    <span className="text-3xl md:text-5xl text-gray-400 font-light translate-y-[-5px] md:translate-y-[-15px]">
                        {currency === 'USD' ? '$' : '₺'}
                    </span>
                    <h1 className="text-[13vw] md:text-[8rem] font-black text-gray-900 dark:text-white tracking-tighter leading-none select-none drop-shadow-2xl font-mono">
                        <CountUp end={displayTotal} decimals={0} duration={0.8} separator="." preserveValue={true} />
                    </h1>
                </div>

                {/* 24 SAATLİK DEĞİŞİM (MOBİLDE KÜÇÜK, DESKTOPTA NORMAL) */}
                {totalWealth > 0 && yesterdayWealth > 0 && (
                    <div className={`mt-2 flex items-center gap-2 px-3 py-1 rounded-full text-xs md:text-sm font-bold ${wealthDiff >= 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                        {wealthDiff >= 0 ? <ArrowUpRight size={16}/> : <ArrowDownRight size={16}/>}
                        <span>24S Değişim: {wealthDiff > 0 ? '+' : ''}{formatMoney(Math.abs(wealthDiff))}</span>
                    </div>
                )}
            </div>

            <button 
                onClick={() => setCurrency(c => c === 'TRY' ? 'USD' : 'TRY')}
                className="mt-6 md:mt-10 px-6 py-2 bg-gray-100 dark:bg-gray-800 rounded-full font-bold text-[10px] md:text-xs hover:bg-gray-200 dark:hover:bg-gray-700 transition-all border border-gray-200 dark:border-gray-700 shadow"
            >
                {currency === 'TRY' ? 'USD GÖRÜNÜMÜNE GEÇ' : 'TRY GÖRÜNÜMÜNE GEÇ'}
            </button>
        </div>

        {/* ALT PANEL (MOBİLDE SCROLL EDİLEBİLİR, DESKTOPTA TABLI) */}
        {totalWealth > 0 && (
            <div className="w-full bg-white dark:bg-gray-900/80 backdrop-blur-xl rounded-2xl md:rounded-[2rem] border border-gray-200 dark:border-gray-800 shadow-xl overflow-hidden mb-10">
                
                {/* TABS (MOBİL UYUMLU) */}
                <div className="flex border-b border-gray-100 dark:border-gray-800">
                    <button onClick={() => setActiveTab('chart')} className={`flex-1 py-3 md:py-4 text-[10px] md:text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 ${activeTab === 'chart' ? 'text-emerald-500 bg-gray-50 dark:bg-gray-800/50 border-b-2 border-emerald-500' : 'text-gray-400'}`}>
                        <PieIcon size={16} /> <span className="hidden sm:inline">Varlık</span> Dağılımı
                    </button>
                    <button onClick={() => setActiveTab('simulation')} className={`flex-1 py-3 md:py-4 text-[10px] md:text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 ${activeTab === 'simulation' ? 'text-purple-500 bg-gray-50 dark:bg-gray-800/50 border-b-2 border-purple-500' : 'text-gray-400'}`}>
                        <Calculator size={16} /> Simülasyon
                    </button>
                </div>

                <div className="p-4 md:p-8">
                    {/* GRAFİK TABI */}
                    {activeTab === 'chart' && (
                        <div className="flex flex-col md:flex-row items-center gap-6 md:gap-10">
                            {/* Mobilde pasta küçültüldü */}
                            <div className="h-48 md:h-72 aspect-square relative flex-shrink-0">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={pieData} cx="50%" cy="50%" innerRadius="60%" outerRadius="80%" paddingAngle={5} dataKey="value" stroke="none">
                                            {pieData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                                        </Pie>
                                        <RechartsTooltip contentStyle={{ backgroundColor: '#1f2937', borderRadius: '8px', border: 'none', fontSize: '12px' }} itemStyle={{ color: '#fff' }} formatter={(val) => formatMoney(val)} />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20 text-gray-400 dark:text-gray-500"><PieIcon size={48} /></div>
                            </div>

                            {/* Liste (Mobilde aşağıya sığar) */}
                            <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {pieData.map((item, index) => (
                                    <div key={index} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700/50">
                                        <div className="flex items-center gap-3">
                                            <div className="w-2 h-8 rounded-full" style={{ backgroundColor: item.color }} />
                                            <div>
                                                <div className="text-[10px] text-gray-500 dark:text-gray-400 font-bold uppercase">{item.name}</div>
                                                <div className="text-sm md:text-base font-bold dark:text-white">{formatMoney(item.value)}</div>
                                            </div>
                                        </div>
                                        <span className="text-[10px] font-bold bg-white dark:bg-gray-700 px-2 py-1 rounded text-gray-500 dark:text-gray-300">
                                            %{((item.value / totalWealth) * 100).toFixed(1)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* SİMÜLASYON TABI */}
                    {activeTab === 'simulation' && (
                        <div className="flex flex-col gap-6">
                            <div className="p-4 bg-purple-50 dark:bg-purple-900/10 rounded-lg border border-purple-100 dark:border-purple-800/30 text-center text-xs text-purple-600 dark:text-purple-300 mb-2">
                                *Sliderları oynatın. Canlı piyasa verisinden etkilenmez, sabit kalır.
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-6">
                                    <div>
                                        <div className="flex justify-between text-xs mb-2">
                                            <span>Dolar ($)</span> <span className="font-bold text-emerald-500">{simRates.usd}₺</span>
                                        </div>
                                        <input type="range" min="30" max="100" step="0.5" className="w-full accent-emerald-500" value={simRates.usd} onChange={e => setSimRates(p => ({...p, usd: parseFloat(e.target.value)}))} />
                                    </div>
                                    <div>
                                        <div className="flex justify-between text-xs mb-2">
                                            <span>Gram Altın</span> <span className="font-bold text-yellow-500">{simRates.goldGram.toFixed(0)}₺</span>
                                        </div>
                                        <input type="range" min="2000" max="10000" step="50" className="w-full accent-yellow-500" value={simRates.goldGram} onChange={e => setSimRates(p => ({...p, goldGram: parseFloat(e.target.value)}))} />
                                    </div>
                                    <div>
                                        <div className="flex justify-between text-xs mb-2">
                                            <span>Bitcoin ($)</span> <span className="font-bold text-purple-500">${simRates.btc.toLocaleString()}</span>
                                        </div>
                                        <input type="range" min="50000" max="500000" step="1000" className="w-full accent-purple-500" value={simRates.btc} onChange={e => setSimRates(p => ({...p, btc: parseFloat(e.target.value)}))} />
                                    </div>
                                </div>

                                <div className="flex flex-col justify-center items-center bg-gray-100 dark:bg-gray-800 rounded-xl p-6 text-center">
                                    <div className="text-xs text-gray-500 uppercase mb-2">Simülasyon Sonucu</div>
                                    <div className="text-3xl md:text-4xl font-black mb-2 text-gray-900 dark:text-white">
                                        {new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(simulatedWealth)}₺
                                    </div>
                                    <div className={`text-sm font-bold ${simulatedWealth >= totalWealth ? 'text-emerald-500' : 'text-red-500'}`}>
                                        Fark: {simulatedWealth >= totalWealth ? '+' : ''}
                                        {new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(simulatedWealth - totalWealth)}₺
                                    </div>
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