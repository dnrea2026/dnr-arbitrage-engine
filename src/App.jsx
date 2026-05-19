import { useState, useEffect, useRef, useCallback } from "react";

// ── DEMO DATA GENERATOR ─────────────────────────────────────
function generateDemoData() {
  const now = Date.now();
  const baseGold = 3245 + Math.sin(now / 50000) * 40 + (Math.random() - 0.5) * 8;
  const baseBtc  = 77800 + Math.sin(now / 40000) * 600 + (Math.random() - 0.5) * 200;
  const ouZ_gold = -2.1 + Math.sin(now / 30000) * 2.5;
  const ouZ_btc  = -3.8 + Math.sin(now / 25000) * 3.0;
  const H_gold   = 0.35 + Math.sin(now / 80000) * 0.15;
  const H_btc    = 0.42 + Math.sin(now / 70000) * 0.12;
  const alpha_g  = Math.tanh(-ouZ_gold / 2) * 0.8;
  const alpha_b  = Math.tanh(-ouZ_btc  / 2) * 0.8;
  const mu_gold  = baseGold + ouZ_gold * -14;
  const mu_btc   = baseBtc  + ouZ_btc  * -210;

  function signal(oz, al, reg) {
    if (reg === "RC" && oz < -2.0 && al > 0.3) return "BUY CONFIRMED";
    if (reg === "RC" && oz > 2.0  && al < -0.3) return "SELL CONFIRMED";
    if (Math.abs(oz) > 1.5) return oz < 0 ? "BUY ZONE" : "SELL ZONE";
    return "WAIT";
  }

  // Generate OHLC candles
  function genCandles(base, vol, n) {
    const candles = [];
    let price = base - vol * n * 0.3;
    const t0  = now - n * 5 * 60 * 1000;
    for (let i = 0; i < n; i++) {
      const drift = (Math.random() - 0.48) * vol * 0.6;
      const open  = price;
      const close = price + drift;
      const high  = Math.max(open, close) + Math.random() * vol * 0.4;
      const low   = Math.min(open, close) - Math.random() * vol * 0.4;
      candles.push({ time: Math.floor((t0 + i * 5 * 60 * 1000) / 1000), open, high, low, close });
      price = close;
    }
    return candles;
  }

  // Forecast candles
  function genForecast(base, drift, n) {
    const fc = [];
    let p = base;
    const t0 = Math.floor(now / 1000);
    for (let i = 0; i < n; i++) {
      const decay = Math.pow(0.88, i);
      const step  = drift * decay + (Math.random() - 0.5) * Math.abs(drift) * 0.5;
      const o = p, c = p + step;
      const h = Math.max(o, c) + Math.abs(drift) * 0.3;
      const l = Math.min(o, c) - Math.abs(drift) * 0.3;
      fc.push({ time: t0 + (i + 1) * 300, open: o, high: h, low: l, close: c });
      p = c;
    }
    return fc;
  }

  return {
    demo: true,
    updated_at: new Date().toLocaleTimeString("id-ID"),
    account: {
      balance: 500.00, equity: 502.09, profit: 2.09,
      margin_free: 498.50, currency: "USD",
      leverage: 200, login: "DEMO", server: "Pepperstone-NY"
    },
    positions: [
      { ticket: 12345, symbol: "XAUUSD", type: "SELL", volume: 0.01,
        price_open: 3247, price_cur: baseGold.toFixed(2), sl: 0, tp: 0,
        profit: parseFloat(((3247 - baseGold) * 0.01 * 100).toFixed(2)), time: "10:25:33" }
    ],
    symbols: {
      XAUUSD: {
        price: parseFloat(baseGold.toFixed(2)),
        H: parseFloat(H_gold.toFixed(4)),
        regime: H_gold < 0.5 ? "RC" : "TC",
        signal: signal(ouZ_gold, alpha_g, H_gold < 0.5 ? "RC" : "TC"),
        ou: { mu: parseFloat(mu_gold.toFixed(2)), oup: parseFloat((mu_gold + 28).toFixed(2)),
              olo: parseFloat((mu_gold - 28).toFixed(2)), ou_z: parseFloat(ouZ_gold.toFixed(3)),
              sigma: 14.2, hl: 7.4 },
        kalman: { level: parseFloat((baseGold - 3).toFixed(2)), vel: -0.0021 },
        alpha: parseFloat(alpha_g.toFixed(4)),
        bias: parseFloat((-1.8 + Math.sin(now / 20000) * 15).toFixed(1)),
        dxy: 90.38,
        vr: 0.97,
        candles: genCandles(baseGold, 6, 80),
        forecast: genForecast(baseGold, ouZ_gold * -1.2, 10),
        tick: { bid: parseFloat(baseGold.toFixed(2)), ask: parseFloat((baseGold + 0.22).toFixed(2)), spread: 2.2 }
      },
      BTCUSD: {
        price: parseFloat(baseBtc.toFixed(2)),
        H: parseFloat(H_btc.toFixed(4)),
        regime: H_btc < 0.5 ? "RC" : "TC",
        signal: signal(ouZ_btc, alpha_b, H_btc < 0.5 ? "RC" : "TC"),
        ou: { mu: parseFloat(mu_btc.toFixed(2)), oup: parseFloat((mu_btc + 420).toFixed(2)),
              olo: parseFloat((mu_btc - 420).toFixed(2)), ou_z: parseFloat(ouZ_btc.toFixed(3)),
              sigma: 210, hl: 11.0 },
        kalman: { level: parseFloat((baseBtc - 40).toFixed(2)), vel: -0.852 },
        alpha: parseFloat(alpha_b.toFixed(4)),
        bias: parseFloat((-13.2 + Math.sin(now / 18000) * 20).toFixed(1)),
        dxy: 90.38,
        vr: 1.06,
        candles: genCandles(baseBtc, 90, 80),
        forecast: genForecast(baseBtc, ouZ_btc * -18, 10),
        tick: { bid: parseFloat(baseBtc.toFixed(2)), ask: parseFloat((baseBtc + 15).toFixed(2)), spread: 15 }
      }
    }
  };
}

// ── HELPERS ─────────────────────────────────────────────────
const vc = (v, pos = 0, neg = 0) => v > pos ? "#26A69A" : v < neg ? "#EF5350" : "#F5D060";
const fmt = (v, d = 2) => (v >= 0 ? "+" : "") + Number(v).toFixed(d);
const sigColor = (s) => s?.includes("BUY") && s !== "WAIT" ? "#26A69A" : s?.includes("SELL") && s !== "WAIT" ? "#EF5350" : "#787B86";
const sigBg    = (s) => s?.includes("BUY") && s !== "WAIT" ? "rgba(38,166,154,.15)" : s?.includes("SELL") && s !== "WAIT" ? "rgba(239,83,80,.15)" : "rgba(120,123,134,.08)";

// ── MINI CANDLESTICK CHART ───────────────────────────────────
function MiniChart({ candles, forecast, ou }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current || !candles?.length) return;
    const canvas = ref.current;
    const ctx    = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const all   = [...candles, ...(forecast || [])];
    const highs = all.map(c => c.high);
    const lows  = all.map(c => c.low);
    const maxP  = Math.max(...highs);
    const minP  = Math.min(...lows);
    const range = maxP - minP || 1;
    const pad   = { t: 20, b: 20, l: 4, r: 60 };
    const cw    = (W - pad.l - pad.r) / all.length;

    const py = p => pad.t + (1 - (p - minP) / range) * (H - pad.t - pad.b);

    // Grid
    ctx.strokeStyle = "rgba(255,255,255,.04)";
    ctx.lineWidth   = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (i / 4) * (H - pad.t - pad.b);
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
      const price = maxP - (i / 4) * range;
      ctx.fillStyle = "rgba(120,123,134,.7)";
      ctx.font = "9px 'Courier New'";
      ctx.textAlign = "left";
      ctx.fillText(price.toFixed(0), W - pad.r + 4, y + 3);
    }

    // OU levels
    if (ou) {
      [["#26A69A", ou.olo], ["#F5D060", ou.mu], ["#EF5350", ou.oup]].forEach(([col, p]) => {
        ctx.strokeStyle = col + "66";
        ctx.setLineDash([3, 4]);
        ctx.lineWidth   = 1;
        ctx.beginPath();
        ctx.moveTo(pad.l, py(p)); ctx.lineTo(W - pad.r, py(p));
        ctx.stroke();
        ctx.setLineDash([]);
      });
    }

    // Real candles
    candles.forEach((c, i) => {
      const x = pad.l + i * cw + cw * 0.1;
      const w = cw * 0.8;
      const isBull = c.close >= c.open;
      const col    = isBull ? "#26A69A" : "#EF5350";

      ctx.strokeStyle = col;
      ctx.lineWidth   = 1;
      ctx.beginPath();
      ctx.moveTo(x + w / 2, py(c.high));
      ctx.lineTo(x + w / 2, py(c.low));
      ctx.stroke();

      ctx.fillStyle = col;
      const top = py(Math.max(c.open, c.close));
      const bot = py(Math.min(c.open, c.close));
      ctx.fillRect(x, top, w, Math.max(1, bot - top));
    });

    // Forecast candles (transparent)
    forecast?.forEach((c, i) => {
      const idx = candles.length + i;
      const x   = pad.l + idx * cw + cw * 0.1;
      const w   = cw * 0.8;
      const isBull = c.close >= c.open;
      const col    = isBull ? "#26A69A" : "#EF5350";

      ctx.strokeStyle = col + "88";
      ctx.lineWidth   = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(x + w / 2, py(c.high));
      ctx.lineTo(x + w / 2, py(c.low));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = col + "40";
      ctx.strokeStyle = col + "88";
      const top = py(Math.max(c.open, c.close));
      const bot = py(Math.min(c.open, c.close));
      ctx.fillRect(x, top, w, Math.max(1, bot - top));
      ctx.strokeRect(x, top, w, Math.max(1, bot - top));
    });

    // Current price line
    const lastClose = candles[candles.length - 1]?.close;
    if (lastClose) {
      ctx.strokeStyle = "#F5D060AA";
      ctx.setLineDash([4, 3]);
      ctx.lineWidth   = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, py(lastClose));
      ctx.lineTo(W - pad.r, py(lastClose));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#F5D060";
      ctx.font = "bold 10px 'Courier New'";
      ctx.textAlign = "left";
      ctx.fillText(lastClose.toFixed(2), W - pad.r + 4, py(lastClose) + 3);
    }
  }, [candles, forecast, ou]);

  return (
    <canvas ref={ref} width={700} height={220}
      style={{ width: "100%", height: 220, display: "block" }} />
  );
}

// ── METRIC BOX ───────────────────────────────────────────────
function Metric({ label, value, color, sub, bar, barLo = -1, barHi = 1 }) {
  const pct = bar !== undefined ? Math.max(0, Math.min(100, ((bar - barLo) / (barHi - barLo)) * 100)) : null;
  const midPct = bar !== undefined ? Math.max(0, Math.min(100, ((-barLo) / (barHi - barLo)) * 100)) : null;
  const barColor = bar !== undefined ? vc(bar, 0.05, -0.05) : "#787B86";
  const fillW = pct !== null ? Math.abs(pct - midPct) + "%" : "0%";
  const fillL = pct !== null ? (bar >= 0 ? midPct + "%" : pct + "%") : "50%";

  return (
    <div style={{
      background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.07)",
      borderRadius: 6, padding: "10px 12px"
    }}>
      <div style={{ fontSize: 9, color: "#787B86", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: 4, fontFamily: "Courier New" }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 700, color: color || "#D1D4DC", fontFamily: "Courier New", lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontSize: 9, color: "#787B86", marginTop: 3 }}>{sub}</div>}
      {bar !== undefined && (
        <div style={{ height: 4, background: "rgba(255,255,255,.08)", borderRadius: 2, marginTop: 6, position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", top: 0, height: "100%", borderRadius: 2, background: barColor, left: fillL, width: fillW, transition: "width .4s, left .4s" }} />
          <div style={{ position: "absolute", left: midPct + "%", top: 0, width: 1, height: "100%", background: "rgba(255,255,255,.2)" }} />
        </div>
      )}
    </div>
  );
}

// ── SYMBOL PANEL ─────────────────────────────────────────────
function SymbolPanel({ sym, data, active, onClick }) {
  if (!data) return null;
  const s = data.signal;
  const sc = sigColor(s);
  const symColor = sym === "XAUUSD" ? "#F5D060" : "#F7931A";

  return (
    <div onClick={onClick} style={{
      background: active ? "rgba(255,255,255,.06)" : "transparent",
      border: `1px solid ${active ? symColor + "40" : "rgba(255,255,255,.07)"}`,
      borderRadius: 8, padding: "12px 14px", cursor: "pointer",
      transition: "all .2s"
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: symColor, boxShadow: `0 0 6px ${symColor}` }} />
          <span style={{ fontFamily: "Courier New", fontWeight: 700, color: symColor, fontSize: 13 }}>{sym}</span>
        </div>
        <span style={{ fontFamily: "Courier New", fontWeight: 700, fontSize: 16, color: "#D1D4DC" }}>{data.price?.toFixed(2)}</span>
      </div>
      <div style={{ display: "inline-block", padding: "3px 10px", borderRadius: 4, background: sigBg(s), border: `1px solid ${sc}44`, fontSize: 9, fontWeight: 700, color: sc, letterSpacing: "1.5px", fontFamily: "Courier New", marginBottom: 8 }}>{s}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 4 }}>
        {[["OU Z", fmt(data.ou?.ou_z || 0, 2), vc(data.ou?.ou_z || 0, -1, 1)],
          ["Hurst", (data.H || 0).toFixed(3), vc(0.5 - (data.H || 0.5), 0.05, -0.05)],
          ["Alpha", fmt(data.alpha || 0, 3), vc(data.alpha || 0, 0.1, -0.1)]
        ].map(([l, v, c]) => (
          <div key={l} style={{ background: "rgba(0,0,0,.2)", borderRadius: 4, padding: "5px 6px", textAlign: "center" }}>
            <div style={{ fontSize: 8, color: "#787B86", fontFamily: "Courier New" }}>{l}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: c, fontFamily: "Courier New" }}>{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── MAIN APP ─────────────────────────────────────────────────
export default function App() {
  const [D, setD]           = useState(null);
  const [curSym, setCurSym] = useState("XAUUSD");
  const [isLive, setIsLive] = useState(false);
  const [apiUrl, setApiUrl] = useState("");
  const [showConfig, setShowConfig] = useState(false);
  const [logs, setLogs]     = useState([]);
  const timerRef            = useRef(null);

  const addLog = useCallback((msg, col = "#787B86") => {
    const ts = new Date().toLocaleTimeString("id-ID");
    setLogs(prev => [{ ts, msg, col, id: Date.now() + Math.random() }, ...prev].slice(0, 40));
  }, []);

  // Fetch from API or use demo
  const fetchData = useCallback(async () => {
    if (apiUrl) {
      try {
        const r = await fetch(apiUrl + "/api/data", { signal: AbortSignal.timeout(3000) });
        const d = await r.json();
        setD(d); setIsLive(true);
        addLog(`Live data from ${apiUrl}`, "#26A69A");
        return;
      } catch (e) {
        setIsLive(false);
        addLog("API unreachable — using demo data", "#F5D060");
      }
    }
    // Demo mode
    const demo = generateDemoData();
    setD(demo);
    setIsLive(false);
    const sym = demo.symbols[curSym];
    if (sym?.signal !== "WAIT") {
      addLog(`${curSym}: ${sym.signal} @ ${sym.price?.toFixed(2)}`, sigColor(sym.signal));
    } else {
      addLog(`${curSym}: OU Z=${sym.ou?.ou_z?.toFixed(3)} H=${sym.H?.toFixed(3)} — ${sym.signal}`, "#787B86");
    }
  }, [apiUrl, curSym, addLog]);

  useEffect(() => {
    fetchData();
    timerRef.current = setInterval(fetchData, 3000);
    return () => clearInterval(timerRef.current);
  }, [fetchData]);

  const sym = D?.symbols?.[curSym];
  const acc = D?.account;
  const pos = D?.positions || [];
  const pnl = acc?.profit || 0;

  return (
    <div style={{
      minHeight: "100vh", background: "#0E1117",
      color: "#D1D4DC", fontFamily: "'Segoe UI', sans-serif",
      display: "flex", flexDirection: "column",
      position: "relative"
    }}>
      {/* Center watermark logo */}
      <div style={{
        position: "fixed",
        top: "50%", left: "50%",
        transform: "translate(-50%, -50%)",
        zIndex: 0, pointerEvents: "none",
        width: 320, height: 320, opacity: 0.045,
      }}>
        <img src="/logo.jpg" alt=""
          style={{ width: "100%", height: "100%", borderRadius: "50%",
            objectFit: "cover",
            filter: "brightness(1.2) grayscale(0.2)" }} />
      </div>

      {/* ── HEADER ── */}
      <div style={{
        background: "linear-gradient(135deg,#0D1218,#131722)",
        borderBottom: "1px solid rgba(255,255,255,.07)",
        padding: "0 16px", height: 48,
        display: "flex", alignItems: "center", gap: 12, flexShrink: 0
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Logo with shadow */}
          <div style={{ position: "relative", width: 38, height: 38, flexShrink: 0 }}>
            <img src="/logo.jpg" alt="DNR Logo"
              style={{
                width: 38, height: 38,
                borderRadius: "50%",
                objectFit: "cover",
                border: "1px solid rgba(245,208,96,.4)",
                boxShadow: "0 0 12px rgba(245,208,96,.35), 0 0 24px rgba(245,208,96,.15), 0 2px 8px rgba(0,0,0,.6)",
                filter: "brightness(0.92) contrast(1.05)",
              }} />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#F5D060", letterSpacing: 1 }}>DNR ARBITRAGE ENGINE</div>
            <div style={{ fontSize: 9, color: "#787B86", letterSpacing: "2px" }}>HURST · OU · KALMAN · DXY · ALPHA</div>
          </div>
        </div>

        {/* Live/Demo badge */}
        <div style={{
          display: "flex", alignItems: "center", gap: 5, padding: "3px 10px",
          background: isLive ? "rgba(38,166,154,.15)" : "rgba(245,208,96,.1)",
          border: `1px solid ${isLive ? "#26A69A44" : "#F5D06044"}`,
          borderRadius: 20, fontSize: 10, fontFamily: "Courier New"
        }}>
          <div style={{
            width: 6, height: 6, borderRadius: "50%",
            background: isLive ? "#26A69A" : "#F5D060",
            boxShadow: `0 0 5px ${isLive ? "#26A69A" : "#F5D060"}`,
            animation: "pulse 1.5s infinite"
          }} />
          <span style={{ color: isLive ? "#26A69A" : "#F5D060", fontWeight: 700 }}>
            {isLive ? "MT5 LIVE" : "DEMO MODE"}
          </span>
        </div>

        {/* Account */}
        {acc && (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "3px 10px", background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.07)", borderRadius: 4, fontSize: 11, fontFamily: "Courier New" }}>
              <span style={{ color: "#787B86" }}>Balance</span>
              <span style={{ color: "#F5D060", fontWeight: 700 }}>${acc.balance?.toFixed(2)}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "3px 10px", background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.07)", borderRadius: 4, fontSize: 11, fontFamily: "Courier New" }}>
              <span style={{ color: "#787B86" }}>P&amp;L</span>
              <span style={{ color: pnl >= 0 ? "#26A69A" : "#EF5350", fontWeight: 700 }}>{pnl >= 0 ? "+" : ""}${pnl?.toFixed(2)}</span>
            </div>
            <div style={{ fontSize: 10, color: "#787B86", fontFamily: "Courier New" }}>
              {acc.login} · {acc.server} · 1:{acc.leverage}
            </div>
          </>
        )}

        <div style={{ marginLeft: "auto", display: "flex", gap: 6, alignItems: "center" }}>
          <div style={{ fontSize: 10, color: "#787B86", fontFamily: "Courier New" }}>
            {D?.updated_at}
          </div>
          <button onClick={() => setShowConfig(!showConfig)} style={{
            padding: "4px 10px", background: "rgba(255,255,255,.04)",
            border: "1px solid rgba(255,255,255,.1)", borderRadius: 4,
            color: "#787B86", fontSize: 10, cursor: "pointer", fontFamily: "Courier New"
          }}>⚙ Config</button>
        </div>
      </div>

      {/* Config panel */}
      {showConfig && (
        <div style={{
          background: "#131722", borderBottom: "1px solid rgba(255,255,255,.07)",
          padding: "10px 16px", display: "flex", alignItems: "center", gap: 10
        }}>
          <span style={{ fontSize: 11, color: "#787B86", fontFamily: "Courier New" }}>API URL (localhost jika ada server):</span>
          <input value={apiUrl} onChange={e => setApiUrl(e.target.value)}
            placeholder="http://localhost:5001"
            style={{
              flex: 1, maxWidth: 280, padding: "4px 8px", background: "rgba(255,255,255,.06)",
              border: "1px solid rgba(255,255,255,.1)", borderRadius: 4,
              color: "#D1D4DC", fontSize: 11, fontFamily: "Courier New", outline: "none"
            }} />
          <span style={{ fontSize: 10, color: "#787B86" }}>Kosong = Demo Mode</span>
          <button onClick={() => setShowConfig(false)} style={{
            padding: "4px 8px", background: "rgba(38,166,154,.15)", border: "1px solid #26A69A44",
            borderRadius: 4, color: "#26A69A", fontSize: 10, cursor: "pointer"
          }}>✓ Save</button>
        </div>
      )}

      {/* ── MAIN CONTENT ── */}
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "260px 1fr 300px", minHeight: 0, overflow: "hidden" }}>

        {/* ── LEFT PANEL ── */}
        <div style={{
          background: "#0D1218", borderRight: "1px solid rgba(255,255,255,.07)",
          display: "flex", flexDirection: "column", overflow: "hidden"
        }}>
          {/* Symbol switcher */}
          <div style={{ padding: 12, borderBottom: "1px solid rgba(255,255,255,.07)" }}>
            <div style={{ fontSize: 8, color: "#F5D060", letterSpacing: "2px", marginBottom: 8, fontFamily: "Courier New" }}>MARKETS</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {["XAUUSD", "BTCUSD"].map(s => (
                <SymbolPanel key={s} sym={s} data={D?.symbols?.[s]}
                  active={curSym === s} onClick={() => setCurSym(s)} />
              ))}
            </div>
          </div>

          {/* Account */}
          {acc && (
            <div style={{ padding: 12, borderBottom: "1px solid rgba(255,255,255,.07)" }}>
              <div style={{ fontSize: 8, color: "#F5D060", letterSpacing: "2px", marginBottom: 8, fontFamily: "Courier New" }}>ACCOUNT</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                {[
                  ["Balance", "$" + acc.balance?.toFixed(2), "#D1D4DC"],
                  ["Equity",  "$" + acc.equity?.toFixed(2),  pnl >= 0 ? "#26A69A" : "#EF5350"],
                  ["P&L",     (pnl >= 0 ? "+" : "") + "$" + pnl?.toFixed(2), pnl >= 0 ? "#26A69A" : "#EF5350"],
                  ["Free Mg", "$" + acc.margin_free?.toFixed(2), "#787B86"],
                ].map(([l, v, c]) => (
                  <div key={l} style={{ background: "rgba(255,255,255,.03)", borderRadius: 5, padding: "7px 9px" }}>
                    <div style={{ fontSize: 8, color: "#787B86", letterSpacing: "1px", fontFamily: "Courier New" }}>{l}</div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: c, fontFamily: "Courier New" }}>{v}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Positions */}
          <div style={{ padding: 12, flex: 1, overflow: "auto" }}>
            <div style={{ fontSize: 8, color: "#F5D060", letterSpacing: "2px", marginBottom: 8, fontFamily: "Courier New" }}>OPEN POSITIONS</div>
            {pos.length === 0
              ? <div style={{ fontSize: 11, color: "#787B86", fontFamily: "Courier New" }}>No open positions</div>
              : pos.map(p => {
                  const pc = p.profit >= 0 ? "#26A69A" : "#EF5350";
                  return (
                    <div key={p.ticket} style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.07)", borderRadius: 6, padding: "9px 10px", marginBottom: 6 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                        <span style={{ fontFamily: "Courier New", fontWeight: 700, fontSize: 11, color: "#F5D060" }}>{p.symbol}</span>
                        <span style={{ padding: "1px 6px", borderRadius: 3, background: p.type === "BUY" ? "rgba(38,166,154,.2)" : "rgba(239,83,80,.2)", color: p.type === "BUY" ? "#26A69A" : "#EF5350", fontSize: 9, fontWeight: 700, fontFamily: "Courier New" }}>{p.type}</span>
                        <span style={{ color: pc, fontWeight: 700, fontFamily: "Courier New", fontSize: 11 }}>{p.profit >= 0 ? "+" : ""}${p.profit?.toFixed(2)}</span>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 3, fontSize: 9, fontFamily: "Courier New" }}>
                        <span style={{ color: "#787B86" }}>Lot: <b style={{ color: "#D1D4DC" }}>{p.volume}</b></span>
                        <span style={{ color: "#787B86" }}>Open: <b style={{ color: "#D1D4DC" }}>{p.price_open}</b></span>
                        <span style={{ color: "#787B86" }}>Now: <b style={{ color: "#D1D4DC" }}>{p.price_cur}</b></span>
                      </div>
                    </div>
                  );
                })}
          </div>
        </div>

        {/* ── CENTER — CHART ── */}
        <div style={{ display: "flex", flexDirection: "column", overflow: "hidden", background: "#131722" }}>
          {sym && (
            <>
              {/* Chart Header */}
              <div style={{
                padding: "8px 14px", borderBottom: "1px solid rgba(255,255,255,.07)",
                display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap"
              }}>
                <span style={{ fontFamily: "Courier New", fontWeight: 700, fontSize: 14, color: curSym === "XAUUSD" ? "#F5D060" : "#F7931A" }}>{curSym} · M5</span>
                <span style={{ fontFamily: "Courier New", fontWeight: 700, fontSize: 22, color: "#D1D4DC" }}>{sym.price?.toFixed(2)}</span>
                <div style={{ display: "inline-block", padding: "4px 12px", borderRadius: 5, background: sigBg(sym.signal), border: `1px solid ${sigColor(sym.signal)}44`, fontSize: 10, fontWeight: 700, color: sigColor(sym.signal), letterSpacing: "1.5px", fontFamily: "Courier New" }}>{sym.signal}</div>
                <span style={{ fontSize: 10, color: "#787B86", fontFamily: "Courier New" }}>
                  Bid: {sym.tick?.bid?.toFixed(2)} · Ask: {sym.tick?.ask?.toFixed(2)} · Spread: {sym.tick?.spread?.toFixed(1)}
                </span>
                <span style={{ fontSize: 10, color: D?.demo ? "#F5D060" : "#26A69A", fontFamily: "Courier New", marginLeft: "auto" }}>
                  {D?.demo ? "⚡ DEMO DATA — Connect MT5 di Config" : "● LIVE MT5"}
                </span>
              </div>

              {/* Chart */}
              <div style={{ padding: "0 4px 0 4px", background: "#131722" }}>
                <MiniChart candles={sym.candles} forecast={sym.forecast} ou={sym.ou} />
              </div>

              {/* Metrics grid */}
              <div style={{ padding: "10px 14px", flex: 1, overflowY: "auto" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8, marginBottom: 10 }}>
                  <Metric label="OU Z-Score" value={fmt(sym.ou?.ou_z || 0, 3)}
                    color={vc(sym.ou?.ou_z || 0, -1, 1)} sub={sym.ou?.ou_z < -2 ? "BUY ZONE" : sym.ou?.ou_z > 2 ? "SELL ZONE" : "NEUTRAL"}
                    bar={sym.ou?.ou_z} barLo={-4} barHi={4} />
                  <Metric label="Hurst H" value={(sym.H || 0).toFixed(4)}
                    color={vc(0.5 - (sym.H || 0.5), 0.05, -0.05)} sub={sym.H < 0.45 ? "REVERTING" : sym.H > 0.55 ? "TRENDING" : "RANDOM"}
                    bar={sym.H - 0.5} barLo={-0.5} barHi={0.5} />
                  <Metric label="Alpha Score" value={fmt(sym.alpha || 0, 4)}
                    color={vc(sym.alpha || 0, 0.1, -0.1)} sub={sym.alpha > 0.3 ? "BUY" : sym.alpha < -0.3 ? "SELL" : "NO EDGE"}
                    bar={sym.alpha} barLo={-1} barHi={1} />
                  <Metric label="Bias Score" value={fmt(sym.bias || 0, 1)}
                    color={vc(sym.bias || 0, 10, -10)} sub={sym.bias > 25 ? "BULLISH" : sym.bias < -25 ? "BEARISH" : "NEUTRAL"}
                    bar={sym.bias} barLo={-100} barHi={100} />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8, marginBottom: 10 }}>
                  <Metric label="OU Equilibrium μ" value={(sym.ou?.mu || 0).toFixed(2)} color="#F5D060" sub={`HL: ${sym.ou?.hl?.toFixed(1)} bars`} />
                  <Metric label="BUY Zone (2σ)" value={(sym.ou?.olo || 0).toFixed(2)} color="#26A69A" />
                  <Metric label="SELL Zone (2σ)" value={(sym.ou?.oup || 0).toFixed(2)} color="#EF5350" />
                  <Metric label="Kalman Level" value={(sym.kalman?.level || 0).toFixed(2)}
                    color="#3A9FDD" sub={sym.kalman?.vel > 0.001 ? "↑ UPWARD" : sym.kalman?.vel < -0.001 ? "↓ DOWNWARD" : "→ FLAT"} />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8 }}>
                  <Metric label="Vol Ratio" value={(sym.vr || 1).toFixed(3)} color={vc(1.15 - (sym.vr || 1), 0.05, -0.05)} sub={sym.vr > 1.15 ? "EXPANDING" : "CALM"} />
                  <Metric label="DXY (Calc)" value={(sym.dxy || 90).toFixed(3)} color="#F5D060" />
                  <Metric label="Regime" value={sym.regime || "RC"}
                    color={sym.regime === "RC" ? "#26A69A" : sym.regime === "TC" ? "#3A9FDD" : sym.regime === "RV" ? "#F5D060" : "#EF5350"}
                    sub={sym.regime === "RC" ? "OPTIMAL" : sym.regime === "TC" ? "TREND FOLLOW" : sym.regime === "RV" ? "REDUCE SIZE" : "AVOID"} />
                  <Metric label="Sigma (σ)" value={(sym.ou?.sigma || 0).toFixed(2)} color="#787B86" />
                </div>
              </div>
            </>
          )}
        </div>

        {/* ── RIGHT PANEL ── */}
        <div style={{
          background: "#0D1218", borderLeft: "1px solid rgba(255,255,255,.07)",
          display: "flex", flexDirection: "column", overflow: "hidden"
        }}>
          {/* Signal for both symbols */}
          <div style={{ padding: 12, borderBottom: "1px solid rgba(255,255,255,.07)" }}>
            <div style={{ fontSize: 8, color: "#F5D060", letterSpacing: "2px", marginBottom: 8, fontFamily: "Courier New" }}>ENGINE SIGNALS</div>
            {["XAUUSD", "BTCUSD"].map(s => {
              const sd = D?.symbols?.[s];
              if (!sd) return null;
              const sc = sigColor(sd.signal);
              return (
                <div key={s} style={{
                  background: sigBg(sd.signal), border: `1px solid ${sc}33`,
                  borderRadius: 6, padding: "10px 12px", marginBottom: 8,
                  borderLeft: `3px solid ${sc}`
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontFamily: "Courier New", fontWeight: 700, fontSize: 12, color: s === "XAUUSD" ? "#F5D060" : "#F7931A" }}>{s}</span>
                    <span style={{ fontFamily: "Courier New", fontWeight: 700, fontSize: 10, color: sc, letterSpacing: "1px" }}>{sd.signal}</span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 4 }}>
                    {[["μ Target", (sd.ou?.mu || 0).toFixed(2), "#F5D060"],
                      ["BUY at",  (sd.ou?.olo || 0).toFixed(2), "#26A69A"],
                      ["SELL at", (sd.ou?.oup || 0).toFixed(2), "#EF5350"]
                    ].map(([l, v, c]) => (
                      <div key={l} style={{ background: "rgba(0,0,0,.2)", borderRadius: 4, padding: "4px 6px", textAlign: "center" }}>
                        <div style={{ fontSize: 8, color: "#787B86", fontFamily: "Courier New" }}>{l}</div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: c, fontFamily: "Courier New" }}>{v}</div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Log */}
          <div style={{ padding: "8px 12px 4px", borderBottom: "1px solid rgba(255,255,255,.05)" }}>
            <div style={{ fontSize: 8, color: "#F5D060", letterSpacing: "2px", fontFamily: "Courier New" }}>LIVE ACTIVITY LOG</div>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {logs.map(l => (
              <div key={l.id} style={{
                padding: "5px 12px", borderBottom: "1px solid rgba(255,255,255,.04)",
                display: "flex", gap: 8, fontFamily: "Courier New", fontSize: 10,
                alignItems: "flex-start"
              }}>
                <span style={{ color: "#363A45", flexShrink: 0, width: 56 }}>{l.ts}</span>
                <span style={{ color: l.col, lineHeight: 1.4 }}>{l.msg}</span>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div style={{ padding: "8px 12px", borderTop: "1px solid rgba(255,255,255,.05)", fontSize: 9, color: "#363A45", fontFamily: "Courier New", lineHeight: 1.6 }}>
            DNR Pure Matematic Engine<br/>
            Hurst · OU · Kalman · DXY · Synthetic<br/>
            NOT FINANCIAL ADVICE
          </div>
        </div>
      </div>

      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 3px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,.1); border-radius: 2px; }
      `}</style>
    </div>
  );
}
