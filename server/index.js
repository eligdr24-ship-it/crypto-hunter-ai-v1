import express from 'express';
import cors from 'cors';
import axios from 'axios';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();
const app = express();
const PORT = process.env.PORT || 10000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors());
app.use(express.json());

const coins = [
  { id:'bitcoin', symbol:'BTC', name:'Bitcoin', quality:98, sector:'Store of Value', binance:'BTCUSDT' },
  { id:'ethereum', symbol:'ETH', name:'Ethereum', quality:96, sector:'Layer 1', binance:'ETHUSDT' },
  { id:'solana', symbol:'SOL', name:'Solana', quality:94, sector:'Layer 1', binance:'SOLUSDT' },
  { id:'sui', symbol:'SUI', name:'Sui', quality:88, sector:'Layer 1', binance:'SUIUSDT' },
  { id:'avalanche-2', symbol:'AVAX', name:'Avalanche', quality:84, sector:'Layer 1', binance:'AVAXUSDT' },
  { id:'aptos', symbol:'APT', name:'Aptos', quality:82, sector:'Layer 1', binance:'APTUSDT' },
  { id:'bittensor', symbol:'TAO', name:'Bittensor', quality:90, sector:'AI', binance:'TAOUSDT' },
  { id:'render-token', symbol:'RENDER', name:'Render', quality:86, sector:'AI', binance:'RENDERUSDT' },
  { id:'artificial-superintelligence-alliance', symbol:'FET', name:'Fetch.ai', quality:82, sector:'AI', binance:'FETUSDT' },
  { id:'near', symbol:'NEAR', name:'Near', quality:86, sector:'AI / L1', binance:'NEARUSDT' },
  { id:'chainlink', symbol:'LINK', name:'Chainlink', quality:92, sector:'Infrastructure', binance:'LINKUSDT' },
  { id:'celestia', symbol:'TIA', name:'Celestia', quality:84, sector:'Infrastructure', binance:'TIAUSDT' },
  { id:'arbitrum', symbol:'ARB', name:'Arbitrum', quality:82, sector:'Infrastructure', binance:'ARBUSDT' },
  { id:'optimism', symbol:'OP', name:'Optimism', quality:81, sector:'Infrastructure', binance:'OPUSDT' },
  { id:'aave', symbol:'AAVE', name:'Aave', quality:89, sector:'DeFi', binance:'AAVEUSDT' },
  { id:'ethena', symbol:'ENA', name:'Ethena', quality:79, sector:'DeFi', binance:'ENAUSDT' },
  { id:'uniswap', symbol:'UNI', name:'Uniswap', quality:86, sector:'DeFi', binance:'UNIUSDT' }
];

let cache = { data:null, ts:0 };
const TTL = 60_000;

function clamp(n,min,max){ return Math.max(min, Math.min(max,n)); }
function round(n, d=2){ return Number(n || 0).toLocaleString('en-US',{maximumFractionDigits:d}); }

async function getKlines(symbol){
  try{
    const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=1d&limit=35`;
    const { data } = await axios.get(url,{timeout:8000});
    return data.map(k=>({ close: Number(k[4]), volume: Number(k[5]) }));
  }catch(e){ return []; }
}

function calcTechnical(price, klines, change24, change7){
  const closes = klines.map(k=>k.close).filter(Boolean);
  if(closes.length < 10) return { trend:50, dropScore: Math.max(0, Math.abs(Math.min(change24||0,0))*4), volatility:0 };
  const ma7 = closes.slice(-7).reduce((a,b)=>a+b,0)/7;
  const ma30 = closes.slice(-30).reduce((a,b)=>a+b,0)/Math.min(30, closes.length);
  const high30 = Math.max(...closes.slice(-30));
  const drawdown = ((price - high30) / high30) * 100;
  const trend = clamp(50 + (ma7 > ma30 ? 18 : -12) + (price > ma7 ? 10 : -8), 0, 100);
  const dropScore = clamp(Math.abs(Math.min(change24||0,0))*3.2 + Math.abs(Math.min(change7||0,0))*1.7 + Math.abs(Math.min(drawdown,0))*1.1, 0, 100);
  const returns = closes.slice(1).map((c,i)=>(c-closes[i])/closes[i]);
  const avg = returns.reduce((a,b)=>a+b,0)/returns.length;
  const vol = Math.sqrt(returns.reduce((a,b)=>a+(b-avg)**2,0)/returns.length)*100;
  return { trend, dropScore, drawdown, volatility:vol };
}

function scoreCoin(c, m, tech, btcTrend, fear){
  const qualityScore = c.quality;
  const opportunity = tech.dropScore;
  // Liquidation proxy until paid liquidation API: big down move + high volume + funding reset style score
  const volumeBoost = m.total_volume && m.market_cap ? clamp((m.total_volume / m.market_cap) * 350, 0, 35) : 10;
  const liquidation = clamp((Math.abs(Math.min(m.price_change_percentage_24h || 0, 0)) * 4) + volumeBoost, 0, 100);
  const market = clamp((btcTrend * 0.7) + ((fear || 50) * 0.3), 0, 100);
  const score = clamp(qualityScore*.40 + opportunity*.30 + liquidation*.20 + market*.10, 0, 100);
  let action = 'WAIT';
  if(score >= 82 && qualityScore >= 82 && opportunity >= 45 && market >= 45) action = 'BUY';
  else if(score >= 68 && qualityScore >= 80) action = 'WATCH';
  if((m.price_change_percentage_24h || 0) > 10) action = 'WAIT';
  const price = m.current_price;
  const volPct = clamp(tech.volatility || 5, 3, 18) / 100;
  const buyLow = price * (1 - volPct*0.45);
  const buyHigh = price * (1 + volPct*0.25);
  const stop = price * (1 - volPct*1.35);
  const tp1 = price * (1 + volPct*1.25);
  const tp2 = price * (1 + volPct*2.4);
  const tp3 = price * (1 + volPct*4.0);
  return { score: Math.round(score), action, opportunity: Math.round(opportunity), liquidation: Math.round(liquidation), market: Math.round(market), buyLow, buyHigh, stop, tp1, tp2, tp3 };
}

async function buildData(){
  if(cache.data && Date.now() - cache.ts < TTL) return cache.data;
  const ids = coins.map(c=>c.id).join(',');
  const cgUrl = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids}&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=24h,7d`;
  const [cgRes, fearRes] = await Promise.allSettled([
    axios.get(cgUrl,{timeout:12000}),
    axios.get('https://api.alternative.me/fng/?limit=1',{timeout:8000})
  ]);
  const marketRows = cgRes.status === 'fulfilled' ? cgRes.value.data : [];
  const fear = fearRes.status === 'fulfilled' ? Number(fearRes.value.data?.data?.[0]?.value || 50) : 50;
  const btcCoin = coins.find(c=>c.symbol==='BTC');
  const btcMarket = marketRows.find(m=>m.id==='bitcoin') || {};
  const btcK = await getKlines(btcCoin.binance);
  const btcTech = calcTechnical(btcMarket.current_price || 0, btcK, btcMarket.price_change_percentage_24h, btcMarket.price_change_percentage_7d_in_currency);
  const btcTrend = btcTech.trend;
  const rows = [];
  for(const c of coins){
    const m = marketRows.find(x=>x.id===c.id);
    if(!m) continue;
    const k = await getKlines(c.binance);
    const tech = calcTechnical(m.current_price, k, m.price_change_percentage_24h, m.price_change_percentage_7d_in_currency);
    const s = scoreCoin(c,m,tech,btcTrend,fear);
    rows.push({
      ...c,
      price:m.current_price,
      marketCap:m.market_cap,
      volume:m.total_volume,
      change24:m.price_change_percentage_24h || 0,
      change7:m.price_change_percentage_7d_in_currency || 0,
      sparkline:m.sparkline_in_7d?.price || [],
      trend:Math.round(tech.trend),
      drawdown:tech.drawdown || 0,
      ...s,
      buyZone:`$${round(s.buyLow,4)} - $${round(s.buyHigh,4)}`,
      stopText:`$${round(s.stop,4)}`,
      tp1Text:`$${round(s.tp1,4)}`,
      tp2Text:`$${round(s.tp2,4)}`,
      tp3Text:`$${round(s.tp3,4)}`,
      reasons:[
        `${Math.abs(m.price_change_percentage_24h||0).toFixed(1)}% 24h move`,
        tech.dropScore > 45 ? 'Sharp discount / fear setup' : 'Waiting for better discount',
        s.liquidation > 55 ? 'Liquidation-reset proxy is strong' : 'Liquidation-reset proxy is moderate',
        btcTrend > 55 ? 'BTC trend supportive' : 'BTC trend not ideal',
        'Quality project universe only'
      ]
    });
  }
  rows.sort((a,b)=>b.score-a.score);
  const result = {
    updatedAt:new Date().toISOString(),
    market:{ fear, btcTrend:Math.round(btcTrend), ethTrend: rows.find(r=>r.symbol==='ETH')?.trend || 50, opportunities: rows.filter(r=>r.action==='BUY').length },
    rows
  };
  cache = { data:result, ts:Date.now() };
  return result;
}

app.get('/api/opportunities', async (req,res)=>{
  try{ res.json(await buildData()); }
  catch(e){ res.status(500).json({error:'Failed to load market data', details:e.message}); }
});

app.get('/api/health', (req,res)=>res.json({ok:true}));

const clientPath = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientPath));
app.get('*', (req,res)=>res.sendFile(path.join(clientPath,'index.html')));

app.listen(PORT, ()=> console.log(`Crypto Hunter AI running on ${PORT}`));
