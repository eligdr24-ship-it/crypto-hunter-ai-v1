import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, Bell, Brain, Calendar, ChevronDown, Flame, Gauge, Home, RefreshCw, Search, ShieldAlert, Star, Target, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import './style.css';

const fmt = (n, d=2) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: d });
const money = (n) => `$${fmt(n, n < 1 ? 4 : 2)}`;
const clsAction = (a) => a === 'BUY' ? 'buy' : a === 'WATCH' ? 'watch' : 'wait';

function Spark({data=[], red=false}){
  const points = useMemo(()=>{
    if(!data.length) return '';
    const w=118,h=32,min=Math.min(...data),max=Math.max(...data),range=max-min || 1;
    return data.slice(-40).map((v,i)=>`${(i/39)*w},${h-((v-min)/range)*h}`).join(' ');
  },[data]);
  return <svg className="spark" viewBox="0 0 118 32"><polyline points={points} fill="none" stroke={red?'#ff4545':'#39e66c'} strokeWidth="2" strokeLinecap="round"/></svg>
}

function Sidebar(){
  const items = [['Dashboard',Home],['Opportunities',Flame],['Watchlist',Star],['Market Overview',Activity],['Liquidation Map',Gauge],['Alerts',Bell],['Portfolio',Wallet],['Risk Rules',ShieldAlert]];
  return <aside className="side"><div className="brand"><div className="logo">◎</div><b>CRYPTO HUNTER <span>AI</span></b></div><nav>{items.map(([t,I],i)=><div key={t} className={'nav '+(i===0?'active':'')}><I size={19}/><span>{t}</span></div>)}</nav><div className="plan"><b>V1 Live Data</b><p>Prices from CoinGecko + Binance public APIs.</p></div></aside>
}

function MarketCards({market, rows}){
  const btc = rows.find(r=>r.symbol==='BTC'); const eth = rows.find(r=>r.symbol==='ETH');
  const card = (title, value, sub, icon) => <div className="market-card"><div className="muted">{title}</div><div className="metric">{value}</div><div className="green">{sub}</div><div className="coin-icon">{icon}</div></div>;
  return <div className="market-grid">
    {card('BTC Trend', market.btcTrend > 55 ? 'Bullish' : 'Neutral', btc ? `${money(btc.price)} • ${btc.change24.toFixed(2)}%` : '', '₿')}
    {card('ETH Trend', market.ethTrend > 55 ? 'Bullish' : 'Neutral', eth ? `${money(eth.price)} • ${eth.change24.toFixed(2)}%` : '', 'Ξ')}
    {card('Fear & Greed', market.fear, market.fear > 70 ? 'Greed' : market.fear < 35 ? 'Fear' : 'Neutral', '◐')}
    {card('Buy Signals', market.opportunities, 'Quality dip setups', '🔥')}
  </div>
}

function Table({rows, setSelected, selected}){
  return <div className="panel table-panel"><div className="panel-title"><span>🔥 Top Opportunities Today</span><span className="link">View All</span></div><table><thead><tr><th>#</th><th>Coin</th><th>AI Score</th><th>Opportunity</th><th>Action</th><th>Price</th><th>24h</th><th>Chart</th></tr></thead><tbody>{rows.slice(0,10).map((r,i)=><tr key={r.symbol} onClick={()=>setSelected(r)} className={selected?.symbol===r.symbol?'selected':''}><td><span className="rank">{i+1}</span></td><td><div className="coin"><div className="avatar">{r.symbol[0]}</div><div><b>{r.symbol}</b><small>{r.name}</small></div></div></td><td><div className="score"><span>{r.score}</span></div></td><td><div className="bars">{[0,1,2,3,4].map(x=><i key={x} className={r.opportunity/20>x?'on':''}/>)}</div></td><td><button className={'action '+clsAction(r.action)}>{r.action}</button></td><td>{money(r.price)}</td><td className={r.change24<0?'red':'green'}>{r.change24.toFixed(2)}%</td><td><Spark data={r.sparkline} red={r.change24<0}/></td></tr>)}</tbody></table></div>
}

function Detail({coin}){
  if(!coin) return null;
  return <aside className="detail"><div className="detail-head"><div className="big-avatar">{coin.symbol[0]}</div><div><h2>{coin.symbol}</h2><p>{coin.name}</p></div><div className="ai"><small>AI SCORE</small><b>{coin.score}<span>/100</span></b></div></div>
    <div className="split"><div><small>ACTION</small><strong className={clsAction(coin.action)}>{coin.action}</strong></div><div><small>CONFIDENCE</small><strong>{Math.min(96, coin.score + 2)}%</strong></div></div>
    <div className="price-row"><div><small>CURRENT PRICE</small><b>{money(coin.price)}</b></div><div><small>24H CHANGE</small><b className={coin.change24<0?'red':'green'}>{coin.change24.toFixed(2)}%</b></div></div>
    <div className="levels"><div><small>BUY ZONE</small><b className="green">{coin.buyZone}</b></div><div><small>TAKE PROFIT 1</small><b>{coin.tp1Text}</b></div><div><small>STOP LOSS</small><b className="red">{coin.stopText}</b></div><div><small>TAKE PROFIT 2</small><b>{coin.tp2Text}</b></div><div><small>STRONG BUY</small><b>Below {money(coin.buyLow)}</b></div><div><small>TAKE PROFIT 3</small><b>{coin.tp3Text}</b></div></div>
    <div className="meter"><small>OPPORTUNITY METER</small><div><i style={{width:`${coin.score}%`}}/></div><b>{coin.score}%</b><p>{coin.score>85?'Excellent Opportunity':coin.score>70?'Good Watchlist Setup':'Wait for Better Entry'}</p></div>
    <div className="why"><h3>Why {coin.symbol}?</h3>{coin.reasons.map((r,i)=><p key={i}>✓ {r}</p>)}</div>
  </aside>
}

function Bottom({selected}){
  return <div className="bottom-grid"><div className="panel"><div className="panel-title">Liquidation Reset Proxy</div><div className="heat"><div className="heat-img"><span>Longs flushed</span><b>{selected?.liquidation || 0}%</b></div><div><p><b className="red">Risk Zone</b><br/>Below stop: {selected?.stopText}</p><p><b className="green">Upside Zone</b><br/>TP1–TP3: {selected?.tp1Text} / {selected?.tp3Text}</p></div></div></div><div className="panel"><div className="panel-title">Simple Rules</div><ul className="rules"><li>Only quality projects, no meme coins.</li><li>Prefer big 2–7 day drops with no broken fundamentals.</li><li>Do not chase big green candles.</li><li>BUY only when quality + fear + market trend align.</li></ul></div></div>
}

function App(){
  const [data,setData]=useState(null), [loading,setLoading]=useState(true), [selected,setSelected]=useState(null), [query,setQuery]=useState('');
  async function load(){ setLoading(true); const r=await fetch('/api/opportunities'); const j=await r.json(); setData(j); setSelected(j.rows?.[0]); setLoading(false); }
  useEffect(()=>{load()},[]);
  const rows = useMemo(()=> (data?.rows||[]).filter(r=>`${r.symbol} ${r.name}`.toLowerCase().includes(query.toLowerCase())),[data,query]);
  return <div className="app"><Sidebar/><main><header><div><h1>Dashboard</h1><p>Find high-quality crypto opportunities after fear-based pullbacks.</p></div><div className="top-actions"><div className="search"><Search size={16}/><input placeholder="Search coin" value={query} onChange={e=>setQuery(e.target.value)}/></div><button onClick={load}><RefreshCw size={16}/>Refresh</button></div></header>{loading?<div className="loading">Loading live market data...</div>:<><MarketCards market={data.market} rows={data.rows}/><Table rows={rows} setSelected={setSelected} selected={selected}/><Bottom selected={selected}/><div className="summary"><span>Updated: {new Date(data.updatedAt).toLocaleString()}</span><span>{data.rows.length} quality coins scanned</span><span>Not financial advice</span></div></>}</main><Detail coin={selected}/></div>
}

createRoot(document.getElementById('root')).render(<App/>);
