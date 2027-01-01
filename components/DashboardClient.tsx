"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n";
import { tenders, fmtPKR, type Tender } from "@/lib/data";
import { AwardTracking, CorrigendumBadge, DepartmentAnalytics, MatchBadge, RankedBarList, RegionalAnalytics, StatusBadge, fmtCompactPKR } from "@/components/Intelligence";
import heroImg from "@/public/hero-pakistan.svg";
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
    <svg viewBox="0 0 240 240" className="mx-auto w-full max-w-[220px] sm:max-w-[240px]" role="img" aria-label="Schematic map of Pakistan with tender provinces">
      <path d="M105 18 L138 30 L158 58 L178 82 L196 118 L188 152 L168 188 L142 222 L112 228 L88 202 L52 188 L34 150 L44 108 L66 76 L84 44 Z"
        fill="#0B7A43" stroke="#065F46" strokeWidth="2" />
      <path d="M84 44 L118 86 L104 140 L88 202 M118 86 L178 82 M104 140 L168 188 M66 76 L118 86" stroke="#1d5c46" fill="none" strokeWidth="1.5" />
      {dots.map(([name, x, y]) => (
        <g key={name} className="tp-mapdot"><title>{name}: {counts(name)} tender(s) — hover marker</title>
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
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={`Tender trend, last ${range} days`}>
        <defs><linearGradient id="tpArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#087F65" stopOpacity=".28" /><stop offset="100%" stopColor="#087F65" stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="16" x2={w - 12} y1={h * f} y2={h * f} stroke="#E2E8F0" />)}
        <path d={`${smooth(xy)} L ${w - 20},${h - 16} L 20,${h - 16} Z`} fill="url(#tpArea)" />
        <path d={smooth(xy)} fill="none" stroke="#2563EB" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        <path d={smooth(xy.map(([x,y])=>[x,y+18] as const))} fill="none" stroke="#16A34A" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
        {["4K","3K","2K","1K","0"].map((v,i)=><text key={v} x="2" y={24+i*28} fontSize="9" fill="#64748B">{v}</text>)}
        {["Dec 1","Dec 7","Dec 14","Dec 21","Dec 31"].map((v,i)=><text key={v} x={28+i*76} y={h-2} fontSize="9" fill="#64748B">{v}</text>)}
        {xy[active] && <g pointerEvents="none"><line x1={xy[active][0]} x2={xy[active][0]} y1="14" y2={h-16} stroke="#CBD5E1" strokeDasharray="3 3"/><rect x={Math.min(w-86,Math.max(24,xy[active][0]-34))} y="12" width="68" height="36" rx="8" fill="#102B3F"/><text x={Math.min(w-52,Math.max(58,xy[active][0]))} y="27" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">{pts[active]} tenders</text><text x={Math.min(w-52,Math.max(58,xy[active][0]))} y="41" textAnchor="middle" fontSize="8" fill="#CBD5E1">point {active+1} · {range}d</text></g>}
        {xy.map(([x, y], i) => <g key={i} onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} className="cursor-pointer"><circle cx={x} cy={y} r="13" fill="transparent"/><circle cx={x} cy={y} r={active===i?5.5:3.5} fill={active===i?"#087F65":"#102B3F"} stroke="#fff" strokeWidth="1.8"><title>Point {i + 1}: {pts[i]} tenders</title></circle></g>)}
      </svg>
    </div>
  );
}

function Doughnut({ rows }: { rows: [string, number][] }) {
  // Reference-style 3D infographic pie: every province is a tall extruded
  // annular segment. Segment angle AND extrusion height both encode its
  // share of estimated tender value; hover/focus/click lifts and enlarges it.
  const [active, setActive] = useState<number | null>(null);
  const total = Math.max(1, rows.reduce((a, [, v]) => a + v, 0));
  const ranked = [...rows].sort((a, b) => b[1] - a[1]);
  // Arrange the five provinces like the reference infographic (small green
  // slice at the top, largest purple slice on the right, blue/orange at the
  // front, red at upper-left) while keeping angles/heights data-true.
  const arranged = ranked.length === 5
    ? [ranked[3], ranked[4], ranked[0], ranked[1], ranked[2]]
    : ranked;
  const palette = [
    { top: "#F43F5E", side: "#BE123C", cut: "#9F1239" }, // red
    { top: "#65C51F", side: "#3F8F0B", cut: "#357A09" }, // green
    { top: "#C77DDB", side: "#9B59B6", cut: "#7E3FA3" }, // purple
    { top: "#55B9DC", side: "#2589C7", cut: "#1D6FA8" }, // blue
    { top: "#F6A83B", side: "#E67E22", cut: "#C75B12" }, // orange
    { top: "#2DD4BF", side: "#0F766E", cut: "#115E59" },
  ];
  let acc = ranked.length === 5 ? 271 : 0;
  const segs = arranged.map(([name, v], i) => {
    const share = v / total;
    const start = acc; acc += share * 360; const end = acc;
    return {
      name, v, share, start, end, mid: (start + end) / 2,
      height: 30 + share * 165,
      ...palette[i % palette.length],
    };
  });
  const cx = 180, baseY = 198, rx = 116, ry = 60, irx = 50, iry = 26;
  const pt = (a: number, rX: number, rY: number, dy = 0) =>
    [cx + rX * Math.cos((a - 90) * Math.PI / 180), baseY + dy + rY * Math.sin((a - 90) * Math.PI / 180)] as const;
  const arcPath = (a0: number, a1: number, rX: number, rY: number, dy: number) => {
    const e = Math.min(a1, a0 + 359.9), large = e - a0 > 180 ? 1 : 0;
    const [x0, y0] = pt(a0, rX, rY, dy), [x1, y1] = pt(e, rX, rY, dy);
    return { d: `M ${x0} ${y0} A ${rX} ${rY} 0 ${large} 1 ${x1} ${y1}`, x0, y0, x1, y1, large, e };
  };
  const topPath = (sg: typeof segs[number]) => {
    const outer = arcPath(sg.start, sg.end, rx, ry, -sg.height);
    const [ix1, iy1] = pt(outer.e, irx, iry, -sg.height);
    const [ix0, iy0] = pt(sg.start, irx, iry, -sg.height);
    return `${outer.d} L ${ix1} ${iy1} A ${irx} ${iry} 0 ${outer.large} 0 ${ix0} ${iy0} Z`;
  };
  const wallPath = (sg: typeof segs[number], rX: number, rY: number) => {
    const top = arcPath(sg.start, sg.end, rX, rY, -sg.height);
    const [bx1, by1] = pt(top.e, rX, rY, 0);
    const [bx0, by0] = pt(sg.start, rX, rY, 0);
    return `${top.d} L ${bx1} ${by1} A ${rX} ${rY} 0 ${top.large} 0 ${bx0} ${by0} Z`;
  };
  const cutPath = (sg: typeof segs[number], a: number) => {
    const [ox, oy] = pt(a, rx, ry, -sg.height);
    const [ix, iy] = pt(a, irx, iry, -sg.height);
    const [bix, biy] = pt(a, irx, iry, 0);
    const [box, boy] = pt(a, rx, ry, 0);
    return `M ${ox} ${oy} L ${ix} ${iy} L ${bix} ${biy} L ${box} ${boy} Z`;
  };
  const pct = (v: number) => Math.round((v / total) * 100);
  const shown = active !== null ? segs[active] : ranked.length ? segs.find((sg) => sg.name === ranked[0][0]) : undefined;
  const labelPos: [number, number][] = [[48, 118], [148, 24], [310, 82], [308, 276], [54, 276]];
  const renderOrder = segs
    .map((sg, i) => ({ sg, i }))
    .sort((a, b) => Math.sin((a.sg.mid - 90) * Math.PI / 180) - Math.sin((b.sg.mid - 90) * Math.PI / 180));
  const ordered = active === null ? renderOrder : [...renderOrder.filter(({ i }) => i !== active), ...renderOrder.filter(({ i }) => i === active)];

  return (
    <div>
      <svg viewBox="0 0 360 300" className="mx-auto w-full max-w-[360px] overflow-visible" role="group"
        aria-label="Tender value distribution by province, 3D pie chart. Hover, tap or tab through segments; taller segments hold a larger share.">
        <defs>
          {segs.map((sg, i) => (
            <linearGradient key={sg.name} id={`tpPieTop${i}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity=".38" />
              <stop offset="42%" stopColor={sg.top} />
              <stop offset="100%" stopColor={sg.side} />
            </linearGradient>
          ))}
          {segs.map((sg, i) => (
            <linearGradient key={`${sg.name}-side`} id={`tpPieSide${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={sg.top} />
              <stop offset="100%" stopColor={sg.cut} />
            </linearGradient>
          ))}
          <radialGradient id="tpPieShadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0F172A" stopOpacity=".28" />
            <stop offset="72%" stopColor="#0F172A" stopOpacity=".13" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
          </radialGradient>
        </defs>

        <ellipse cx={cx} cy={baseY + ry + 8} rx={rx + 18} ry={20} fill="url(#tpPieShadow)" />

        {ordered.map(({ sg, i }) => {
          const lift = active === i;
          const dx = lift ? Math.cos((sg.mid - 90) * Math.PI / 180) * 9 : 0;
          const dy = lift ? Math.sin((sg.mid - 90) * Math.PI / 180) * 6 - 15 : 0;
          const small = sg.share < 0.12;
          const [px, py] = small ? pt(sg.mid, 108, 56, -sg.height - 16) : pt(sg.mid, 80, 42, -sg.height);
          return (
            <g
              key={sg.name}
              tabIndex={0}
              role="button"
              aria-label={`${sg.name}: PKR ${Math.round(sg.v / 1e6)} million estimated tender value, ${pct(sg.v)} percent`}
              aria-pressed={lift}
              className="cursor-pointer outline-none"
              style={{
                transform: `translate(${dx}px, ${dy}px) scale(${lift ? 1.06 : 1})`,
                transformOrigin: `${cx}px ${baseY}px`,
                transition: "transform .42s cubic-bezier(.16,1,.3,1), filter .42s",
                filter: lift
                  ? "drop-shadow(0 22px 16px rgba(15,23,42,.38)) brightness(1.08) saturate(1.08)"
                  : "drop-shadow(0 7px 6px rgba(15,23,42,.20))",
              }}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(i)}
            >
              <path d={wallPath(sg, rx, ry)} fill={`url(#tpPieSide${i})`} />
              <path d={wallPath(sg, irx, iry)} fill={sg.cut} opacity=".92" />
              <path d={cutPath(sg, sg.start)} fill={sg.cut} />
              <path d={cutPath(sg, sg.end)} fill={sg.side} />
              <path d={topPath(sg)} fill={`url(#tpPieTop${i})`} stroke="#FFFFFF" strokeWidth={lift ? 2.6 : 1.7} strokeLinejoin="round">
                <title>{sg.name}: PKR {Math.round(sg.v / 1e6)}M ({pct(sg.v)}%)</title>
              </path>
              <text x={px} y={py + 7} textAnchor="middle" fontSize={small ? 16 : lift ? 23 : 20} fontWeight="800"
                fill={small ? sg.side : "#FFFFFF"} stroke={small ? "none" : "rgba(15,23,42,.18)"} strokeWidth=".6" pointerEvents="none"
                style={{ transition: "font-size .3s" }}>
                {pct(sg.v)}%
              </text>
            </g>
          );
        })}

        {segs.map((sg, i) => {
          const [lx, ly] = labelPos[i] ?? [cx + 145 * Math.cos((sg.mid - 90) * Math.PI / 180), baseY + 88 * Math.sin((sg.mid - 90) * Math.PI / 180)];
          const [sx, sy] = pt(sg.mid, 102, 53, -sg.height);
          const dotY = ly + 13;
          const elbowY = i === 1 ? dotY : sy;
          return (
            <g key={`${sg.name}-label`} pointerEvents="none" opacity={active === null || active === i ? 1 : .48}
              style={{ transition: "opacity .3s" }}>
              <polyline points={`${sx},${sy} ${lx},${elbowY} ${lx},${dotY}`} fill="none"
                stroke={active === i ? sg.side : "#334155"} strokeWidth={active === i ? 2 : 1.25} />
              <circle cx={lx} cy={dotY} r={active === i ? 5 : 4} fill={sg.top} stroke="#FFFFFF" strokeWidth="1.6" />
              <text x={lx} y={ly} textAnchor="middle" fontSize="12.5" fontWeight={active === i ? 800 : 700} fill="#334155">
                {sg.name}
              </text>
            </g>
          );
        })}
      </svg>

      <ul className="mt-1 grid grid-cols-2 gap-1 text-[12px]">
        {ranked.map(([name, v]) => {
          const i = segs.findIndex((sg) => sg.name === name);
          const sg = segs[i];
          return (
            <li key={name}>
              <button type="button" aria-pressed={active === i}
                onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}
                className={`flex w-full items-center rounded-lg px-2 py-1.5 text-left transition ${active === i ? "bg-[#F1F5F9] font-bold text-[#102B3F] shadow-sm" : "text-[#334155] hover:bg-[#F8FAFC]"}`}>
                <span className="mr-1.5 inline-block h-3 w-3 shrink-0 rounded-[4px] shadow-inner"
                  style={{ background: `linear-gradient(180deg, ${sg.top} 52%, ${sg.side} 52%)` }} />
                <span>{name}</span>
                <b className="mono ml-auto pl-1">{pct(v)}%</b>
              </button>
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="mt-1.5 min-h-5 text-center text-[12px] font-semibold text-[#475569]">
        {shown ? `${shown.name}: PKR ${Math.round(shown.v / 1e6)}M estimated value · ${pct(shown.v)}% of PKR ${Math.round(total / 1e6)}M` : ""}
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
  const [tenderTab, setTenderTab] = useState<"latest" | "all">("latest");
  const [datePreset, setDatePreset] = useState("any");
  const [dateYear, setDateYear] = useState("All");
  const [dateMonth, setDateMonth] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    setProfile(loadProfile());
    try {
      const q = new URLSearchParams(window.location.search).get("q");
      if (q) setQuery(q);
      const saved = JSON.parse(localStorage.getItem("tp-bidroom") || "[]");
      setBidCount(Array.isArray(saved) ? saved.length : 0);
    } catch { /* storage unavailable */ }
    if (window.location.hash === "#all-tenders") setTenderTab("all");
    const onHash = () => { if (window.location.hash === "#all-tenders") setTenderTab("all"); };
    window.addEventListener("hashchange", onHash);
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => { clearInterval(id); window.removeEventListener("hashchange", onHash); };
  }, []);

  const scored = useMemo(() => tenders.map((t) => { const m = matchScore(t, profile); const hasProfile = !!(profile.pecCodes?.length || profile.pecCategory || profile.districts?.length || profile.maxValue); return { t, score: hasProfile ? m.score : t.matchScore, reasons: hasProfile ? m.reasons : t.matchReasons }; }), [profile]);
  const districts = useMemo(
    () => ["All", ...Array.from(new Set(tenders.filter((t) => province === "All" || t.province === province).map((t) => t.district)))],
    [province],
  );
  const codes = useMemo(() => ["All", ...Array.from(new Set(tenders.flatMap((t) => t.pecCodes)))], []);
  const years = useMemo(() => ["All", ...Array.from(new Set(tenders.map((t) => String(new Date(t.closing).getFullYear())))).sort()], []);
  useEffect(() => { setPage(1); }, [query, source, province, district, pec, code, status, minBudget, maxBudget, minMatch, datePreset, dateYear, dateMonth, dateFrom, dateTo, tenderTab, pageSize]);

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
    const closeDate = new Date(t.closing);
    if (dateYear !== "All" && closeDate.getFullYear() !== Number(dateYear)) return false;
    if (dateMonth !== "All" && closeDate.getMonth() + 1 !== Number(dateMonth)) return false;
    if (dateFrom && closeDate < new Date(`${dateFrom}T00:00:00`)) return false;
    if (dateTo && closeDate > new Date(`${dateTo}T23:59:59`)) return false;
    if (datePreset !== "any") {
      const start = new Date(now); start.setHours(0,0,0,0);
      const end = new Date(start);
      if (datePreset === "today") end.setDate(end.getDate() + 1);
      else if (datePreset === "7d") end.setDate(end.getDate() + 7);
      else if (datePreset === "30d") end.setDate(end.getDate() + 30);
      else if (datePreset === "month") { end.setMonth(end.getMonth() + 1, 1); }
      else if (datePreset === "year") { end.setFullYear(end.getFullYear() + 1, 0, 1); }
      if (closeDate < start || closeDate >= end) return false;
    }
    if (query.trim()) {
      const hay = `${t.title} ${t.titleUrdu} ${t.department} ${t.district} ${t.province} ${t.source} ${t.category} ${t.pecCategory} ${t.pecCodes.join(" ")} ${t.id} ${t.status}`.toLowerCase();
      if (!query.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w))) return false;
    }
    return true;
  });

  const visibleList = [...list].sort((a, b) =>
    tenderTab === "latest"
      ? Number(b.t.status === "New") - Number(a.t.status === "New") || +new Date(a.t.closing) - +new Date(b.t.closing)
      : +new Date(a.t.closing) - +new Date(b.t.closing));
  const totalPages = Math.max(1, Math.ceil(visibleList.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedList = visibleList.slice((safePage - 1) * pageSize, safePage * pageSize);
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1).filter((n) => n === 1 || n === totalPages || Math.abs(n - safePage) <= 2);
  const kpis: [string, number, string, string, string, number[], string][] = [
    ["Total Tenders", tenders.length, "#087F65", "#ECFDF5", "▤", [3, 5, 4, 7, 9], "All listings"],
    ["Active Tenders", tenders.filter((t) => t.status !== "Closed").length, "#16A34A", "#E6F4EA", "◉", [2, 4, 5, 6, 8], "Open / new / corrigendum"],
    ["Closing Soon", tenders.filter((t) => closingWithin(t.closing, 48, now) || t.status === "Closing Soon").length, "#D97706", "#FFFBEB", "◷", [2, 3, 5, 4, 6], "48h window + closing-soon status"],
    ["Matched Alerts", scored.filter((x) => x.score >= 80).length, "#8B5CF6", "#F5F3FF", "♩", [2, 4, 4, 6, 8], "AI match 80%+ on your PEC profile"],
  ];
  const sourceRows: [string, number][] = Array.from(new Set(tenders.map((t) => t.source)))
    .map((s) => [s, tenders.filter((t) => t.source === s).length] as [string, number]).sort((a, b) => b[1] - a[1]);
  const distributionRows: [string, number][] = Array.from(new Set(tenders.map((t) => t.province)))
    .map((pr) => [pr, tenders.filter((t) => t.province === pr).reduce((sum, t) => sum + t.estimatedCost, 0)] as [string, number]);
  function addToBidRoom(t: Tender) {
    try {
      const saved = JSON.parse(localStorage.getItem("tp-bidroom") || "[]");
      const ids: string[] = Array.isArray(saved) ? saved.map((x: any) => x.id || x) : [];
      if (!ids.includes(t.id)) {
        saved.push({ id: t.id, stage: "Interested", note: "", docs: [false, false, false, false, false, false], tasks: [], quotes: [] });
        localStorage.setItem("tp-bidroom", JSON.stringify(saved));
        setBidCount(saved.length);
      }
      setAdded(`${t.id} added to Bid Room.`);
    } catch { setAdded("Browser storage is not available."); }
  }

  function downloadSummary(t: Tender) {
    const text = [t.title, t.titleUrdu, `ID: ${t.id}`, `Department: ${t.department}`,
      `District: ${t.district}, ${t.province}`, `Source: ${t.source}`,
      `PEC: ${t.pecCategory} ${t.pecCodes.join(" ")}`, `Estimated: ${fmtPKR(t.estimatedCost)}`,
      `CDR 2%: ${fmtPKR(Math.round(t.estimatedCost * 0.02))} | 5%: ${fmtPKR(Math.round(t.estimatedCost * 0.05))}`,
      `Tender fee: ${fmtPKR(t.tenderFee)}`, `Closing: ${t.closing}`, `Opening: ${t.opening}`,
      `Scope: ${t.scope}`, "Verify from official notice before bidding."].join("\n");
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
          <span className="absolute right-3 top-3 z-10 rounded-full bg-white/85 px-2 py-0.5 text-[9px] font-bold tracking-[.12em] text-[#087F65] shadow-sm backdrop-blur"></span>
          <div className="hero-rise relative z-10 max-w-[560px] px-5 py-6 sm:px-8 lg:py-7">
            <h2 className="text-[32px] font-bold leading-[1.06] tracking-[-.035em] sm:text-[40px]" style={{ color: "#102B3F" }}>Good afternoon, <span style={{ color: "#087F65" }}>Mansoor</span></h2>
            <p className="mt-2.5 max-w-[440px] text-[15.5px] leading-[1.5] text-[#334155]">Discover the latest tenders, monitor deadlines,<br className="hidden sm:block" /> and get AI-powered recommendations.</p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link className="inline-flex items-center gap-2 rounded-full bg-[#087F65] px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_8px_18px_rgba(8,127,101,.28)] transition hover:-translate-y-0.5 hover:bg-[#066B55]" href="#all-tenders"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg> Explore Tenders <span aria-hidden>→</span></Link>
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
                  <span className="mt-1 block text-[11px] font-bold" style={{ color: c }}>↑ trend</span>
                </span>
                <svg viewBox="0 0 92 42" className="ml-auto hidden w-[86px] shrink-0 self-end min-[520px]:block" role="img" aria-label="Trend">
                  <defs><linearGradient id={`kpiFill${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c} stopOpacity=".22"/><stop offset="100%" stopColor={c} stopOpacity="0"/></linearGradient></defs>
                  <polygon points={`2,40 ${spark.map((n,j)=>`${4+j*21},${36-n*3.4}`).join(" ")} 88,40`} fill={`url(#kpiFill${i})`} />
                  <polyline points={spark.map((n, j) => `${4 + j * 21},${36 - n * 3.4}`).join(" ")} fill="none" stroke={c} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
                </svg>
              </div>
              <p className="mt-2.5 border-t border-slate-100 pt-2 text-[11px] leading-snug text-slate-500">{desc}</p>
            </VelocityTilt>
          ))}
        </div>

        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-[1.32fr_1.38fr_.76fr_.94fr]">
          <section className="card tp-panel tp-dash-panel min-w-0 p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="text-[15px] font-bold"><span className="mr-2 text-[#087F65]">▥</span>Tender Analytics</h2></div></div>
            <LineChart /><p className="-mt-1 flex gap-4 text-[11px] text-[#475569]"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#2563EB]"/>Total Tenders</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#16A34A]"/>Active Tenders</span></p></section>
          <section className="card tp-panel tp-dash-panel min-w-0 p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="text-[15px] font-bold"><span className="mr-2 text-[#087F65]">◉</span>Tender Distribution</h2><p className="mt-0.5 text-[11px] font-medium text-[#64748B]">By estimated tender value · taller slice = larger share</p></div></div>
            <div className="mt-2"><Doughnut rows={distributionRows} /></div></section>
          <section className="card tp-panel tp-dash-panel min-w-0 p-4"><h2 className="text-[15px] font-bold"><span className="mr-2 text-[#087F65]">⚡</span>Quick Actions</h2>
            <div className="grid grid-cols-2 gap-2.5 mt-3 text-center text-[13px] font-semibold">
              <button type="button" className="tp-quick" onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); window.dispatchEvent(new Event("tp-open-search")); }}><span aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4a7 7 0 1 0 4.9 12.3L21 21"/></svg></span>Search Tenders</button>
              <Link className="tp-quick" href="/dashboard/alerts"><span aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/></svg></span>Create Alert</Link>
              <Link className="tp-quick" href="/dashboard/bid-room"><span aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg></span>My Watchlist</Link>
              <Link className="tp-quick" href="/dashboard/tools"><span aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg></span>View Reports</Link>
            </div></section>
          <section className="card tp-panel tp-dash-panel min-w-0 p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="text-[15px] font-bold"><span className="mr-2 text-[#087F65]">↻</span>Recent Activity</h2></div><Link className="inline-block py-2 text-[11px] font-bold text-[#087F65] hover:underline" href="/dashboard/notifications">View All →</Link></div>
            <ul className="tp-activity mt-2 space-y-0 text-[12.5px] leading-snug">
              <li><span className="tp-dot" style={{ background: "#16A34A" }}>✓</span><span><span className="flex justify-between gap-2"><b>New Matching Tender</b><small className="text-[#94A3B8]">2m ago</small></span><span className="text-[#64748B]">Road Construction · Punjab</span></span></li>
              <li><span className="tp-dot" style={{ background: "#2563EB" }}>✉</span><span><span className="flex justify-between gap-2"><b>Tender Update</b><small className="text-[#94A3B8]">15m ago</small></span><span className="text-[#64748B]">Closing date extended</span></span></li>
              <li><span className="tp-dot" style={{ background: "#0EA5E9" }}>i</span><span><span className="flex justify-between gap-2"><b>New Notice</b><small className="text-[#94A3B8]">1h ago</small></span><span className="text-[#64748B]">{tenders.length} tenders from PPRA</span></span></li>
              <li><span className="tp-dot" style={{ background: "#F59E0B" }}>♛</span><span><span className="flex justify-between gap-2"><b>Tender Awarded</b><small className="text-[#94A3B8]">2h ago</small></span><span className="text-[#64748B]">Bid Room · <span className="mono">{bidCount}</span> shortlisted</span></span></li>
            </ul></section>
        </div>

        <div className="mt-3 grid items-stretch gap-3">
        <section id="all-tenders" className="card tp-panel min-w-0 scroll-mt-24 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-1 pt-3.5">
            <h2 className="text-[15px] font-bold"><span className="mr-2 text-[#087F65]">▤</span>{tenderTab === "all" ? tr("tabAll") : tr("tabLatest")} <span className="ml-1 text-[10px] font-bold tracking-wide text-[#94A3B8]">{visibleList.length}/{tenders.length}</span></h2>
            <GlideTabs label="Tender list" value={tenderTab} onChange={(v) => setTenderTab(v as "latest" | "all")}
              options={[{ value: "latest", label: tr("tabLatest") }, { value: "all", label: `${tr("tabAll")} (${tenders.length})` }]} />
          </div>
          <div className="border-y border-[#E2E8F0] bg-[#F8FAFC] px-3 py-3 sm:px-4">
            <div className="grid gap-2.5 lg:grid-cols-[minmax(240px,1.5fr)_repeat(5,minmax(120px,1fr))]">
              <label className="text-[12px] font-bold text-[#475569]">{tr("searchTenders")}
                <span className="relative mt-1 block">
                  <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
                  <input type="search" value={query} onChange={(e)=>setQuery(e.target.value)} placeholder={tr("searchPlaceholder")} className="!mt-0 !min-h-[44px] !rounded-xl !bg-white !pl-9 !pr-9" />
                  {query && <button type="button" aria-label="Clear search" onClick={()=>setQuery("")} className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-lg text-[#64748B] hover:bg-slate-100">×</button>}
                </span>
              </label>
              <label className="text-[12px] font-bold text-[#475569]">{tr("dateFilter")}<select className="!min-h-[44px] !rounded-xl !bg-white" value={datePreset} onChange={(e)=>setDatePreset(e.target.value)}><option value="any">{tr("anyDate")}</option><option value="today">{tr("closingToday")}</option><option value="7d">{tr("next7")}</option><option value="30d">{tr("next30")}</option><option value="month">{tr("thisMonth")}</option><option value="year">{tr("thisYear")}</option></select></label>
              <label className="text-[12px] font-bold text-[#475569]">{tr("year")}<select className="!min-h-[44px] !rounded-xl !bg-white" value={dateYear} onChange={(e)=>setDateYear(e.target.value)}>{years.map(y=><option key={y} value={y}>{y==="All"?tr("allYears"):y}</option>)}</select></label>
              <label className="text-[12px] font-bold text-[#475569]">{tr("month")}<select className="!min-h-[44px] !rounded-xl !bg-white" value={dateMonth} onChange={(e)=>setDateMonth(e.target.value)}><option value="All">{tr("allMonths")}</option>{["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((m,i)=><option key={m} value={i+1}>{m}</option>)}</select></label>
              <label className="text-[12px] font-bold text-[#475569]">{tr("fromDate")}<input type="date" className="!min-h-[44px] !rounded-xl !bg-white" value={dateFrom} max={dateTo||undefined} onChange={(e)=>setDateFrom(e.target.value)} /></label>
              <label className="text-[12px] font-bold text-[#475569]">{tr("toDate")}<input type="date" className="!min-h-[44px] !rounded-xl !bg-white" value={dateTo} min={dateFrom||undefined} onChange={(e)=>setDateTo(e.target.value)} /></label>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#64748B]">
              <span aria-live="polite"><b className="mono text-[#102B3F]">{visibleList.length}</b> {tr("results")}{visibleList.length>0 && <> · {tr("showing")} <span className="mono">{(safePage-1)*pageSize+1}–{Math.min(safePage*pageSize,visibleList.length)}</span></>}</span>
              {(query||datePreset!=="any"||dateYear!=="All"||dateMonth!=="All"||dateFrom||dateTo) && <button type="button" className="min-h-9 rounded-full px-3 font-bold text-[#087F65] hover:bg-[#ECFDF5]" onClick={()=>{setQuery("");setDatePreset("any");setDateYear("All");setDateMonth("All");setDateFrom("");setDateTo("");}}>{tr("clearSearchDate")}</button>}
            </div>
          </div>
          <div className="grid gap-2.5 p-3 md:hidden">
            {pagedList.map(({ t, score }) => (
              <article key={t.id} className="tp-mobile-tender">
                <button className="block w-full text-left" onClick={() => { setSel(t); setZoom(1); }}>
                  <span className="flex items-start justify-between gap-2"><b className="text-[14px] leading-snug text-[#102B3F]">{t.title.replace(/^/,"").replace(/ \(preview listing\)$/,"")}</b><span className="shrink-0 rounded-md bg-[#E6F4EA] px-2 py-1 text-[12px] font-bold text-[#15803D]">{score}%</span></span>
                  <span className="mt-1 block text-[12.5px] text-slate-500">{t.department.replace(/^/,"")} · {t.province}</span>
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
            {!visibleList.length && <p className="p-2 text-sm text-muted">{tr("noMatch")}</p>}
          </div>
          <div className="hidden overflow-x-auto md:block"><table className="tp-table">
            <thead><tr><th>Tender Title</th><th>Department</th><th>Province</th><th>Estimated Value</th><th>Closing Date</th><th>Match Score</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {pagedList.map(({ t, score, reasons }) => (
                <tr key={t.id}>
                  <td><span className="mr-2 text-[#2563EB]" aria-hidden>▤</span><button className="text-left font-medium hover:text-[#087F65]" style={{ color: "#102B3F" }} onClick={() => { setSel(t); setZoom(1); }}>{t.title.replace(/^/,"").replace(/ \(preview listing\)$/,"")}</button>
                    </td>
                  <td><button className="font-medium hover:text-[#087F65] hover:underline" onClick={() => setBuyer(t.department)}>{t.department.replace(/^/,"")}</button></td>
                  <td>{t.province}</td>
                  <td className="mono whitespace-nowrap font-semibold text-[#102B3F]">PKR {t.estimatedCost>=1e7?`${(t.estimatedCost/1e6).toFixed(t.estimatedCost%1e6?1:0)}M`:fmtPKR(t.estimatedCost).replace("PKR ","")}</td>
                  <td className="mono whitespace-nowrap">{new Date(t.closing).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})}</td>
                  <td><span title={reasons.join(", ")} className="inline-block min-w-[52px] rounded-md bg-[#E6F4EA] px-2 py-1 text-center text-[12px] font-bold text-[#15803D]">{score}%</span></td>
                  <td className="whitespace-nowrap"><StatusBadge status={t.status === "Corrigendum Updated" ? "Extended" : t.status} /> <CorrigendumBadge tender={t} /></td>
                  <td className="whitespace-nowrap"><span className="flex gap-1"><button aria-label={tr("addBidRoom")} title={tr("addBidRoom")} className="mr-1 grid h-8 w-8 place-items-center rounded-full bg-[#ECFDF5] font-bold text-[#087F65] transition hover:bg-[#087F65] hover:text-white" onClick={() => addToBidRoom(t)}>+</button><button aria-label="Details" title="Details" className="grid h-8 w-8 place-items-center rounded-full border border-[#E2E8F0] text-[#475569] transition hover:border-[#087F65] hover:text-[#087F65]" onClick={() => { setSel(t); setZoom(1); }}>›</button></span></td>
                </tr>
              ))}
              {!visibleList.length && <tr><td colSpan={8} className="text-muted">{tr("noMatch")}</td></tr>}
            </tbody>
          </table></div>
          <nav aria-label="Tender pages" className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E2E8F0] px-3 py-3 sm:px-4">
            <label className="flex items-center gap-2 text-[12.5px] font-semibold text-[#64748B]">{tr("perPage")}<select aria-label={tr("perPage")} className="!mt-0 !min-h-10 !w-auto !rounded-full !px-3" value={pageSize} onChange={(e)=>setPageSize(Number(e.target.value))}>{[10,20,50,100].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" disabled={safePage<=1} onClick={()=>setPage(safePage-1)} className="min-h-10 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-[13px] font-bold text-[#102B3F] disabled:opacity-40">‹ {tr("previous")}</button>
              {pageNumbers.map((n,i)=><span key={n} className="flex items-center gap-1.5">{i>0&&n-pageNumbers[i-1]>1&&<span className="px-1 text-[#94A3B8]">…</span>}<button type="button" aria-current={n===safePage?"page":undefined} onClick={()=>setPage(n)} className={`grid h-10 min-w-10 place-items-center rounded-full px-2 text-[13px] font-bold ${n===safePage?"bg-[#087F65] text-white":"border border-[#E2E8F0] bg-white text-[#102B3F] hover:border-[#087F65]"}`}>{n}</button></span>)}
              <button type="button" disabled={safePage>=totalPages} onClick={()=>setPage(safePage+1)} className="min-h-10 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-[13px] font-bold text-[#102B3F] disabled:opacity-40">{tr("next")} ›</button>
            </div>
            <span className="mono text-[12px] text-[#64748B]">{tr("page")} {safePage}/{totalPages}</span>
          </nav>
        </section>
        </div>
        <div className="card p-4 mt-4" aria-label="Tender filters">
          <div className="flex flex-wrap justify-between items-center gap-2 mb-3"><div><h2 className="font-bold">Tender Filters</h2><p className="text-xs text-muted">Source, province, PEC and budget — live filtering. Use the header search icon for keyword search.</p></div>
          <button className="btn-ghost !py-1.5" onClick={() => { setQuery(""); setSource("All"); setProvince("All"); setDistrict("All"); setPec("All"); setCode("All"); setStatus("All"); setMinBudget(0); setMaxBudget(0); setMinMatch(0); setDatePreset("any"); setDateYear("All"); setDateMonth("All"); setDateFrom(""); setDateTo(""); }}>Reset filters</button></div>
          {query && <p className="mb-2.5 flex flex-wrap items-center gap-2 text-[13px]"><span className="rounded-full bg-[#ECFDF5] px-3 py-1 font-semibold text-[#087F65]">Search: “{query}”</span><button type="button" className="font-semibold text-[#64748B] underline-offset-2 hover:underline" onClick={() => setQuery("")}>Clear</button></p>}
          <div className="grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 lg:grid-cols-5">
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
        <p className="text-xs text-muted mt-2">AI match is calculated live from your saved PEC codes, districts and budget band{profile.pecCodes?.length ? "" : " — set your profile on the Alerts page, otherwise a baseline score is used"}.</p>
        {added && <p className="text-sm font-semibold mt-2" style={{ color: "#087F65" }}>{added} <Link className="underline" href="/dashboard/bid-room">Open Bid Room</Link></p>}

        <div className="mt-4"><AwardTracking /></div>
      </div>

      <aside className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <section className="card p-4"><h2 className="font-bold">Notifications</h2>
          <ul className="text-sm space-y-2.5 mt-3">
            <li className="flex justify-between gap-2"><span>WhatsApp alerts</span><span className="badge status-closing">After live setup</span></li>
            <li className="flex justify-between gap-2"><span>Email digest 12:00 PKT</span><span className="badge status-closing">Resend key needed</span></li>
            <li className="flex justify-between gap-2"><span>In-app centre</span><Link className="inline-block py-1.5 font-bold underline" style={{ color: "#087F65" }} href="/dashboard/notifications">Open</Link></li>
          </ul>
          <p className="text-xs text-muted mt-2">The live alert digest will run once keys are connected.</p></section>
        <section className="card p-4"><h2 className="font-bold">Quick actions</h2>
          <div className="grid grid-cols-2 gap-2 mt-3 text-sm font-semibold">
            <Link className="btn-ghost text-center" href="/dashboard/bid-room">Bid Room</Link>
            <Link className="btn-ghost text-center" href="/dashboard/tools">CDR Tools</Link>
            <Link className="btn-ghost text-center" href="/dashboard/alerts">Alerts</Link>
            <Link className="btn-ghost text-center" href="/pricing">Upgrade</Link>
          </div></section>
        <div className="card p-4"><h2 className="font-bold">{tr("activity")}</h2>
          <ul className="text-sm text-muted space-y-3 mt-3">
            <li>● {tenders.filter((t) => t.corrigendums.length).length} corrigendum linked</li>
            <li>● Digest scheduled 12:00 PM PKT</li>
            <li>● Bid Room: <span className="mono">{bidCount}</span> shortlisted</li>
          </ul></div>
        <RankedBarList title="Tender Sources" subtitle="PPRA, EPADS and newspaper share" ariaLabel="Tender sources demand" leftHeader="Source"
          items={sourceRows.map(([src, v]) => { const vol = tenders.filter((t) => t.source === src).reduce((a, t) => a + t.estimatedCost, 0); return {
            key: src, label: src, meta: `${Math.round(v / tenders.length * 100)}% share`, count: v, barValue: vol,
            display: fmtCompactPKR(vol), tip: `Total: ${fmtPKR(vol)} | Avg: ${fmtPKR(Math.round(vol / Math.max(1, v)))}`,
          }; })}
          footer="Source ranking updates after verified portal and newspaper ingestion." />
        <DepartmentAnalytics />
        <RegionalAnalytics />
        <div className="card p-4"><h2 className="font-bold">{tr("sources")}</h2>
          <p className="text-sm text-muted mt-2">Federal/Provincial PPRA · EPADS · Dawn · Jang · Nawaiwaqt · Express</p></div>
      </aside>

      {buyer && (
        <div className="fixed inset-0 bg-black/40 z-[70] flex justify-end" onClick={() => setBuyer(null)}>
          <div className="bg-white w-full max-w-md h-full overflow-auto p-5" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Buyer intelligence">
            <button className="btn-ghost float-right" onClick={() => setBuyer(null)}>{tr("close")}</button>
            <h2 className="text-lg font-bold pr-20">{buyer}</h2>
            <span className="badge bg-amber-50 text-amber2 mt-2">BUYER INTELLIGENCE</span>
            <dl className="text-sm space-y-2 mt-4">
              <div>Active tenders: <b className="mono">{buyerRows.length}</b></div>
              <div>Total volume: <b className="mono">{fmtPKR(buyerRows.reduce((a, t) => a + t.estimatedCost, 0))}</b></div>
              <div>Average value: <b className="mono">{fmtPKR(Math.round(buyerRows.reduce((a, t) => a + t.estimatedCost, 0) / Math.max(1, buyerRows.length)))}</b></div>
              <div>Provinces: {Array.from(new Set(buyerRows.map((t) => t.province))).join(", ")}</div>
              <div>Corrigendums: <b className="mono">{buyerRows.reduce((a, t) => a + t.corrigendums.length, 0)}</b></div>
            </dl>
            <p className="text-xs text-muted mt-3">Historical award patterns will appear once live award notices are ingested — no winner is claimed here.</p>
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
        <div className="fixed inset-0 bg-black/40 z-[70] flex justify-end" onClick={() => setSel(null)}>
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
                    <p className="text-xs mt-3">The newspaper/official notice image will appear here.</p>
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
