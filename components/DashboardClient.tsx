"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n";
import { tenders, fmtPKR, type Tender } from "@/lib/data";
import { AwardTracking, CorrigendumBadge, DepartmentAnalytics, MatchBadge, RegionalAnalytics, StatusBadge } from "@/components/Intelligence";
import { closingWithin, countdown, loadProfile, matchScore, type FirmProfile } from "@/lib/match";

const SOURCES = ["All", "Federal PPRA", "Punjab PPRA", "Sindh PPRA", "KP PPRA", "Balochistan PPRA", "EPADS", "Jang", "Dawn", "Nawaiwaqt", "Express"];
const STATUSES = ["All", "New Today", "Corrigendum / Extended", "Closing Within 48h"] as const;


function CountUp({ value }: { value: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(value); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / 900); setN(Math.round(value * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="mono">{n}</span>;
}

/** Stylised Pakistan map (schematic, not a survey boundary) with sample province markers. */
function PakistanMap() {
  const dots: [string, number, number][] = [["Khyber Pakhtunkhwa", 118, 52], ["Punjab", 168, 108], ["Islamabad", 152, 74], ["Sindh", 128, 196], ["Balochistan", 62, 150]];
  const counts = (name: string) => tenders.filter((x) => x.province === name || (name === "Khyber Pakhtunkhwa" && x.province === "KPK")).length;
  return (
    <svg viewBox="0 0 240 240" className="mx-auto w-full max-w-[220px] sm:max-w-[240px]" role="img" aria-label="Schematic map of Pakistan with sample tender provinces">
      <path d="M105 18 L138 30 L158 58 L178 82 L196 118 L188 152 L168 188 L142 222 L112 228 L88 202 L52 188 L34 150 L44 108 L66 76 L84 44 Z"
        fill="#0B7A43" stroke="#065F46" strokeWidth="2" />
      <path d="M84 44 L118 86 L104 140 L88 202 M118 86 L178 82 M104 140 L168 188 M66 76 L118 86" stroke="#1d5c46" fill="none" strokeWidth="1.5" />
      {dots.map(([name, x, y]) => (
        <g key={name} className="tp-mapdot"><title>{name}: {counts(name)} sample tender(s) — hover marker</title>
          <circle className="tp-pulse" cx={x} cy={y} r="9" fill="#087F65" opacity=".35" />
          <circle cx={x} cy={y} r="5" fill="#0FA47E" stroke="#fff" strokeWidth="1.5" />
          <text x={x + 8} y={y + 4} fontSize="10" fill="#FFFFFF" fontWeight="600">{name === "Khyber Pakhtunkhwa" ? "KPK" : name}</text></g>
      ))}
    </svg>
  );
}

function LineChart() {
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const series: Record<number, number[]> = { 7: [3, 5, 4, 7, 6, 9, 8], 30: [2, 4, 3, 6, 5, 8, 7, 9, 8, 10], 90: [1, 3, 2, 4, 5, 4, 6, 7, 6, 8, 9, 10] }; // SAMPLE demo series, labelled in UI
  const pts = series[range];
  const max = 10, w = 320, h = 120;
  const xy = pts.map((v, i) => [20 + i * ((w - 40) / (pts.length - 1)), h - 16 - (v / max) * (h - 38)] as const);
  const line = xy.map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <div>
      <div className="flex justify-end mb-1"><div className="tp-seg" role="group" aria-label="Chart range">
        {([7, 30, 90] as const).map((r) => <button key={r} aria-pressed={range === r} onClick={() => setRange(r)}>{r}d</button>)}
      </div></div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={`Sample tender trend, last ${range} days`}>
        <defs><linearGradient id="tpArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#087F65" stopOpacity=".28" /><stop offset="100%" stopColor="#087F65" stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="16" x2={w - 12} y1={h * f} y2={h * f} stroke="#E2E8F0" />)}
        <polygon points={`20,${h - 16} ${line} ${w - 20},${h - 16}`} fill="url(#tpArea)" />
        <polyline points={line} fill="none" stroke="#087F65" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        <text x="16" y="12" fontSize="10" fill="#64748B">Sample tenders</text><text x={w-16} y={h-2} textAnchor="end" fontSize="10" fill="#64748B">Last {range} days</text>
        {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="#102B3F" stroke="#fff" strokeWidth="1.5"><title>Sample point {i + 1}: {pts[i]} tenders</title></circle>)}
      </svg>
    </div>
  );
}

function Doughnut({ rows }: { rows: [string, number][] }) {
  const colors = ["#087F65", "#102B3F", "#8B5CF6", "#F59E0B", "#94A3B8"];
  const total = Math.max(1, rows.reduce((a, [, v]) => a + v, 0));
  let acc = 0;
  const segs = rows.map(([name, v], i) => {
    const start = (acc / total) * 360; acc += v; const end = (acc / total) * 360;
    return { name, v, color: colors[i % colors.length], start, end };
  });
  const arc = (a0: number, a1: number) => {
    const r = 52, cx = 70, cy = 70, p = (a: number) => [cx + r * Math.cos((a - 90) * Math.PI / 180), cy + r * Math.sin((a - 90) * Math.PI / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(Math.min(a1, a0 + 359.9));
    return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  };
  return (
    <div className="flex flex-col items-start gap-3 min-[420px]:flex-row min-[420px]:items-center min-[420px]:gap-4">
      <svg viewBox="0 0 140 140" className="w-28 shrink-0 sm:w-32" role="img" aria-label="Sample tenders by province doughnut chart">
        {segs.map((sg) => <path key={sg.name} d={arc(sg.start, sg.end)} fill="none" stroke={sg.color} strokeWidth="22"><title>{sg.name}: {sg.v} sample ({Math.round(sg.v / total * 100)}%)</title></path>)}
        <text x="70" y="66" textAnchor="middle" fontSize="20" fontWeight="700" fill="#102B3F">{total}</text>
        <text x="70" y="84" textAnchor="middle" fontSize="10" fill="#64748B">sample</text>
      </svg>
      <ul className="grid grid-cols-1 gap-1.5 text-[13.5px] min-[420px]:block min-[420px]:space-y-1.5">
        {segs.map((sg) => <li key={sg.name}><span className="inline-block w-3 h-3 rounded-sm mr-2" style={{ background: sg.color }} />{sg.name} <b className="mono">{sg.v} · {Math.round(sg.v / total * 100)}%</b></li>)}
      </ul>
    </div>
  );
}

export default function DashboardClient() {
  const { t: tr } = useLanguage();
  const [source, setSource] = useState("All");
  const [province, setProvince] = useState("All");
  const [district, setDistrict] = useState("All");
  const [pec, setPec] = useState("All");
  const [code, setCode] = useState("All");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("All");
  const [minBudget, setMinBudget] = useState(0);
  const [maxBudget, setMaxBudget] = useState(0);
  const [minMatch, setMinMatch] = useState(0);
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState<Tender | null>(null);
  const [buyer, setBuyer] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [profile, setProfile] = useState<FirmProfile>({});
  const [bidCount, setBidCount] = useState(0);
  const [added, setAdded] = useState("");
  const [now, setNow] = useState(Date.now());
  const [ask, setAsk] = useState("");
  const [answer, setAnswer] = useState("");

  useEffect(() => {
    setProfile(loadProfile());
    try {
      const q = new URLSearchParams(window.location.search).get("q");
      if (q) setQuery(q);
      const saved = JSON.parse(localStorage.getItem("tp-bidroom") || "[]");
      setBidCount(Array.isArray(saved) ? saved.length : 0);
    } catch { /* storage unavailable */ }
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const scored = useMemo(() => tenders.map((t) => ({ t, ...matchScore(t, profile) })), [profile]);
  const districts = useMemo(
    () => ["All", ...Array.from(new Set(tenders.filter((t) => province === "All" || t.province === province).map((t) => t.district)))],
    [province],
  );
  const codes = useMemo(() => ["All", ...Array.from(new Set(tenders.flatMap((t) => t.pecCodes)))], []);

  const list = scored.filter(({ t, score }) => {
    if (source !== "All" && t.source !== source) return false;
    if (province !== "All" && t.province !== province) return false;
    if (district !== "All" && t.district !== district) return false;
    if (pec !== "All" && t.pecCategory !== pec) return false;
    if (code !== "All" && !t.pecCodes.includes(code)) return false;
    if (minBudget > 0 && t.estimatedCost < minBudget) return false;
    if (maxBudget > 0 && t.estimatedCost > maxBudget) return false;
    if (score < minMatch) return false;
    if (status === "New Today" && t.status !== "New") return false;
    if (status === "Corrigendum / Extended" && !t.corrigendums.length) return false;
    if (status === "Closing Within 48h" && !closingWithin(t.closing, 48, now) && t.status !== "Closing Soon") return false;
    if (query) {
      const hay = `${t.title} ${t.department} ${t.district} ${t.province} ${t.pecCodes.join(" ")} ${t.id}`.toLowerCase();
      if (!hay.includes(query.toLowerCase())) return false;
    }
    return true;
  });

  const kpis: [string, number, string, string, string, number[], string][] = [
    ["Total Tenders", tenders.length, "#087F65", "#ECFDF5", "▦", [3, 5, 4, 7, 9], "All sample listings in preview"],
    ["Active Tenders", tenders.filter((t) => t.status !== "Closed").length, "#16A34A", "#E6F4EA", "✓", [2, 4, 5, 6, 8], "Open / new / corrigendum (sample)"],
    ["Closing Soon", tenders.filter((t) => closingWithin(t.closing, 48, now) || t.status === "Closing Soon").length, "#D97706", "#FFFBEB", "⏰", [2, 3, 5, 4, 6], "48h window + closing-soon status"],
    ["Matched Alerts", scored.filter((x) => x.score >= 80).length, "#8B5CF6", "#F5F3FF", "◎", [2, 4, 4, 6, 8], "AI match 80%+ on your PEC profile"],
  ];
  const sourceRows: [string, number][] = Array.from(new Set(tenders.map((t) => t.source)))
    .map((s) => [s, tenders.filter((t) => t.source === s).length] as [string, number]).sort((a, b) => b[1] - a[1]);
  const provinceRows: [string, number][] = Array.from(new Set(tenders.map((t) => t.province)))
    .map((pr) => [pr, tenders.filter((t) => t.province === pr).length] as [string, number]);
  function askAssistant(q: string) {
    const s = q.toLowerCase();
    const closing = tenders.filter((t) => t.status === "Closing Soon");
    const best = [...scored].sort((a, b) => b.score - a.score)[0];
    if (s.includes("closing") || s.includes("band")) setAnswer(closing.length ? `${closing.length} sample tender closing soon hai: ${closing.map((t) => `${t.title} (${t.district})`).join("; ")}` : "Sample data mein koi closing-soon tender nahi hai.");
    else if (s.includes("match") || s.includes("best")) setAnswer(best ? `Sab se zyada match ${best.score}% hai: ${best.t.title} — ${best.reasons.join(", ")}.` : "Match data available nahi hai.");
    else if (s.includes("corrigendum")) setAnswer(`${tenders.filter((t) => t.corrigendums.length).length} sample tender par corrigendum linked hai. Details card mein dekhein.`);
    else if (s.includes("cdr")) setAnswer("CDR aam tor par estimated cost ka 2% ya 5% hota hai — exact % official notice se verify karein. Tools page par calculator hai.");
    else setAnswer(`Sample data mein ${tenders.length} tenders hain (${provinceRows.map(([p, v]) => `${p} ${v}`).join(", ")}). Closing, match ya corrigendum poochein.`);
  }

  function addToBidRoom(t: Tender) {
    try {
      const saved = JSON.parse(localStorage.getItem("tp-bidroom") || "[]");
      const ids: string[] = Array.isArray(saved) ? saved.map((x: any) => x.id || x) : [];
      if (!ids.includes(t.id)) {
        saved.push({ id: t.id, stage: "Interested", note: "", docs: [false, false, false, false, false, false], tasks: [], quotes: [] });
        localStorage.setItem("tp-bidroom", JSON.stringify(saved));
        setBidCount(saved.length);
      }
      setAdded(`${t.id} Bid Room mein add ho gaya.`);
    } catch { setAdded("Browser storage available nahi hai."); }
  }

  function downloadSummary(t: Tender) {
    const text = [t.title, t.titleUrdu, `ID: ${t.id}`, `Department: ${t.department}`,
      `District: ${t.district}, ${t.province}`, `Source: ${t.source}`,
      `PEC: ${t.pecCategory} ${t.pecCodes.join(" ")}`, `Estimated: ${fmtPKR(t.estimatedCost)}`,
      `CDR 2%: ${fmtPKR(Math.round(t.estimatedCost * 0.02))} | 5%: ${fmtPKR(Math.round(t.estimatedCost * 0.05))}`,
      `Tender fee: ${fmtPKR(t.tenderFee)}`, `Closing: ${t.closing}`, `Opening: ${t.opening}`,
      `Scope: ${t.scope}`, "SAMPLE preview listing — verify from official notice before bidding."].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `${t.id}-summary.txt`; a.click();
    URL.revokeObjectURL(url);
  }

  const buyerRows = buyer ? tenders.filter((t) => t.department === buyer) : [];
  const selScore = sel ? matchScore(sel, profile) : null;

  return (
    <div>
      <div className="min-w-0">
        <section className="tp-hero tp-hero-light grid items-center gap-5 p-4 sm:p-6 lg:grid-cols-[1.35fr_1fr] lg:p-7">
          <div className="hero-rise">
            <span className="badge" style={{ background: "#ECFDF5", color: "#087F65", borderColor: "#A7F3D0" }}>TenderPulse Pakistan · SAMPLE</span>
            <h2 className="mt-3 text-[28px] font-bold leading-[1.12] sm:text-[34px] lg:text-[38px]" style={{ color: "#102B3F" }}>Good afternoon, <span style={{ color: "#087F65" }}>Mansoor</span></h2>
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed" style={{ color: "#334155" }}>Discover the latest tenders, monitor deadlines, and get AI-powered recommendations. PPRA, EPADS aur newspaper tenders PEC contractors ke liye — preview figures SAMPLE-labelled hain.</p>
            <div className="mt-4 grid gap-2 min-[480px]:flex min-[480px]:flex-wrap">
              <Link className="btn !rounded-full text-center" style={{ background: "#087F65" }} href="/dashboard/bid-room">⌕ Explore Tenders →</Link>
              <Link className="btn-ghost !rounded-full text-center" href="/dashboard/alerts">♩ Create Alert</Link>
              <Link className="btn-ghost text-center" href="/dashboard/tools">CDR / PEC Tools</Link>
            </div>
            <div className="flex flex-wrap gap-2 mt-4" aria-label="Coverage">
              <span className="tp-chip">Federal + Provincial PPRA</span><span className="tp-chip">EPADS</span>
              <span className="tp-chip">Dawn · Jang · Express</span><span className="tp-chip">PEC C-A → C-6</span>
            </div>
          </div>
          <div className="hero-slide relative min-h-[220px] overflow-hidden rounded-2xl" role="img" aria-label="Illustration of Faisal Mosque, Pakistan flag, mountains and schematic Pakistan map">
            <svg viewBox="0 0 520 260" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
              <rect width="520" height="260" fill="#E8F3F7"/><circle cx="452" cy="42" r="24" fill="#FEF3C7"/>
              <path d="M0 168 L90 92 L150 140 L235 74 L330 150 L410 96 L520 164 L520 260 L0 260Z" fill="#B9D2DE"/>
              <path d="M0 196 L120 132 L230 188 L350 126 L520 198 L520 260 L0 260Z" fill="#8FB8A8"/>
              <path d="M0 226 Q160 206 300 224 T520 220 L520 260 L0 260Z" fill="#DCEFE6"/>
              <g stroke="#E2E8F0" strokeWidth="3" fill="#FFFFFF"><path d="M205 224 L258 108 L311 224Z"/><path d="M232 224 L258 150 L284 224Z" fill="#F8FAFC"/><path d="M196 224 L188 148 M320 224 L328 148" stroke="#CBD5E1" strokeWidth="7"/></g>
              <path d="M258 108 V58" stroke="#475569" strokeWidth="3"/><path d="M258 58 h44 v28 h-44z" fill="#01411C"/><rect x="258" y="58" width="10" height="28" fill="#fff"/><circle cx="286" cy="72" r="7" fill="#fff"/><circle cx="288.5" cy="70.5" r="6" fill="#01411C"/>
              <path d="M40 232 q30-18 62 0 M330 238 q34-16 70 0" stroke="#7FB069" strokeWidth="5" fill="none" strokeLinecap="round"/>
            </svg>
            <div className="absolute right-1 top-0 w-[46%] max-w-[210px] drop-shadow-[0_14px_18px_rgba(1,65,28,.35)]"><PakistanMap /></div>
            <p className="absolute bottom-2 right-3 text-right text-[13px] font-bold italic leading-tight" style={{ color: "#102B3F" }}>Smarter Insights.<br/><span style={{ color: "#087F65" }}>Greater Opportunities.</span></p>
            <p className="absolute bottom-2 left-3 text-[10.5px]" style={{ color: "#64748B" }}>Schematic map · SAMPLE markers</p>
          </div>
        </section>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {kpis.map(([l, v, c, bg, icon, spark, desc], i) => (
            <div key={l} className="card tp-stat min-w-0 p-3 pop-in sm:p-4" style={{ animationDelay: `${i * 0.1}s`, ["--accent" as string]: c, ["--accentbg" as string]: bg }}>
              <div className="flex items-start justify-between gap-2">
                <span className="tp-icon" aria-hidden>{icon}</span>
                <svg viewBox="0 0 72 26" className="w-[52px] shrink-0 sm:w-[72px]" role="img" aria-label="Sample trend">
                  <polyline points={spark.map((n, j) => `${4 + j * 16},${22 - n * 2}`).join(" ")} fill="none" stroke={c} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                </svg>
              </div>
              <div className="mt-3 text-[27px] font-bold leading-none sm:text-[32px]" style={{ color: "#102B3F" }}><CountUp value={v} /></div>
              <div className="mt-1.5 text-[13.5px] font-semibold leading-snug sm:text-sm" style={{ color: "#475569" }}>{l}</div>
              <div className="mt-1 text-[11.5px] leading-snug text-muted">{desc} · SAMPLE</div>
            </div>
          ))}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-[1.45fr_1.15fr_.85fr_1fr]">
          <section className="card tp-panel min-w-0 p-3.5 sm:p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="font-bold">Tender Analytics</h2><p className="text-xs text-muted">Total vs active — sample series</p></div><span className="badge status-closing">SAMPLE DEMO</span></div>
            <LineChart /><p className="text-xs text-muted">Demo series — live weekly counts ingestion ke baad ayenge.</p></section>
          <section className="card tp-panel min-w-0 p-3.5 sm:p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="font-bold">Tender Distribution</h2><p className="text-xs text-muted">Province share of sample tenders</p></div><span className="badge status-closing">SAMPLE</span></div>
            <div className="mt-2"><Doughnut rows={provinceRows} /></div></section>
          <section className="card tp-panel min-w-0 p-3.5 sm:p-4"><h2 className="font-bold">⚡ Quick Actions</h2>
            <div className="grid grid-cols-2 gap-2.5 mt-3 text-center text-[13px] font-semibold">
              <Link className="tp-quick" href="/dashboard"><span aria-hidden>⌕</span>Search Tenders</Link>
              <Link className="tp-quick" href="/dashboard/alerts"><span aria-hidden>♩</span>Create Alert</Link>
              <Link className="tp-quick" href="/dashboard/bid-room"><span aria-hidden>▦</span>My Watchlist</Link>
              <Link className="tp-quick" href="/dashboard/tools"><span aria-hidden>▥</span>View Reports</Link>
            </div></section>
          <section className="card tp-panel min-w-0 p-3.5 sm:p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="font-bold">Recent Activity</h2><p className="text-xs text-muted">New matches, updates and deadlines (sample)</p></div><span className="badge status-closing">SAMPLE</span></div>
            <ul className="tp-activity text-sm mt-3 space-y-3">
              <li><span className="tp-dot" style={{ background: "#087F65" }} /><span><b>New matching tender</b> — {scored.slice().sort((a, b) => b.score - a.score)[0]?.t.title}</span></li>
              <li><span className="tp-dot" style={{ background: "#DC2626" }} /><span><b>Corrigendum / extension</b> — {tenders.filter((t) => t.corrigendums.length).length} sample notice linked to parent tender</span></li>
              <li><span className="tp-dot" style={{ background: "#D97706" }} /><span><b>Closing soon</b> — {tenders.filter((t) => t.status === "Closing Soon").length} sample tender needs CDR readiness</span></li>
              <li><span className="tp-dot" style={{ background: "#8B5CF6" }} /><span><b>Bid Room</b> — <span className="mono">{bidCount}</span> shortlisted on this device</span></li>
            </ul></section>
        </div>

        <div className="card p-4 mt-4" aria-label="Tender filters">
          <div className="flex flex-wrap justify-between items-center gap-2 mb-3"><div><h2 className="font-bold">Tender Search &amp; Filters</h2><p className="text-xs text-muted">Keyword, source, province, PEC and budget — live filtering</p></div>
          <button className="btn-ghost !py-1.5" onClick={() => { setQuery(""); setSource("All"); setProvince("All"); setDistrict("All"); setPec("All"); setCode("All"); setStatus("All"); setMinBudget(0); setMaxBudget(0); setMinMatch(0); }}>Reset filters</button></div>
          <div className="grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 lg:grid-cols-5">
          <label>Search<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Title, district, CE01…" /></label>
          <label>Source<select value={source} onChange={(e) => setSource(e.target.value)}>{SOURCES.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>Province<select value={province} onChange={(e) => { setProvince(e.target.value); setDistrict("All"); }}>{["All", "Punjab", "Sindh", "KPK", "Balochistan", "Islamabad"].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>{tr("district")}<select value={district} onChange={(e) => setDistrict(e.target.value)}>{districts.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>PEC category<select value={pec} onChange={(e) => setPec(e.target.value)}>{["All", "C-A", "C-B", "C-1", "C-2", "C-3", "C-4", "C-5", "C-6"].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>PEC code<select value={code} onChange={(e) => setCode(e.target.value)}>{codes.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>Status<select value={status} onChange={(e) => setStatus(e.target.value as (typeof STATUSES)[number])}>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>Min budget PKR<input type="number" min={0} value={minBudget || ""} placeholder="0" onChange={(e) => setMinBudget(+e.target.value || 0)} /></label>
          <label>Max budget PKR<input type="number" min={0} value={maxBudget || ""} placeholder="Any" onChange={(e) => setMaxBudget(+e.target.value || 0)} /></label>
          <label>AI match<select aria-label="Minimum AI match score" value={minMatch} onChange={(e) => setMinMatch(Number(e.target.value))}>
            <option value={0}>{tr("aiAny")}</option><option value={65}>{tr("ai65")}</option><option value={80}>{tr("ai80")}</option></select></label>
          </div>
        </div>
        <p className="text-xs text-muted mt-2">AI match aap ke saved PEC codes, districts aur budget band se live calculate hota hai{profile.pecCodes?.length ? "" : " — Alerts page par profile set karein, warna baseline score hai"}. SAMPLE data.</p>
        {added && <p className="text-sm font-semibold mt-2" style={{ color: "#087F65" }}>{added} <Link className="underline" href="/dashboard/bid-room">Bid Room kholein</Link></p>}

        <div className="mt-4 grid items-start gap-4 xl:grid-cols-[1fr_320px]">
        <section className="card tp-panel min-w-0 overflow-hidden">
          <div className="flex flex-wrap justify-between items-center gap-2 p-4 pb-2"><div><h2 className="font-bold text-lg">Latest Tenders</h2><p className="text-xs text-muted">{list.length} of {tenders.length} sample tenders · filters upar se apply hote hain</p></div><span className="flex gap-2 items-center"><span className="badge status-closing">SAMPLE DATA</span><Link className="text-sm font-bold underline" style={{ color: "#087F65" }} href="/tenders">View All</Link></span></div>
          <div className="overflow-x-auto"><table className="tp-table">
            <thead><tr><th>Tender Title</th><th>Procuring Agency</th><th>Source / Province</th><th>Estimated Budget</th><th>Closing Date</th><th>AI Match</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {list.map(({ t, score, reasons }) => (
                <tr key={t.id}>
                  <td className="min-w-[220px]"><button className="text-left font-semibold" style={{ color: "#102B3F" }} onClick={() => { setSel(t); setZoom(1); }}>{t.title}</button>
                    <div className="font-urdu text-muted" dir="rtl" lang="ur">{t.titleUrdu}</div>
                    <span className="badge bg-indigo-50 text-indigo2 tabular-data">{t.pecCategory} · {t.pecCodes.join(" ")}</span></td>
                  <td><button className="font-semibold underline" style={{ color: "#087F65" }} onClick={() => setBuyer(t.department)}>{t.department}</button><div className="text-muted text-sm">{t.district}</div></td>
                  <td><span className="badge bg-emerald-50 text-emerald2">{t.source}</span><div className="text-muted text-sm mt-1">{t.province}</div></td>
                  <td className="mono whitespace-nowrap">{fmtPKR(t.estimatedCost)}<div className="text-muted">CDR {t.cdrPercent}% = {fmtPKR(Math.round(t.estimatedCost * t.cdrPercent / 100))}</div></td>
                  <td className="mono whitespace-nowrap"><span className="text-crimson font-bold">{new Date(t.closing).toLocaleDateString("en-PK")}</span><div className="text-muted">{countdown(t.closing, now)}</div></td>
                  <td className="min-w-[130px]"><MatchBadge tender={t} score={score} reasons={reasons} /><div className="tp-matchbar" aria-hidden><i style={{ width: `${score}%` }} /></div></td>
                  <td className="whitespace-nowrap"><StatusBadge status={t.status} /> <CorrigendumBadge tender={t} /></td>
                  <td className="whitespace-nowrap"><button className="btn !py-1.5" style={{ background: "#087F65" }} onClick={() => addToBidRoom(t)}>{tr("addBidRoom")}</button>{" "}
                    <button className="btn-ghost !py-1.5" onClick={() => { setSel(t); setZoom(1); }}>Details</button></td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={8} className="text-muted">{tr("noMatch")}</td></tr>}
            </tbody>
          </table></div>
        </section>
        <section className="card tp-ai p-4">
          <div className="flex items-center justify-between"><h2 className="font-bold">✦ AI Assistant</h2><span className="badge">AI · DEMO</span></div>
          <p className="text-xs text-muted mt-1">Demo assistant — jawab isi page ke SAMPLE data se banta hai, koi live AI model nahi chalta.</p>
          <div className="flex flex-wrap gap-2 mt-3">
            {["Closing soon tenders?", "Best match?", "Corrigendum?", "CDR kitna hota hai?"].map((q) => (
              <button key={q} className="badge bg-white hover:bg-softblue" onClick={() => { setAsk(q); askAssistant(q); }}>{q}</button>
            ))}
          </div>
          <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); askAssistant(ask); }}>
            <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Sawal likhein…" aria-label="Ask demo assistant" />
            <button className="btn shrink-0" style={{ background: "#087F65" }} type="submit">Ask AI →</button>
          </form>
          {answer && <p className="text-sm mt-3 rounded-md p-3" style={{ background: "#F5F3FF", color: "#102B3F" }} role="status">{answer}</p>}
        </section>
        </div>
        <div className="mt-4"><AwardTracking /></div>
      </div>

      <aside className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <section className="card p-4"><h2 className="font-bold">Notifications</h2>
          <ul className="text-sm space-y-2.5 mt-3">
            <li className="flex justify-between gap-2"><span>WhatsApp alerts</span><span className="badge status-closing">After live setup</span></li>
            <li className="flex justify-between gap-2"><span>Email digest 12:00 PKT</span><span className="badge status-closing">Resend key needed</span></li>
            <li className="flex justify-between gap-2"><span>In-app centre</span><Link className="font-bold underline" style={{ color: "#087F65" }} href="/dashboard/notifications">Open</Link></li>
          </ul>
          <p className="text-xs text-muted mt-2">Demo preview — koi asal alert send nahi hota jab tak live keys connect na hon.</p></section>
        <section className="card p-4"><h2 className="font-bold">Quick actions</h2>
          <div className="grid grid-cols-2 gap-2 mt-3 text-sm font-semibold">
            <Link className="btn-ghost text-center" href="/dashboard/bid-room">Bid Room</Link>
            <Link className="btn-ghost text-center" href="/dashboard/tools">CDR Tools</Link>
            <Link className="btn-ghost text-center" href="/dashboard/alerts">Alerts</Link>
            <Link className="btn-ghost text-center" href="/pricing">Upgrade</Link>
          </div></section>
        <div className="card p-4"><h2 className="font-bold">{tr("activity")}</h2>
          <ul className="text-sm text-muted space-y-3 mt-3">
            <li>● {tenders.filter((t) => t.corrigendums.length).length} corrigendum linked (sample)</li>
            <li>● Digest scheduled 12:00 PM PKT</li>
            <li>● Bid Room: <span className="mono">{bidCount}</span> shortlisted</li>
          </ul></div>
        <section className="card tp-panel min-w-0 p-3.5 sm:p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="font-bold">Tender Sources</h2><p className="text-xs text-muted">PPRA, EPADS and newspaper share (sample)</p></div><span className="badge status-closing">SAMPLE</span></div>
            <ul className="space-y-3 mt-3">{sourceRows.map(([s, v]) => (
              <li key={s}><div className="flex justify-between text-sm"><span className="font-semibold">{s}</span><span className="mono">{v} · {Math.round(v / tenders.length * 100)}%</span></div>
              <div className="tp-sourcebar mt-1"><i style={{ width: `${v / tenders.length * 100}%` }} /></div></li>))}</ul></section>
        <DepartmentAnalytics />
        <RegionalAnalytics />
        <div className="card p-4"><h2 className="font-bold">{tr("sources")}</h2>
          <p className="text-sm text-muted mt-2">Federal/Provincial PPRA · EPADS · Dawn · Jang · Nawaiwaqt · Express</p></div>
      </aside>

      {buyer && (
        <div className="fixed inset-0 bg-black/40 z-50 flex justify-end" onClick={() => setBuyer(null)}>
          <div className="bg-white w-full max-w-md h-full overflow-auto p-5" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Buyer intelligence">
            <button className="btn-ghost float-right" onClick={() => setBuyer(null)}>{tr("close")}</button>
            <h2 className="text-lg font-bold pr-20">{buyer}</h2>
            <span className="badge bg-amber-50 text-amber2 mt-2">SAMPLE BUYER INTELLIGENCE</span>
            <dl className="text-sm space-y-2 mt-4">
              <div>Active tenders: <b className="mono">{buyerRows.length}</b></div>
              <div>Total volume: <b className="mono">{fmtPKR(buyerRows.reduce((a, t) => a + t.estimatedCost, 0))}</b></div>
              <div>Average value: <b className="mono">{fmtPKR(Math.round(buyerRows.reduce((a, t) => a + t.estimatedCost, 0) / Math.max(1, buyerRows.length)))}</b></div>
              <div>Provinces: {Array.from(new Set(buyerRows.map((t) => t.province))).join(", ")}</div>
              <div>Corrigendums: <b className="mono">{buyerRows.reduce((a, t) => a + t.corrigendums.length, 0)}</b></div>
            </dl>
            <p className="text-xs text-muted mt-3">Historical award pattern live award notices ingest honay par ayega — koi winner claim nahi kiya gaya.</p>
            <div className="grid gap-2 mt-4">
              {buyerRows.map((t) => (
                <button key={t.id} className="card p-3 text-left" onClick={() => { setBuyer(null); setSel(t); }}>
                  <b className="text-sm">{t.title}</b>
                  <div className="mono text-xs text-muted mt-1">{fmtPKR(t.estimatedCost)} · {countdown(t.closing, now)}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {sel && selScore && (
        <div className="fixed inset-0 bg-black/40 z-50 flex justify-end" onClick={() => setSel(null)}>
          <div className="bg-white w-full max-w-3xl h-full overflow-auto p-5" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Tender detail">
            <button className="btn-ghost float-right" onClick={() => setSel(null)}>{tr("close")}</button>
            <h2 className="text-xl font-bold pr-20">{sel.title}</h2>
            <div className="grid md:grid-cols-2 gap-4 mt-4">
              <div className="card p-4"><h3 className="font-bold">{tr("structured")}</h3>
                <dl className="text-sm space-y-2 mt-3">
                  <div>{tr("department")}: <button className="font-semibold text-indigo2 underline" onClick={() => { setSel(null); setBuyer(sel.department); }}>{sel.department}</button></div>
                  <div>{tr("district")}: {sel.district}, {sel.province}</div>
                  <div className="font-urdu" dir="rtl" lang="ur">{sel.titleUrdu}</div>
                  <div>{sel.scope}</div>
                  <div className="mono">ID {sel.id} · {sel.pecCategory} {sel.pecCodes.join(" ")}</div>
                  <div className="mono">{tr("estimatedFull")}: {fmtPKR(sel.estimatedCost)}</div>
                  <div className="mono">CDR 2%: {fmtPKR(Math.round(sel.estimatedCost * 0.02))} · 5%: {fmtPKR(Math.round(sel.estimatedCost * 0.05))}</div>
                  <div className="mono">{tr("tenderFee")}: {fmtPKR(sel.tenderFee)}</div>
                  <div>{tr("closing")}: <span className="mono text-crimson font-bold">{new Date(sel.closing).toLocaleString("en-PK")}</span> <span className="mono badge bg-red-50 text-crimson">{countdown(sel.closing, now)}</span></div>
                  <div>Opening: <span className="mono">{new Date(sel.opening).toLocaleString("en-PK")}</span></div>
                  <div><MatchBadge tender={sel} score={selScore.score} reasons={selScore.reasons} />
                    <ul className="text-xs text-muted mt-1 space-y-0.5">{selScore.reasons.map((r) => <li key={r}>✓ {r}</li>)}</ul></div>
                  {sel.corrigendums.length > 0 && (
                    <div className="border border-red-200 bg-red-50 rounded-card p-3">
                      <b className="text-crimson text-sm">{tr("corrigendumHistory")}</b>
                      <ul className="text-sm mt-1 space-y-1">{sel.corrigendums.map((c, i) => <li key={i}><span className="mono">{c.date}</span> — {c.note}</li>)}</ul>
                    </div>
                  )}
                </dl></div>
              <div className="card p-4"><h3 className="font-bold">{tr("originalProof")}</h3>
                <div className="overflow-auto border border-dashed border-line rounded-md">
                  <div className="p-6 text-center text-muted origin-top-left" style={{ transform: `scale(${zoom})` }}>
                    <p className="font-urdu text-lg text-ink" dir="rtl" lang="ur">{sel.titleUrdu}</p>
                    <p className="text-sm mt-2">{sel.department} · {sel.district}</p>
                    <p className="mono text-xs mt-1">{sel.id} · {sel.source}</p>
                    <p className="text-xs mt-3">SAMPLE cutout frame — asal newspaper/official notice image e-paper ingestion ke baad yahan ayegi.</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  <button className="btn-ghost" onClick={() => setZoom((z) => Math.min(2, +(z + 0.2).toFixed(2)))}>Zoom +</button>
                  <button className="btn-ghost" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(2)))}>Zoom −</button>
                  <button className="btn-ghost" onClick={() => setZoom(1)}>Reset</button>
                  <button className="btn-ghost" onClick={() => downloadSummary(sel)}>Download summary</button>
                </div>
                <div className="flex flex-col gap-2 mt-4">
                  <button className="btn" onClick={() => addToBidRoom(sel)}>{tr("addBidRoom")}</button>
                  <Link className="btn-ghost text-center" href="/dashboard/bid-room">Open Bid Room</Link>
                  <a className="btn-ghost text-center" target="_blank" rel="noopener noreferrer"
                    href={`https://wa.me/?text=${encodeURIComponent(`${sel.title}\n${sel.department}, ${sel.district}\nEst. ${fmtPKR(sel.estimatedCost)} · CDR ${sel.cdrPercent}% ${fmtPKR(Math.round(sel.estimatedCost * sel.cdrPercent / 100))}\nPEC ${sel.pecCategory} ${sel.pecCodes.join(" ")}\nClosing ${new Date(sel.closing).toLocaleString("en-PK")} (${countdown(sel.closing, now)})\n${typeof window !== "undefined" ? window.location.href : ""}`)}`}>{tr("shareWhatsApp")}</a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
