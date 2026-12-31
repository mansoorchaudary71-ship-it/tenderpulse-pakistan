"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n";
import { tenders, fmtPKR, type Tender } from "@/lib/data";
import { AwardTracking, CorrigendumBadge, DepartmentAnalytics, MatchBadge, RegionalAnalytics, StatusBadge } from "@/components/Intelligence";
import heroImg from "@/public/hero-pakistan.svg";
import robotImg from "@/public/ai-robot.svg";
import { closingWithin, countdown, loadProfile, matchScore, type FirmProfile } from "@/lib/match";
import { GlideTabs, VelocityTilt } from "@/components/Transitions";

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
  const [active, setActive] = useState(7);
  const series: Record<number, number[]> = { 7: [3, 5, 4, 7, 6, 9, 8], 30: [2, 4, 3, 6, 5, 8, 7, 9, 8, 10], 90: [1, 3, 2, 4, 5, 4, 6, 7, 6, 8, 9, 10] }; // SAMPLE demo series, labelled in UI
  const pts = series[range];
  const max = 10, w = 360, h = 150;
  const xy = pts.map((v, i) => [20 + i * ((w - 40) / (pts.length - 1)), h - 16 - (v / max) * (h - 38)] as const);
  const smooth = (pts2: readonly (readonly [number, number])[]) => pts2.map(([x, y], i) => {
    if (i === 0) return `M ${x},${y}`;
    const [px, py] = pts2[i - 1]; const cx = (px + x) / 2;
    return `C ${cx},${py} ${cx},${y} ${x},${y}`;
  }).join(" ");
  const line = xy.map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <div>
      <div className="flex justify-end mb-1">
        <GlideTabs label="Chart range" value={String(range)} onChange={(v) => setRange(Number(v) as 7 | 30 | 90)}
          options={([7, 30, 90] as const).map((r) => ({ value: String(r), label: `${r}d` }))} />
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={`Sample tender trend, last ${range} days`}>
        <defs><linearGradient id="tpArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#087F65" stopOpacity=".28" /><stop offset="100%" stopColor="#087F65" stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="16" x2={w - 12} y1={h * f} y2={h * f} stroke="#E2E8F0" />)}
        <path d={`${smooth(xy)} L ${w - 20},${h - 16} L 20,${h - 16} Z`} fill="url(#tpArea)" />
        <path d={smooth(xy)} fill="none" stroke="#2563EB" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        <path d={smooth(xy.map(([x,y])=>[x,y+18] as const))} fill="none" stroke="#16A34A" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
        {["4K","3K","2K","1K","0"].map((v,i)=><text key={v} x="2" y={24+i*28} fontSize="9" fill="#64748B">{v}</text>)}
        {["Dec 1","Dec 7","Dec 14","Dec 21","Dec 31"].map((v,i)=><text key={v} x={28+i*76} y={h-2} fontSize="9" fill="#64748B">{v}</text>)}
        {xy[active] && <g pointerEvents="none"><line x1={xy[active][0]} x2={xy[active][0]} y1="14" y2={h-16} stroke="#CBD5E1" strokeDasharray="3 3"/><rect x={Math.min(w-86,Math.max(24,xy[active][0]-34))} y="12" width="68" height="36" rx="8" fill="#102B3F"/><text x={Math.min(w-52,Math.max(58,xy[active][0]))} y="27" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">{pts[active]} sample</text><text x={Math.min(w-52,Math.max(58,xy[active][0]))} y="41" textAnchor="middle" fontSize="8" fill="#CBD5E1">point {active+1} · {range}d</text></g>}
        {xy.map(([x, y], i) => <g key={i} onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} className="cursor-pointer"><circle cx={x} cy={y} r="13" fill="transparent"/><circle cx={x} cy={y} r={active===i?5.5:3.5} fill={active===i?"#087F65":"#102B3F"} stroke="#fff" strokeWidth="1.8"><title>Sample point {i + 1}: {pts[i]} tenders</title></circle></g>)}
      </svg>
    </div>
  );
}

function Doughnut({ rows }: { rows: [string, number][] }) {
  // 3D extruded pie: elliptical top faces + darker side walls, hover/focus lift.
  const palette: [string, string][] = [
    ["#2563EB", "#1E40AF"], ["#16A34A", "#166534"], ["#8B5CF6", "#6D28D9"],
    ["#F59E0B", "#B45309"], ["#94A3B8", "#64748B"],
  ];
  const [active, setActive] = useState<number | null>(null);
  const total = Math.max(1, rows.reduce((a, [, v]) => a + v, 0));
  let acc = 0;
  const segs = rows.map(([name, v], i) => {
    const start = (acc / total) * 360; acc += v; const end = (acc / total) * 360;
    return { name, v, top: palette[i % palette.length][0], side: palette[i % palette.length][1], start, end, mid: (start + end) / 2 };
  });
  const cx = 84, cy = 62, rx = 66, ry = 42, irx = 36, iry = 23, depth = 15;
  const pt = (a: number, rX: number, rY: number, dy = 0) =>
    [cx + rX * Math.cos((a - 90) * Math.PI / 180), cy + dy + rY * Math.sin((a - 90) * Math.PI / 180)] as const;
  const topPath = (a0: number, a1: number) => {
    const e = Math.min(a1, a0 + 359.9), large = e - a0 > 180 ? 1 : 0;
    const [x0, y0] = pt(a0, rx, ry), [x1, y1] = pt(e, rx, ry);
    const [ix1, iy1] = pt(e, irx, iry), [ix0, iy0] = pt(a0, irx, iry);
    return `M ${x0} ${y0} A ${rx} ${ry} 0 ${large} 1 ${x1} ${y1} L ${ix1} ${iy1} A ${irx} ${iry} 0 ${large} 0 ${ix0} ${iy0} Z`;
  };
  const sidePath = (a0: number, a1: number) => {
    const e = Math.min(a1, a0 + 359.9), large = e - a0 > 180 ? 1 : 0;
    const [x0, y0] = pt(a0, rx, ry), [x1, y1] = pt(e, rx, ry);
    const [bx1, by1] = pt(e, rx, ry, depth), [bx0, by0] = pt(a0, rx, ry, depth);
    return `M ${x0} ${y0} A ${rx} ${ry} 0 ${large} 1 ${x1} ${y1} L ${bx1} ${by1} A ${rx} ${ry} 0 ${large} 0 ${bx0} ${by0} Z`;
  };
  const shown = active !== null ? segs[active] : segs.slice().sort((a, b) => b.v - a.v)[0];
  const pct = (v: number) => Math.round((v / total) * 100);
  return (
    <div>
      <div className="flex flex-col items-start gap-2 min-[420px]:flex-row min-[420px]:items-center min-[420px]:gap-3">
        <svg viewBox="0 0 168 132" className="w-[138px] shrink-0 overflow-visible" role="group" aria-label="Sample tenders by province, 3D pie chart. Tab through segments or use the legend.">
          <ellipse cx={cx} cy={cy + depth + ry - 4} rx={rx - 4} ry={13} fill="#0F172A" opacity="0.14" />
          {segs.map((sg, i) => {
            const lift = active === i;
            const dx = lift ? Math.cos((sg.mid - 90) * Math.PI / 180) * 7 : 0;
            const dy = lift ? Math.sin((sg.mid - 90) * Math.PI / 180) * 5 - 7 : 0;
            return (
              <g
                key={sg.name}
                tabIndex={0}
                role="button"
                aria-label={`${sg.name}: ${sg.v} sample tenders, ${pct(sg.v)} percent`}
                aria-pressed={lift}
                className="cursor-pointer outline-none"
                style={{
                  transform: `translate(${dx}px, ${dy}px) scale(${lift ? 1.045 : 1})`,
                  transformOrigin: `${cx}px ${cy}px`,
                  transition: "transform .35s cubic-bezier(.16,1,.3,1), filter .35s",
                  filter: lift ? "drop-shadow(0 12px 10px rgba(15,23,42,.35)) brightness(1.07)" : "drop-shadow(0 3px 3px rgba(15,23,42,.18))",
                }}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(i)}
              >
                <path d={sidePath(sg.start, sg.end)} fill={sg.side} />
                <path d={topPath(sg.start, sg.end)} fill={sg.top} stroke="#FFFFFF" strokeWidth={lift ? 2.4 : 1.6} strokeLinejoin="round">
                  <title>{sg.name}: {sg.v} sample ({pct(sg.v)}%)</title>
                </path>
              </g>
            );
          })}
          <text x={cx} y={cy - 1} textAnchor="middle" fontSize="19" fontWeight="800" fill="#102B3F" pointerEvents="none">{shown ? pct(shown.v) : 0}%</text>
          <text x={cx} y={cy + 14} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#475569" pointerEvents="none">{shown?.name}</text>
        </svg>
        <ul className="grid w-full grid-cols-1 gap-0.5 text-[12.5px] min-[420px]:w-auto min-[420px]:flex-1">
          {segs.map((sg, i) => (
            <li key={sg.name}>
              <button
                type="button"
                aria-pressed={active === i}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(i)}
                className={`flex w-full items-center rounded-lg px-2 py-1 text-left transition ${active === i ? "bg-[#F1F5F9] font-bold text-[#102B3F]" : "text-[#334155] hover:bg-[#F8FAFC]"}`}
              >
                <span className="mr-2 inline-block h-3 w-3 shrink-0 rounded-[4px] shadow-inner" style={{ background: `linear-gradient(180deg, ${sg.top} 55%, ${sg.side} 55%)` }} />
                {sg.name}
                <b className="mono ml-auto pl-2">{pct(sg.v)}%</b>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p aria-live="polite" className="mt-1 min-h-5 text-[12px] font-semibold text-[#475569]">
        {shown ? `${shown.name}: ${shown.v} sample tender${shown.v === 1 ? "" : "s"} · ${pct(shown.v)}% of ${total} (SAMPLE data)` : ""}
      </p>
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
  const [messages, setMessages] = useState<{role:"user"|"assistant";text:string}[]>([]);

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

  const scored = useMemo(() => tenders.map((t) => { const m = matchScore(t, profile); const hasProfile = !!(profile.pecCodes?.length || profile.pecCategory || profile.districts?.length || profile.maxValue); return { t, score: hasProfile ? m.score : t.matchScore, reasons: hasProfile ? m.reasons : t.matchReasons }; }), [profile]);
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
    ["Total Tenders", tenders.length, "#087F65", "#ECFDF5", "▤", [3, 5, 4, 7, 9], "All sample listings in preview"],
    ["Active Tenders", tenders.filter((t) => t.status !== "Closed").length, "#16A34A", "#E6F4EA", "◉", [2, 4, 5, 6, 8], "Open / new / corrigendum (sample)"],
    ["Closing Soon", tenders.filter((t) => closingWithin(t.closing, 48, now) || t.status === "Closing Soon").length, "#D97706", "#FFFBEB", "◷", [2, 3, 5, 4, 6], "48h window + closing-soon status"],
    ["Matched Alerts", scored.filter((x) => x.score >= 80).length, "#8B5CF6", "#F5F3FF", "♩", [2, 4, 4, 6, 8], "AI match 80%+ on your PEC profile"],
  ];
  const sourceRows: [string, number][] = Array.from(new Set(tenders.map((t) => t.source)))
    .map((s) => [s, tenders.filter((t) => t.source === s).length] as [string, number]).sort((a, b) => b[1] - a[1]);
  const provinceRows: [string, number][] = Array.from(new Set(tenders.map((t) => t.province)))
    .map((pr) => [pr, tenders.filter((t) => t.province === pr).length] as [string, number]);
  function askAssistant(q: string) {
    const reply = (text: string) => setMessages((m) => [...m.slice(-5), { role: "user", text: q }, { role: "assistant", text }]);
    const s = q.toLowerCase();
    const closing = tenders.filter((t) => t.status === "Closing Soon");
    const best = [...scored].sort((a, b) => b.score - a.score)[0];
    if (s.includes("closing") || s.includes("band")) reply(closing.length ? `${closing.length} sample tender closing soon hai: ${closing.map((t) => `${t.title} (${t.district})`).join("; ")}` : "Sample data mein koi closing-soon tender nahi hai.");
    else if (s.includes("match") || s.includes("best")) reply(best ? `Sab se zyada match ${best.score}% hai: ${best.t.title} — ${best.reasons.join(", ")}.` : "Match data available nahi hai.");
    else if (s.includes("corrigendum")) reply(`${tenders.filter((t) => t.corrigendums.length).length} sample tender par corrigendum linked hai. Details card mein dekhein.`);
    else if (s.includes("cdr")) reply("CDR aam tor par estimated cost ka 2% ya 5% hota hai — exact % official notice se verify karein. Tools page par calculator hai.");
    else reply(`Sample data mein ${tenders.length} tenders hain (${provinceRows.map(([p, v]) => `${p} ${v}`).join(", ")}). Closing, match ya corrigendum poochein.`);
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
        <section className="tp-hero tp-hero-premium relative min-h-[210px] overflow-hidden rounded-[18px] border border-[#E2E8F0] bg-white lg:h-[224px]">
          <img src={heroImg.src} alt="Faisal Mosque, Pakistan flag and emerald 3D map of Pakistan" className="tp-hero-img absolute inset-0 h-full w-full object-cover object-[70%_30%]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,.97)_0%,rgba(255,255,255,.92)_30%,rgba(255,255,255,.35)_48%,rgba(255,255,255,0)_62%)]" />
          <span className="absolute right-3 top-3 z-10 rounded-full bg-white/85 px-2 py-0.5 text-[9px] font-bold tracking-[.12em] text-[#087F65] shadow-sm backdrop-blur">SAMPLE PREVIEW</span>
          <div className="hero-rise relative z-10 max-w-[560px] px-5 py-6 sm:px-8 lg:py-7">
            <h2 className="text-[32px] font-bold leading-[1.06] tracking-[-.035em] sm:text-[40px]" style={{ color: "#102B3F" }}>Good afternoon, <span style={{ color: "#087F65" }}>Mansoor</span></h2>
            <p className="mt-2.5 max-w-[440px] text-[15.5px] leading-[1.5] text-[#334155]">Discover the latest tenders, monitor deadlines,<br className="hidden sm:block" /> and get AI-powered recommendations.</p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link className="inline-flex items-center gap-2 rounded-full bg-[#087F65] px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_8px_18px_rgba(8,127,101,.28)] transition hover:-translate-y-0.5 hover:bg-[#066B55]" href="/dashboard/bid-room"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg> Explore Tenders <span aria-hidden>→</span></Link>
              <Link className="inline-flex items-center gap-2 rounded-full border border-[#B9CBD6] bg-white/90 px-5 py-2.5 text-[13.5px] font-semibold text-[#102B3F] shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-[#087F65]" href="/dashboard/alerts"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></svg> Create Alert</Link>
            </div>
          </div>
          <p className="absolute bottom-5 right-6 z-10 hidden rounded-2xl bg-white/75 px-3.5 py-2 text-right text-[17px] shadow-sm backdrop-blur-md font-bold italic leading-[1.2] text-[#102B3F] [text-shadow:0_1px_10px_rgba(255,255,255,.9)] md:block">Smarter Insights.<br/><span className="text-[#087F65]">Greater Opportunities.</span></p>
        </section>

        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map(([l, v, c, bg, icon, spark, desc], i) => (
            <VelocityTilt key={l} className={`card tp-stat tp-kpi min-w-0 overflow-hidden p-3.5 pop-in sm:p-4 ${i===2?"tp-warm":""}`} style={{ animationDelay: `${i * 0.08}s`, ["--accent" as string]: c, ["--accentbg" as string]: bg }}>
              <div className="flex items-center gap-3.5">
                <span className="tp-kpi-icon grid h-[54px] w-[54px] sm:h-[62px] sm:w-[62px] shrink-0 place-items-center rounded-[15px] text-white" style={{ background: `linear-gradient(145deg, ${["#3B82F6","#10B981","#F59E0B","#8B5CF6"][i]}, ${c})` }} aria-hidden><svg width="31" height="31" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{i===0?<><path d="M6 2h8l4 4v16H6z" fill="currentColor" opacity=".18"/><path d="M14 2v4h4M9 11h6M9 15h6M9 19h4"/></>:i===1?<><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.8 4.8a10.2 10.2 0 0 0 0 14.4M19.2 4.8a10.2 10.2 0 0 1 0 14.4"/></>:i===2?<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></>:<><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" fill="currentColor" opacity=".2"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></>}</svg></span>
                <span className="min-w-0">
                  <span className="block text-[33px] font-bold leading-none tracking-[-.03em] text-[#102B3F]"><CountUp value={v} /></span>
                  <span className="mt-1 block text-[12.5px] leading-tight sm:text-[13px] font-medium text-[#334155]">{l}</span>
                  <span className="mt-1 block text-[11px] font-bold" style={{ color: c }}>↑ SAMPLE trend</span>
                </span>
                <svg viewBox="0 0 92 42" className="ml-auto hidden w-[86px] shrink-0 self-end min-[520px]:block" role="img" aria-label="Sample trend">
                  <defs><linearGradient id={`kpiFill${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c} stopOpacity=".22"/><stop offset="100%" stopColor={c} stopOpacity="0"/></linearGradient></defs>
                  <polygon points={`2,40 ${spark.map((n,j)=>`${4+j*21},${36-n*3.4}`).join(" ")} 88,40`} fill={`url(#kpiFill${i})`} />
                  <polyline points={spark.map((n, j) => `${4 + j * 21},${36 - n * 3.4}`).join(" ")} fill="none" stroke={c} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
                </svg>
              </div>
              <p className="mt-2.5 border-t border-slate-100 pt-2 text-[11px] leading-snug text-slate-500">{desc} <span className="font-bold text-slate-400">· SAMPLE</span></p>
            </VelocityTilt>
          ))}
        </div>

        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-[1.5fr_1.18fr_.82fr_1fr]">
          <section className="card tp-panel tp-dash-panel min-w-0 p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="text-[15px] font-bold"><span className="mr-2 text-[#087F65]">▥</span>Tender Analytics</h2></div><span className="text-[11px] font-semibold text-[#64748B]">SAMPLE</span></div>
            <LineChart /><p className="-mt-1 flex gap-4 text-[11px] text-[#475569]"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#2563EB]"/>Total Tenders</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#16A34A]"/>Active Tenders</span></p></section>
          <section className="card tp-panel tp-dash-panel min-w-0 p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="text-[15px] font-bold"><span className="mr-2 text-[#087F65]">◉</span>Tender Distribution</h2></div><span className="badge status-closing">SAMPLE</span></div>
            <div className="mt-2"><Doughnut rows={provinceRows} /></div></section>
          <section className="card tp-panel tp-dash-panel min-w-0 p-4"><h2 className="text-[15px] font-bold"><span className="mr-2 text-[#087F65]">⚡</span>Quick Actions</h2>
            <div className="grid grid-cols-2 gap-2.5 mt-3 text-center text-[13px] font-semibold">
              <Link className="tp-quick" href="/dashboard"><span aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4a7 7 0 1 0 4.9 12.3L21 21"/></svg></span>Search Tenders</Link>
              <Link className="tp-quick" href="/dashboard/alerts"><span aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/></svg></span>Create Alert</Link>
              <Link className="tp-quick" href="/dashboard/bid-room"><span aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg></span>My Watchlist</Link>
              <Link className="tp-quick" href="/dashboard/tools"><span aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg></span>View Reports</Link>
            </div></section>
          <section className="card tp-panel tp-dash-panel min-w-0 p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="text-[15px] font-bold"><span className="mr-2 text-[#087F65]">↻</span>Recent Activity</h2></div><span className="text-[11px] font-bold text-[#087F65]">View All →</span></div>
            <ul className="tp-activity mt-2 space-y-0 text-[12.5px] leading-snug">
              <li><span className="tp-dot" style={{ background: "#16A34A" }}>✓</span><span><span className="flex justify-between gap-2"><b>New Matching Tender</b><small className="text-[#94A3B8]">2m ago</small></span><span className="text-[#64748B]">Road Construction · Punjab (sample)</span></span></li>
              <li><span className="tp-dot" style={{ background: "#2563EB" }}>✉</span><span><span className="flex justify-between gap-2"><b>Tender Update</b><small className="text-[#94A3B8]">15m ago</small></span><span className="text-[#64748B]">Closing date extended (sample)</span></span></li>
              <li><span className="tp-dot" style={{ background: "#0EA5E9" }}>i</span><span><span className="flex justify-between gap-2"><b>New Notice</b><small className="text-[#94A3B8]">1h ago</small></span><span className="text-[#64748B]">{tenders.length} sample tenders from PPRA</span></span></li>
              <li><span className="tp-dot" style={{ background: "#F59E0B" }}>♛</span><span><span className="flex justify-between gap-2"><b>Tender Awarded</b><small className="text-[#94A3B8]">2h ago</small></span><span className="text-[#64748B]">Bid Room · <span className="mono">{bidCount}</span> shortlisted</span></span></li>
            </ul></section>
        </div>

        <div className="mt-3 grid items-stretch gap-3 xl:grid-cols-[1fr_300px]">
        <section className="card tp-panel min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-3.5"><h2 className="text-[15px] font-bold"><span className="mr-2 text-[#087F65]">▤</span>Latest Tenders <span className="ml-1 text-[10px] font-bold tracking-wide text-[#94A3B8]">SAMPLE · {list.length}/{tenders.length}</span></h2><Link className="text-[12px] font-bold text-[#087F65] hover:underline" href="/tenders">View All Tenders →</Link></div>
          <div className="grid gap-2.5 p-3 md:hidden">
            {list.map(({ t, score }) => (
              <article key={t.id} className="tp-mobile-tender">
                <button className="block w-full text-left" onClick={() => { setSel(t); setZoom(1); }}>
                  <span className="flex items-start justify-between gap-2"><b className="text-[14px] leading-snug text-[#102B3F]">{t.title.replace(/^Sample: /,"").replace(/ \(preview listing\)$/,"")}</b><span className="shrink-0 rounded-md bg-[#E6F4EA] px-2 py-1 text-[12px] font-bold text-[#15803D]">{score}%</span></span>
                  <span className="mt-1 block text-[12.5px] text-slate-500">{t.department.replace(/^Sample: /,"")} · {t.province}</span>
                </button>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px]">
                  <span className="mono font-bold text-[#102B3F]">PKR {(t.estimatedCost/1e6).toFixed(t.estimatedCost%1e6?1:0)}M</span>
                  <span className="mono text-slate-500">Closes {new Date(t.closing).toLocaleDateString("en-GB",{day:"numeric",month:"short"})}</span>
                  <StatusBadge status={t.status === "Corrigendum Updated" ? "Extended" : t.status} />
                </div>
                <div className="mt-2.5 flex gap-2">
                  <button className="tp-touch flex-1 rounded-full bg-[#087F65] px-3 text-[13px] font-bold text-white" onClick={() => addToBidRoom(t)}>+ Bid Room</button>
                  <button className="tp-touch flex-1 rounded-full border border-slate-200 bg-white px-3 text-[13px] font-bold text-[#102B3F]" onClick={() => { setSel(t); setZoom(1); }}>Details ›</button>
                </div>
              </article>
            ))}
            {!list.length && <p className="p-2 text-sm text-muted">{tr("noMatch")}</p>}
          </div>
          <div className="hidden overflow-x-auto md:block"><table className="tp-table">
            <thead><tr><th>Tender Title</th><th>Department</th><th>Province</th><th>Estimated Value</th><th>Closing Date</th><th>Match Score</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {list.map(({ t, score, reasons }) => (
                <tr key={t.id}>
                  <td><span className="mr-2 text-[#2563EB]" aria-hidden>▤</span><button className="text-left font-medium hover:text-[#087F65]" style={{ color: "#102B3F" }} onClick={() => { setSel(t); setZoom(1); }}>{t.title.replace(/^Sample: /,"").replace(/ \(preview listing\)$/,"")}</button>
                    </td>
                  <td><button className="font-medium hover:text-[#087F65] hover:underline" onClick={() => setBuyer(t.department)}>{t.department.replace(/^Sample: /,"")}</button></td>
                  <td>{t.province}</td>
                  <td className="mono whitespace-nowrap font-semibold text-[#102B3F]">PKR {t.estimatedCost>=1e7?`${(t.estimatedCost/1e6).toFixed(t.estimatedCost%1e6?1:0)}M`:fmtPKR(t.estimatedCost).replace("PKR ","")}</td>
                  <td className="mono whitespace-nowrap">{new Date(t.closing).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})}</td>
                  <td><span title={reasons.join(", ")} className="inline-block min-w-[52px] rounded-md bg-[#E6F4EA] px-2 py-1 text-center text-[12px] font-bold text-[#15803D]">{score}%</span></td>
                  <td className="whitespace-nowrap"><StatusBadge status={t.status === "Corrigendum Updated" ? "Extended" : t.status} /> <CorrigendumBadge tender={t} /></td>
                  <td className="whitespace-nowrap"><span className="flex gap-1"><button aria-label={tr("addBidRoom")} title={tr("addBidRoom")} className="mr-1 grid h-8 w-8 place-items-center rounded-full bg-[#ECFDF5] font-bold text-[#087F65] transition hover:bg-[#087F65] hover:text-white" onClick={() => addToBidRoom(t)}>+</button><button aria-label="Details" title="Details" className="grid h-8 w-8 place-items-center rounded-full border border-[#E2E8F0] text-[#475569] transition hover:border-[#087F65] hover:text-[#087F65]" onClick={() => { setSel(t); setZoom(1); }}>›</button></span></td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={8} className="text-muted">{tr("noMatch")}</td></tr>}
            </tbody>
          </table></div>
        </section>
        <section className="card tp-ai relative overflow-hidden p-4">
          <div className="flex items-center gap-2"><span className="text-[#087F65]">✦</span><h2 className="text-[15px] font-bold">AI Assistant</h2><span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#087F65]">Beta · DEMO</span></div>
          <div className="relative mt-1 min-h-[148px]">
            <img src={robotImg.src} alt="Friendly AI assistant robot" className="absolute -left-3 bottom-0 h-[152px] w-[122px] object-cover object-top [mask-image:linear-gradient(to_bottom,black_88%,transparent)]" />
            <div className="absolute right-0 top-3 w-[132px] rounded-[14px] rounded-bl-[4px] border border-[#DCE8E2] bg-white p-3 text-[12.5px] leading-snug text-[#102B3F] shadow-[0_8px_20px_rgba(16,43,63,.10)]">Find tenders matching your preferences?</div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["Closing soon?", "Best match?", "Corrigendum?"].map((q) => (
              <button key={q} className="rounded-full border border-[#DCE8E2] bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-[#475569] hover:border-[#087F65] hover:text-[#087F65]" onClick={() => { setAsk(q); askAssistant(q); }}>{q}</button>
            ))}
          </div>
          <form className="mt-2.5 flex gap-2" onSubmit={(e) => { e.preventDefault(); askAssistant(ask); }}>
            <input className="!min-h-[40px] !rounded-full !py-2" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Sawal likhein…" aria-label="Ask demo assistant" />
            <button className="shrink-0 rounded-full bg-[#087F65] px-4 text-[13px] font-bold text-white shadow-[0_8px_18px_rgba(8,127,101,.25)] transition hover:bg-[#066B55]" type="submit">Ask AI →</button>
          </form>
          {messages.length > 0 && <div className="tp-chat mt-2.5 space-y-2" role="log" aria-live="polite">{messages.map((m,i)=><p key={i} className={m.role==="user"?"tp-bubble-user":"tp-bubble-ai"}>{m.text}</p>)}</div>}
          <p className="mt-2 text-[10px] text-[#64748B]">Demo jawab SAMPLE data se banta hai — live AI model nahi chalta.</p>
        </section>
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
        <section className="card tp-panel tp-dash-panel min-w-0 p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="font-bold">Tender Sources</h2><p className="text-xs text-muted">PPRA, EPADS and newspaper share (sample)</p></div><span className="badge status-closing">SAMPLE</span></div>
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
