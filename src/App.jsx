import React, { useState, useMemo, useEffect } from 'react';

// 16 investment windows mapped to real 2008 week numbers.
// 13 are historical event weeks; 3 are structural checkpoints (open / mid-year / year-end).
const WINDOW_WEEKS = [1, 3, 8, 9, 16, 23, 32, 36, 37, 38, 40, 42, 44, 48, 50, 52];
const TOTAL_WINDOWS = WINDOW_WEEKS.length;

// Full 52-week price series (kept so windowed prices reflect real cumulative moves between windows).
const FULL_PRICES = {
  AAPL: [200.94,195.28,201.77,203.97,214.49,216.65,222.96,213.64,202.89,181.81,168.61,156.06,135.36,143.34,154.46,159.79,162.47,173.22,182.44,178.61,185.13,179.96,171.81,165.9,176.08,169.29,166.98,167.63,177.33,175.01,178.13,177.81,161.41,151.87,131.87,119.43,107.42,103.18,102.19,97.53,96.03,89.39,88.29,89.07,88.13,89.49,89.04,90.57,91.86,89.15,88.19,86.21],
  GS: [197.2,197.91,187.36,179.74,168.05,166.55,153.97,148.92,158.52,159.33,162.55,167.84,173.5,174.2,169.92,169.2,173.51,174.36,175.09,184.32,185.0,180.24,185.35,183.84,186.4,178.31,173.14,169.88,170.0,163.88,163.95,163.82,153.67,146.69,148.09,138.48,129.74,118.68,108.4,100.76,89.54,75.65,62.32,51.63,57.67,60.1,65.81,69.47,66.98,70.93,71.77,72.16],
  LEH: [61.4,59.95,52.43,50.26,44.7,40.32,37.62,33.27,33.75,35.82,35.78,37.78,41.5,39.54,38.7,38.61,35.82,36.68,35.72,35.99,32.83,33.7,30.2,29.25,28.97,27.89,25.69,24.24,24.49,22.04,21.41,20.19,16.89,14.09,11.02,8.28,0.1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  AIG: [56.92,56.77,52.6,52.16,50.38,50.48,48.27,44.15,46.0,45.79,49.58,50.45,49.19,49.64,48.6,45.96,47.33,45.59,45.54,43.75,41.02,41.23,39.34,41.37,38.89,36.44,32.74,29.9,29.62,27.45,23.45,21.98,17.77,15.11,11.44,7.37,3.99,1.51,1.96,2.57,2.37,2.2,2.13,2.04,2.03,2.12,2.31,2.33,2.16,2.05,1.87,1.76],
  C: [29.21,28.86,27.48,26.68,25.68,25.77,24.39,24.58,23.7,21.82,21.26,21.01,19.66,19.38,20.15,19.53,19.24,19.42,19.26,18.38,18.1,18.28,18.1,17.96,17.99,17.68,17.75,16.59,16.65,16.34,16.6,15.76,14.72,13.96,12.94,11.84,10.83,11.97,12.29,13.28,10.71,8.12,6.2,3.77,4.52,5.23,5.92,6.37,6.61,6.63,6.84,6.81],
  BSC: [91.35,88.97,81.37,77.02,73.08,66.36,61.32,30.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0,2.0],
};

const TICKERS = ['AAPL','GS','LEH','AIG','C','BSC'];
const PRICES = {};
for (const t of TICKERS) {
  PRICES[t] = WINDOW_WEEKS.map(w => FULL_PRICES[t][w-1]);
}

// Delisting expressed in window-index terms (1-based window number at which the stock is gone).
const DELISTED_AFTER_WINDOW = { LEH: 9, BSC: 3 }; // window 9 = week37 (Lehman), window 3 = week9 (Bear Stearns deal)

const TICKER_NAMES = {AAPL:'Apple', GS:'Goldman Sachs', LEH:'Lehman Brothers', AIG:'AIG', C:'Citigroup', BSC:'Bear Stearns'};
const START_CASH = 100000;
const MAINTENANCE_MARGIN = 0.25;

const AI_PROFILES = [
  {id:'ai1', name:'Steady Sam', style:'conservative', color:'#378ADD'},
  {id:'ai2', name:'Leverage Larry', style:'aggressive', color:'#E24B4A'},
  {id:'ai3', name:'Contrarian Cathy', style:'contrarian', color:'#1D9E75'},
];

// Each window: label, optional historical headline, and a bite-size finance concept tied to it.
const WINDOW_INFO = [
  { week:1,  label:'Jan 2008 · Opening Bell', headline:null,
    concept:{ term:'Long vs. Short', text:'Going long means you profit when a price rises. Going short means you borrow and sell first, profiting when the price falls instead.' } },
  { week:3,  label:'Late Jan · Week 3', headline:'Fed makes emergency 75bp rate cut',
    detail:'In response to the spreading subprime crisis, the Federal Reserve makes a rare, aggressive emergency rate cut. Markets show early signs of panic.',
    concept:{ term:'Interest Rates', text:'When the Fed cuts rates, borrowing gets cheaper, which usually pushes stock prices up — but it also signals the Fed thinks the economy is in trouble.' } },
  { week:8,  label:'March · Week 8', headline:'Bear Stearns on the brink of collapse!',
    detail:"Wall Street's fifth-largest investment bank faces a liquidity crisis. Its stock plunges more than 90% in a single week.",
    concept:{ term:'Liquidity Crisis', text:"A firm can look solvent on paper but still collapse if it can't get short-term cash to meet its obligations. That's what killed Bear Stearns." } },
  { week:9,  label:'March · Week 9', headline:'JPMorgan buys Bear Stearns for $2/share',
    detail:'BSC is acquired at a fire-sale price, one of the most humiliating deals in Wall Street history. The stock is delisted and can no longer be traded.',
    concept:{ term:'Leverage', text:'Bear Stearns was leveraged over 30-to-1. A small drop in asset value was enough to wipe out its entire equity cushion.' } },
  { week:16, label:'Mid-Year Check · Week 16', headline:null,
    concept:{ term:'Margin Call', text:"If your losses eat too far into your collateral, your broker force-closes your position — before you can lose more than you put in." } },
  { week:23, label:'June · Week 23', headline:'Oil prices break $147 a barrel',
    detail:'Energy prices hit an all-time high, and fears of stagflation begin to erode market confidence.',
    concept:{ term:'Diversification', text:'Holding many uncorrelated assets reduces the odds that a single shock — like an oil spike — wipes out your whole portfolio.' } },
  { week:32, label:'September · Week 32', headline:'Fannie Mae and Freddie Mac placed into conservatorship',
    detail:'The two mortgage giants are insolvent. The federal government steps in to take control.',
    concept:{ term:'Systemic Risk', text:"Some institutions are so interconnected that their failure threatens the entire financial system — not just their own shareholders." } },
  { week:36, label:'September · Week 36', headline:'Lehman Brothers rumors intensify',
    detail:'The 158-year-old firm reports massive losses and a failed capital raise. Emergency talks to arrange a rescue collapse.',
    concept:{ term:'Credit Rating', text:"A falling credit rating raises a company's borrowing costs, and can trigger a death spiral of panic selling." } },
  { week:37, label:'September · Week 37', headline:'Lehman Brothers files for bankruptcy — Wall Street shakes',
    detail:'The largest bankruptcy filing in U.S. history. LEH stock is wiped out and delisted. The Fed extends an $85 billion emergency loan to AIG, and Merrill Lynch is hastily acquired by Bank of America.',
    concept:{ term:'Bankruptcy & Shareholders', text:'In a bankruptcy, common shareholders are paid last, after bondholders and creditors. Often, they get nothing at all.' } },
  { week:38, label:'September · Week 38', headline:'Merrill Lynch acquired, AIG hangs by a thread',
    detail:'AIG teeters on collapse due to massive credit default swap exposure, kept alive only by emergency government lending.',
    concept:{ term:'Credit Default Swap (CDS)', text:"A CDS works like insurance against a bond defaulting. AIG sold so much of it that it couldn't pay out when defaults spiked all at once." } },
  { week:40, label:'October · Week 40', headline:'Congress passes $700 billion TARP bailout',
    detail:'Morgan Stanley and Goldman Sachs both convert to bank holding companies to survive the crisis.',
    concept:{ term:'Bailout', text:"Governments sometimes intervene to stop one company's collapse from dragging down the broader economy — using taxpayer money to do it." } },
  { week:42, label:'October · Week 42', headline:'Global stock markets suffer historic crash',
    detail:'The Dow drops over 18% in a single week, its worst weekly performance since 1933, as the VIX fear index spikes to record highs.',
    concept:{ term:'Volatility (VIX)', text:'The VIX index measures how much investors expect prices to swing. It spikes hard during panics and crashes.' } },
  { week:44, label:'November · Week 44', headline:'Citigroup on the edge of nationalization',
    detail:'Citigroup shares crash more than 60%. The U.S. government injects emergency capital to avert a full takeover.',
    concept:{ term:'Nationalization', text:'When a government takes a controlling stake in a failing company to prevent collapse, existing shareholders are often diluted or wiped out.' } },
  { week:48, label:'December · Week 48', headline:"Madoff's record-breaking Ponzi scheme exposed",
    detail:'A $50 billion Ponzi scheme is uncovered, further shaking investor confidence.',
    concept:{ term:'Ponzi Scheme', text:"Old investors get paid with new investors' money instead of real returns. It only survives as long as new money keeps flowing in." } },
  { week:50, label:'December · Week 50', headline:'Fed cuts rates to near zero',
    detail:'The federal funds rate falls to 0-0.25%, an all-time low, as markets begin to show signs of stabilizing.',
    concept:{ term:'Zero Interest Rate Policy (ZIRP)', text:'Cutting rates to nearly zero is meant to encourage borrowing and spending during a severe downturn.' } },
  { week:52, label:'Dec 2008 · Year-End Settlement', headline:null,
    concept:{ term:'Risk-Adjusted Return', text:"The highest raw return isn't always 'the best' one. Someone who barely survived a 5x leverage bet took far more risk than someone with steady, boring 20% gains." } },
];

// Title/rank tiers based on % return, used to make the leaderboard more than just numbers.
const TIERS = [
  { min: -999, max: -50, title: 'Wiped Out',            emoji: '💀' },
  { min: -50,  max: -20, title: 'Rookie Bagholder',     emoji: '🩹' },
  { min: -20,  max: -5,  title: 'Market Newbie',        emoji: '🐣' },
  { min: -5,   max: 5,   title: 'Steady Hand',          emoji: '🙂' },
  { min: 5,    max: 20,  title: 'Sharp Trader',         emoji: '📈' },
  { min: 20,   max: 50,  title: 'Street Shark',         emoji: '🦈' },
  { min: 50,   max: 100, title: 'Crisis Profiteer',     emoji: '🐺' },
  { min: 100,  max: 999999, title: 'Wolf of Wall Street', emoji: '👑' },
];
function tierFor(returnPct) {
  return TIERS.find(t => returnPct >= t.min && returnPct < t.max) || TIERS[3];
}

function fmt(n) {
  if (n === null || n === undefined || isNaN(n)) return '$0';
  const r = Math.round(n);
  return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString();
}
function pctStr(n) {
  const r = Math.round(n * 10) / 10;
  return (r >= 0 ? '+' : '') + r + '%';
}

function makePlayer(id, name, isHuman, color) {
  return { id, name, isHuman, color, cash: START_CASH, positions: {}, busted: false, bustedWindow: null };
}

function positionValue(pos, price) {
  if (!pos) return 0;
  if (pos.side === 'long') return pos.qty * price;
  return pos.qty * (2 * pos.entryPrice - price);
}

function equity(player, windowPrices) {
  let val = player.cash;
  for (const t of TICKERS) {
    const pos = player.positions[t];
    if (pos) val += positionValue(pos, windowPrices[t]);
  }
  return val;
}

function marginUsed(player) {
  let m = 0;
  for (const t of TICKERS) { const pos = player.positions[t]; if (pos) m += pos.margin; }
  return m;
}

function aiDecide(player, windowIdx, windowPrices, profile) {
  const actions = [];
  const freeCash = player.cash;
  if (freeCash < 2000) return actions;
  const rand = Math.random();

  if (profile.style === 'conservative') {
    if (rand < 0.4 && freeCash > 15000) {
      const candidates = TICKERS.filter(t => windowPrices[t] > 5 && !player.positions[t]);
      if (candidates.length) {
        const t = candidates[Math.floor(Math.random()*candidates.length)];
        actions.push({type:'buy', ticker:t, amount: Math.min(freeCash*0.2, 15000), leverage:1});
      }
    }
    for (const t of TICKERS) {
      if (player.positions[t] && Math.random() < 0.18) actions.push({type:'close', ticker:t});
    }
  } else if (profile.style === 'aggressive') {
    if (rand < 0.55 && freeCash > 3000) {
      const candidates = TICKERS.filter(t => windowPrices[t] > 1);
      if (candidates.length) {
        const t = candidates[Math.floor(Math.random()*candidates.length)];
        const lev = [3,4,5][Math.floor(Math.random()*3)];
        const side = Math.random() < 0.75 ? 'buy' : 'short';
        actions.push({type: side, ticker:t, amount: Math.min(freeCash*0.5, 25000), leverage: lev});
      }
    }
  } else if (profile.style === 'contrarian') {
    const crashed = TICKERS.filter(t => {
      if (windowIdx < 2) return false;
      const now = windowPrices[t];
      const past = PRICES[t][Math.max(0, windowIdx-2)];
      return past > 0 && now < past*0.7 && now > 0.5;
    });
    if (crashed.length && rand < 0.65 && freeCash > 5000) {
      const t = crashed[Math.floor(Math.random()*crashed.length)];
      actions.push({type:'buy', ticker:t, amount: Math.min(freeCash*0.35, 20000), leverage:2});
    }
    for (const t of TICKERS) {
      const pos = player.positions[t];
      if (pos) {
        const gain = (positionValue(pos, windowPrices[t]) - pos.margin) / pos.margin;
        if (gain > 0.4 && Math.random() < 0.4) actions.push({type:'close', ticker:t});
      }
    }
  }
  return actions;
}

function applyAction(player, action, price) {
  const { type, ticker, amount, leverage } = action;
  if (price <= 0) return player;
  const next = { ...player, positions: { ...player.positions } };
  if (type === 'close') {
    const pos = next.positions[ticker];
    if (!pos) return next;
    next.cash += positionValue(pos, price);
    delete next.positions[ticker];
    return next;
  }
  if (type === 'buy' || type === 'short') {
    const lev = Math.max(1, Math.min(5, leverage || 1));
    const spend = Math.min(amount, next.cash);
    if (spend < 100) return next;
    const qty = (spend * lev) / price;
    next.cash -= spend;
    next.positions[ticker] = { side: type === 'buy' ? 'long' : 'short', qty, entryPrice: price, margin: spend, leverage: lev };
    return next;
  }
  return next;
}

function settleWindow(player, windowPrices, windowIdx, onNote) {
  let p = { ...player, positions: { ...player.positions } };
  for (const t of TICKERS) {
    const pos = p.positions[t];
    if (!pos) continue;
    const price = windowPrices[t];
    if (DELISTED_AFTER_WINDOW[t] && windowIdx === DELISTED_AFTER_WINDOW[t]) {
      const val = Math.max(0, positionValue(pos, price));
      p.cash += val;
      delete p.positions[t];
      if (onNote) onNote(`${TICKER_NAMES[t]} was delisted — position force-closed, recovered ${fmt(val)}`);
      continue;
    }
    const val = positionValue(pos, price);
    const lossRatio = (pos.margin - val) / pos.margin;
    if (lossRatio >= (1 - MAINTENANCE_MARGIN)) {
      const recovered = Math.max(0, val);
      p.cash += recovered;
      delete p.positions[t];
      if (onNote) onNote(`${TICKER_NAMES[t]} hit a margin call — position force-closed, recovered ${fmt(recovered)}`);
    }
  }
  const eq = equity(p, windowPrices);
  if (eq <= 0 && !p.busted) {
    p.busted = true; p.bustedWindow = windowIdx; p.cash = 0; p.positions = {};
  }
  return p;
}

export default function App() {
  const [phase, setPhase] = useState('intro');
  const [windowIdx, setWindowIdx] = useState(1); // 1-based, 1..TOTAL_WINDOWS
  const [players, setPlayers] = useState(() => {
    const human = makePlayer('human', 'You', true, '#D85A30');
    const ais = AI_PROFILES.map(p => makePlayer(p.id, p.name, false, p.color));
    return [human, ...ais];
  });
  const [pendingOrder, setPendingOrder] = useState({ ticker:'AAPL', side:'buy', amount:5000, leverage:1 });
  const [log, setLog] = useState([]);
  const [showInfo, setShowInfo] = useState(true);

  const pricesForWindow = (w) => {
    const idx = Math.min(Math.max(w,1), TOTAL_WINDOWS) - 1;
    const obj = {};
    for (const t of TICKERS) obj[t] = PRICES[t][idx];
    return obj;
  };

  const currentPrices = pricesForWindow(windowIdx);
  const human = players.find(p => p.id === 'human');
  const info = WINDOW_INFO[windowIdx - 1];

  useEffect(() => {
    if (phase === 'playing') setShowInfo(true);
  }, [windowIdx, phase]);

  function startGame() {
    setPhase('playing');
    setShowInfo(true);
  }

  function submitOrder() {
    if (!human || human.busted) return;
    const price = currentPrices[pendingOrder.ticker];
    if (price <= 0) return;
    setPlayers(prev => prev.map(p => p.id !== 'human' ? p : applyAction(p, { type: pendingOrder.side, ticker: pendingOrder.ticker, amount: pendingOrder.amount, leverage: pendingOrder.leverage }, price)));
    setLog(prev => [{ w: windowIdx, text: `You ${pendingOrder.side==='buy'?'went long on':'shorted'} ${TICKER_NAMES[pendingOrder.ticker]} for ${fmt(pendingOrder.amount)} (${pendingOrder.leverage}x leverage)` }, ...prev].slice(0,30));
  }

  function closePosition(ticker) {
    const price = currentPrices[ticker];
    setPlayers(prev => prev.map(p => p.id !== 'human' ? p : applyAction(p, { type:'close', ticker }, price)));
    setLog(prev => [{ w: windowIdx, text: `You closed your ${TICKER_NAMES[ticker]} position` }, ...prev].slice(0,30));
  }

  function advanceWindow() {
    const nextIdx = windowIdx + 1;
    const newNotes = [];
    setPlayers(prev => {
      const afterAI = prev.map(p => {
        if (p.busted) return p;
        if (!p.isHuman) {
          const profile = AI_PROFILES.find(ap => ap.id === p.id);
          const actions = aiDecide(p, windowIdx, currentPrices, profile);
          let np = p;
          for (const a of actions) {
            const price = currentPrices[a.ticker];
            if (price > 0) np = applyAction(np, a, price);
          }
          return np;
        }
        return p;
      });
      return afterAI.map(p => {
        if (p.busted) return p;
        const wasBusted = p.busted;
        const sp = settleWindow(p, currentPrices, windowIdx, (note) => {
          if (p.isHuman) newNotes.push(note);
        });
        if (p.isHuman && sp.busted && !wasBusted) newNotes.push('You have gone bankrupt! Your capital has hit zero.');
        return sp;
      });
    });
    if (newNotes.length) setLog(l => [...newNotes.map(n => ({ w: windowIdx, text: n })), ...l].slice(0,30));
    if (nextIdx > TOTAL_WINDOWS) setPhase('ended');
    else setWindowIdx(nextIdx);
  }

  const ranking = useMemo(() => {
    return [...players].map(p => {
      const finalEquity = p.busted ? 0 : equity(p, currentPrices);
      const returnPct = ((finalEquity - START_CASH) / START_CASH) * 100;
      return { ...p, finalEquity, returnPct, tier: p.busted ? TIERS[0] : tierFor(returnPct) };
    }).sort((a,b) => {
      if (a.busted && !b.busted) return 1;
      if (!a.busted && b.busted) return -1;
      return b.finalEquity - a.finalEquity;
    });
  }, [players, windowIdx, phase]);

  if (phase === 'intro') {
    return (
      <div style={{maxWidth:720, margin:'0 auto', padding:'2rem 1.5rem', fontFamily:'system-ui, sans-serif', background:'#0d1117', color:'#e6edf3', borderRadius:16}}>
        <div style={{borderBottom:'1px solid #30363d', paddingBottom:'1.5rem', marginBottom:'1.5rem'}}>
          <div style={{fontSize:13, color:'#7d8590', letterSpacing:1, marginBottom:8, fontFamily:'monospace'}}>WALL STREET TERMINAL · 2008</div>
          <h1 style={{fontSize:28, fontWeight:500, margin:0, color:'#f0f3f6'}}>Subprime Crisis: Survival Trading</h1>
          <p style={{fontSize:15, color:'#8b949e', marginTop:12, lineHeight:1.7}}>
            January 2008. You walk into the worst financial storm in history with {fmt(START_CASH)}. Trade through {TOTAL_WINDOWS} key moments of the crisis — whoever survives with the most money wins.
          </p>
        </div>
        <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:'1.5rem'}}>
          <div style={{background:'#161b22', border:'1px solid #30363d', borderRadius:10, padding:'14px 16px'}}>
            <div style={{fontSize:12, color:'#7d8590', marginBottom:4}}>Tradable assets</div>
            <div style={{fontSize:14}}>Apple · Goldman Sachs · Lehman Brothers · AIG · Citigroup · Bear Stearns</div>
          </div>
          <div style={{background:'#161b22', border:'1px solid #30363d', borderRadius:10, padding:'14px 16px'}}>
            <div style={{fontSize:12, color:'#7d8590', marginBottom:4}}>Gameplay</div>
            <div style={{fontSize:14}}>Go long / short / up to 5x leverage</div>
          </div>
          <div style={{background:'#161b22', border:'1px solid #30363d', borderRadius:10, padding:'14px 16px'}}>
            <div style={{fontSize:12, color:'#7d8590', marginBottom:4}}>Opponents</div>
            <div style={{fontSize:14}}>3 AI traders, each with their own style</div>
          </div>
          <div style={{background:'#161b22', border:'1px solid #30363d', borderRadius:10, padding:'14px 16px'}}>
            <div style={{fontSize:12, color:'#7d8590', marginBottom:4}}>Elimination rule</div>
            <div style={{fontSize:14}}>Net worth hits zero = bankrupt, you're out</div>
          </div>
        </div>
        <button onClick={startGame} style={{width:'100%', padding:'14px', background:'#D85A30', color:'#fff', border:'none', borderRadius:10, fontSize:15, fontWeight:500, cursor:'pointer'}}>
          Enter January 2008 · Start trading
        </button>
      </div>
    );
  }

  if (phase === 'ended') {
    const winner = ranking.find(p => !p.busted) || ranking[0];
    return (
      <div style={{maxWidth:720, margin:'0 auto', padding:'2rem 1.5rem', fontFamily:'system-ui, sans-serif', background:'#0d1117', color:'#e6edf3', borderRadius:16}}>
        <div style={{fontSize:13, color:'#7d8590', letterSpacing:1, marginBottom:8, fontFamily:'monospace'}}>December 2008 · The dust settles</div>
        <h1 style={{fontSize:26, fontWeight:500, marginBottom:20}}>
          {winner && !winner.busted ? `${winner.name} survives and wins` : 'Nobody made it out'}
        </h1>
        <div style={{display:'flex', flexDirection:'column', gap:10}}>
          {ranking.map((p,i) => (
            <div key={p.id} style={{display:'flex', justifyContent:'space-between', alignItems:'center', background: i===0 && !p.busted ? '#1c2b1f' : '#161b22', border: i===0 && !p.busted ? '1px solid #3B6D11' : '1px solid #30363d', borderRadius:10, padding:'14px 16px'}}>
              <div style={{display:'flex', alignItems:'center', gap:12}}>
                <div style={{width:36, height:36, borderRadius:'50%', background:p.color, display:'flex', alignItems:'center', justifyContent:'center', fontSize:18}}>{p.tier.emoji}</div>
                <div>
                  <div style={{fontSize:15, fontWeight:500}}>{p.name}{p.isHuman ? ' (you)' : ''}</div>
                  <div style={{fontSize:12, color:'#9aa4ae'}}>{p.tier.title}</div>
                  {p.busted && <div style={{fontSize:12, color:'#E24B4A', marginTop:2}}>Went bankrupt at window {p.bustedWindow}</div>}
                </div>
              </div>
              <div style={{textAlign:'right'}}>
                <div style={{fontSize:16, fontWeight:500, color: p.busted ? '#7d8590' : '#e6edf3'}}>{p.busted ? '$0' : fmt(p.finalEquity)}</div>
                {!p.busted && <div style={{fontSize:12, color: p.returnPct>=0?'#5DCAA5':'#E24B4A'}}>{pctStr(p.returnPct)}</div>}
              </div>
            </div>
          ))}
        </div>
        <div style={{marginTop:20, fontSize:13, color:'#7d8590', lineHeight:1.6}}>
          Starting capital {fmt(START_CASH)}.{winner ? ` Winner's return: ${pctStr(winner.returnPct)}` : ''}
        </div>
      </div>
    );
  }

  const humanPositions = human ? Object.entries(human.positions) : [];
  const humanEquity = human ? equity(human, currentPrices) : 0;
  const humanReturnPct = ((humanEquity - START_CASH) / START_CASH) * 100;
  const humanTier = human && human.busted ? TIERS[0] : tierFor(humanReturnPct);
  const humanMargin = human ? marginUsed(human) : 0;
  const prevPrices = windowIdx > 1 ? pricesForWindow(windowIdx - 1) : currentPrices;

  return (
    <div style={{maxWidth:760, margin:'0 auto', fontFamily:'system-ui, sans-serif', background:'#0d1117', color:'#e6edf3', borderRadius:16, overflow:'hidden'}}>
      <div style={{padding:'16px 20px', borderBottom:'1px solid #30363d', display:'flex', justifyContent:'space-between', alignItems:'center'}}>
        <div>
          <div style={{fontSize:11, color:'#7d8590', fontFamily:'monospace', letterSpacing:1}}>Window {windowIdx} / {TOTAL_WINDOWS} · {info.label}</div>
          <div style={{display:'flex', alignItems:'center', gap:8, marginTop:2}}>
            <span style={{fontSize:16}}>{humanTier.emoji}</span>
            <span style={{fontSize:13, color: humanEquity < START_CASH ? '#E24B4A' : '#5DCAA5', fontWeight:500}}>
              {fmt(humanEquity)} ({pctStr(humanReturnPct)}) · <span style={{color:'#9aa4ae'}}>{humanTier.title}</span>
            </span>
          </div>
        </div>
        <div style={{display:'flex', gap:6}}>
          {ranking.map(p => (<div key={p.id} title={p.name} style={{width:8, height:8, borderRadius:'50%', background: p.busted ? '#484f58' : p.color}}/>))}
        </div>
      </div>

      {human && human.busted && (
        <div style={{margin:'16px 20px', padding:'16px', background:'#2d1414', border:'1px solid #791F1F', borderRadius:10}}>
          <div style={{fontSize:15, fontWeight:500, color:'#F09595'}}>💀 You went bankrupt at window {human.bustedWindow}</div>
          <div style={{fontSize:13, color:'#c9a8a8', marginTop:4}}>You can keep advancing to see how everyone else ends up</div>
        </div>
      )}

      {showInfo && (
        <div style={{margin:'16px 20px', display:'flex', flexDirection:'column', gap:10}}>
          {info.headline && (
            <div style={{padding:'16px', background:'#3d2a0a', border:'1px solid #854F0B', borderRadius:10}}>
              <div style={{fontSize:11, color:'#FAC775', fontFamily:'monospace', marginBottom:4}}>Breaking news · {info.label}</div>
              <div style={{fontSize:15, fontWeight:500, marginBottom:6}}>{info.headline}</div>
              <div style={{fontSize:13, color:'#c9b592', lineHeight:1.6}}>{info.detail}</div>
            </div>
          )}
          <div style={{padding:'14px 16px', background:'#0f1c2e', border:'1px solid #1e3a5f', borderRadius:10, display:'flex', gap:10}}>
            <div style={{fontSize:18}}>💡</div>
            <div>
              <div style={{fontSize:11, color:'#7db8ec', fontFamily:'monospace', marginBottom:3}}>FINANCE CONCEPT · {info.concept.term}</div>
              <div style={{fontSize:13, color:'#c9d8e8', lineHeight:1.6}}>{info.concept.text}</div>
            </div>
          </div>
        </div>
      )}

      <div style={{padding:'0 20px'}}>
        <div style={{fontSize:12, color:'#7d8590', margin:'16px 0 8px', fontFamily:'monospace'}}>Prices at this checkpoint</div>
        <div style={{display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:8, marginBottom:16}}>
          {TICKERS.map(t => {
            const price = currentPrices[t];
            const delisted = DELISTED_AFTER_WINDOW[t] && windowIdx > DELISTED_AFTER_WINDOW[t];
            const prevPrice = prevPrices[t];
            const change = prevPrice > 0 ? ((price-prevPrice)/prevPrice)*100 : 0;
            return (
              <div key={t} style={{background:'#161b22', border:'1px solid #30363d', borderRadius:8, padding:'10px 12px', opacity: delisted ? 0.4 : 1}}>
                <div style={{fontSize:11, color:'#7d8590'}}>{TICKER_NAMES[t]}</div>
                <div style={{fontSize:15, fontWeight:500, fontFamily:'monospace'}}>{delisted ? 'Delisted' : `$${price.toFixed(2)}`}</div>
                {!delisted && windowIdx > 1 && <div style={{fontSize:11, color: change >= 0 ? '#5DCAA5' : '#E24B4A'}}>{pctStr(change)}</div>}
              </div>
            );
          })}
        </div>

        {humanPositions.length > 0 && (
          <>
            <div style={{fontSize:12, color:'#7d8590', margin:'16px 0 8px', fontFamily:'monospace'}}>Your positions</div>
            <div style={{display:'flex', flexDirection:'column', gap:6, marginBottom:16}}>
              {humanPositions.map(([t, pos]) => {
                const val = positionValue(pos, currentPrices[t]);
                const gain = val - pos.margin;
                return (
                  <div key={t} style={{display:'flex', justifyContent:'space-between', alignItems:'center', background:'#161b22', border:'1px solid #30363d', borderRadius:8, padding:'10px 12px'}}>
                    <div>
                      <div style={{fontSize:13, fontWeight:500}}>{TICKER_NAMES[t]} · {pos.side==='long'?'Long':'Short'} {pos.leverage}x</div>
                      <div style={{fontSize:12, color:'#7d8590'}}>Margin {fmt(pos.margin)} · Value {fmt(val)}</div>
                    </div>
                    <div style={{display:'flex', alignItems:'center', gap:10}}>
                      <div style={{fontSize:13, color: gain>=0?'#5DCAA5':'#E24B4A'}}>{gain>=0?'+':''}{fmt(gain)}</div>
                      <button onClick={()=>closePosition(t)} style={{fontSize:12, padding:'6px 10px', background:'transparent', border:'1px solid #484f58', borderRadius:6, color:'#e6edf3', cursor:'pointer'}}>Close</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {!human.busted && (
          <>
            <div style={{fontSize:12, color:'#7d8590', margin:'16px 0 8px', fontFamily:'monospace'}}>Place order</div>
            <div style={{background:'#161b22', border:'1px solid #30363d', borderRadius:10, padding:'14px', marginBottom:16}}>
              <div style={{display:'flex', gap:8, marginBottom:10}}>
                <select value={pendingOrder.ticker} onChange={e=>setPendingOrder(o=>({...o, ticker:e.target.value}))} style={{flex:1, background:'#0d1117', color:'#e6edf3', border:'1px solid #30363d', borderRadius:6, padding:'8px'}}>
                  {TICKERS.filter(t => !(DELISTED_AFTER_WINDOW[t] && windowIdx > DELISTED_AFTER_WINDOW[t])).map(t => (
                    <option key={t} value={t}>{TICKER_NAMES[t]} (${currentPrices[t].toFixed(2)})</option>
                  ))}
                </select>
                <select value={pendingOrder.side} onChange={e=>setPendingOrder(o=>({...o, side:e.target.value}))} style={{background:'#0d1117', color:'#e6edf3', border:'1px solid #30363d', borderRadius:6, padding:'8px'}}>
                  <option value="buy">Long</option>
                  <option value="short">Short</option>
                </select>
              </div>
              <div style={{display:'flex', gap:8, alignItems:'center', marginBottom:10}}>
                <span style={{fontSize:12, color:'#7d8590', width:60}}>Amount</span>
                <input type="number" value={pendingOrder.amount} min={100} step={500} onChange={e=>setPendingOrder(o=>({...o, amount: Number(e.target.value)}))} style={{flex:1, background:'#0d1117', color:'#e6edf3', border:'1px solid #30363d', borderRadius:6, padding:'8px'}}/>
              </div>
              <div style={{display:'flex', gap:8, alignItems:'center', marginBottom:12}}>
                <span style={{fontSize:12, color:'#7d8590', width:60}}>Leverage</span>
                <input type="range" min={1} max={5} step={1} value={pendingOrder.leverage} onChange={e=>setPendingOrder(o=>({...o, leverage: Number(e.target.value)}))} style={{flex:1}}/>
                <span style={{fontSize:13, fontWeight:500, width:24}}>{pendingOrder.leverage}x</span>
              </div>
              <button onClick={submitOrder} style={{width:'100%', padding:'10px', background:'#D85A30', color:'#fff', border:'none', borderRadius:8, fontWeight:500, cursor:'pointer'}}>Submit order</button>
              <div style={{fontSize:11, color:'#7d8590', marginTop:8}}>Available cash {fmt(human.cash)} · Margin used {fmt(humanMargin)}</div>
            </div>
          </>
        )}

        <button onClick={advanceWindow} style={{width:'100%', padding:'12px', background:'#161b22', color:'#e6edf3', border:'1px solid #30363d', borderRadius:8, fontWeight:500, cursor:'pointer', marginBottom:16}}>
          {windowIdx >= TOTAL_WINDOWS ? 'Settle final results →' : `Advance to ${WINDOW_INFO[windowIdx].label} →`}
        </button>

        <div style={{fontSize:12, color:'#7d8590', margin:'8px 0', fontFamily:'monospace'}}>Leaderboard</div>
        <div style={{display:'flex', flexDirection:'column', gap:6, marginBottom:16}}>
          {ranking.map((p,i) => (
            <div key={p.id} style={{display:'flex', justifyContent:'space-between', alignItems:'center', background: p.isHuman ? '#1a2233' : '#161b22', border: p.isHuman ? '1px solid #2f4a6b' : '1px solid #30363d', borderRadius:8, padding:'8px 12px'}}>
              <div style={{display:'flex', alignItems:'center', gap:8}}>
                <span style={{fontSize:12, color:'#7d8590', width:14}}>{i+1}</span>
                <span style={{fontSize:15}}>{p.tier.emoji}</span>
                <div>
                  <div style={{fontSize:13}}>{p.name}{p.isHuman ? ' (you)' : ''}</div>
                  <div style={{fontSize:11, color:'#7d8590'}}>{p.tier.title}</div>
                </div>
              </div>
              <span style={{fontSize:13, color: p.busted ? '#7d8590' : '#e6edf3'}}>{p.busted ? 'Bankrupt' : fmt(p.finalEquity)}</span>
            </div>
          ))}
        </div>

        {log.length > 0 && (
          <details style={{marginBottom:20}}>
            <summary style={{fontSize:12, color:'#7d8590', cursor:'pointer'}}>Trade log</summary>
            <div style={{marginTop:8, display:'flex', flexDirection:'column', gap:4}}>
              {log.map((l,i) => (<div key={i} style={{fontSize:12, color:'#8b949e'}}>#{l.w}: {l.text}</div>))}
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
