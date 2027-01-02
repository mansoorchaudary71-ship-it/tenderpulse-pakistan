"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n";
import { tenders, fmtPKR, type Tender } from "@/lib/data";
import { CorrigendumBadge, DepartmentAnalytics, MatchBadge, RankedBarList, RegionalAnalytics, StatusBadge, fmtCompactPKR } from "@/components/Intelligence";
import { AwardResultsPanel, AwardForTender, DepartmentAwards } from "@/components/AwardSurface";
import { loadAwards, awardForTender, type AwardResult } from "@/lib/awards";
import { syncAllAlerts } from "@/lib/notifications";
import { matchesSavedSearch, duplicateGroupOf } from "@/lib/saved-searches";
import { countdown, loadProfile, matchScore, type FirmProfile } from "@/lib/match";
import { GlideTabs, VelocityTilt } from "@/components/Transitions";
import { exportCsv, exportExcel, exportJson, exportPrintPdf, type ExportRow } from "@/lib/exports";
import { loadSavedSearches, storeSavedSearches, summarizeFilters, isOrgUuid, type SavedSearch, type TenderFilters } from "@/lib/saved-searches";
import OrgPicker, { loadActiveOrganizationId } from "@/components/OrgPicker";
import { useAuth } from "@/components/AuthProvider";
import { isEntitled } from "@/lib/entitlements";
import { getSupabase } from "@/lib/supabase/client";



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

/** Blur-gate (SRS §6): financial fields hidden until trial/subscription.
    Server API redacts the same fields — this blur is only the visual cue. */
function Gated({ entitled, children }: { entitled: boolean; children: React.ReactNode }) {
  if (entitled) return <>{children}</>;
  return (<span className="relative inline-block" title="Start the free trial to reveal exact figures">
    <span aria-hidden className="select-none blur-[5px]">{children}</span>
    <span className="sr-only">Hidden — start the free trial to reveal exact figures</span></span>);
}

/** Stylised Pakistan map (schematic, not a survey boundary) with sample province markers. */
function PakistanMap() {
  const dots: [string, number, number][] = [["Khyber Pakhtunkhwa", 118, 52], ["Punjab", 168, 108], ["Islamabad", 152, 74], ["Sindh", 128, 196], ["Balochistan", 62, 150]];
  const counts = (name: string) => tenders.filter((x) => x.province === name || (name === "Khyber Pakhtunkhwa" && x.province === "KPK")).length;
  return (
    <svg viewBox="0 0 240 240" className="mx-auto w-full max-w-[220px] sm:max-w-[240px]" role="img" aria-label="Schematic map of Pakistan with tender provinces">
      <path d="M105 18 L138 30 L158 58 L178 82 L196 118 L188 152 L168 188 L142 222 L112 228 L88 202 L52 188 L34 150 L44 108 L66 76 L84 44 Z"
        fill="#E4DBF7" stroke="#8B7BC0" strokeWidth="2" />
      <path d="M84 44 L118 86 L104 140 L88 202 M118 86 L178 82 M104 140 L168 188 M66 76 L118 86" stroke="#B9A8DC" fill="none" strokeWidth="1.5" />
      {dots.map(([name, x, y]) => (
        <g key={name} className="tp-mapdot"><title>{name}: {counts(name)} tender(s) — hover marker</title>
          <circle className="tp-pulse" cx={x} cy={y} r="9" fill="#8B7BC0" opacity=".35" />
          <circle cx={x} cy={y} r="5" fill="#7FA8C9" stroke="#fff" strokeWidth="1.5" />
          <text x={x + 8} y={y + 4} fontSize="10" fill="#171927" fontWeight="700">{name === "Khyber Pakhtunkhwa" ? "KPK" : name}</text></g>
      ))}
    </svg>
  );
}

function LineChart({ range, setRange }: { range: 7 | 30 | 90; setRange: (r: 7 | 30 | 90) => void }) {
  const [active, setActive] = useState(7);
  /* Real series: listed tenders closing in each bucket of the next
     7/30/90 days, from the same records as every other figure. */
  const buckets = range === 7 ? 7 : range === 30 ? 10 : 12;
  const pts = Array.from({ length: buckets }, (_, i) => {
    const lo = (range / buckets) * i, hi = (range / buckets) * (i + 1);
    return tenders.filter((t) => { const d = daysLeftOf(t.closing, Date.now()); return d >= lo && d < hi; }).length;
  });
  const max = Math.max(2, ...pts), w = 360, h = 150;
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
        <defs><linearGradient id="tpArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2F6FED" stopOpacity=".55" /><stop offset="100%" stopColor="#2F6FED" stopOpacity=".10" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="16" x2={w - 12} y1={h * f} y2={h * f} stroke="#E2E8F0" />)}
        <path d={`${smooth(xy)} L ${w - 20},${h - 16} L 20,${h - 16} Z`} fill="url(#tpArea)" />
        <path d={smooth(xy)} fill="none" stroke="#0F172A" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        <path d={smooth(xy.map(([x,y])=>[x,y+18] as const))} fill="none" stroke="#0D9488" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {[max, Math.ceil(max*0.75), Math.ceil(max/2), Math.ceil(max/4), 0].map((v,i)=><text key={i} x="2" y={24+i*28} fontSize="9" fill="#64748B">{v}</text>)}
        {[0, 0.25, 0.5, 0.75, 1].map((f,i)=><text key={i} x={28+i*76} y={h-2} fontSize="9" fill="#64748B">+{Math.round(range*f)}d</text>)}
        {xy[active] && <g pointerEvents="none"><line x1={xy[active][0]} x2={xy[active][0]} y1="14" y2={h-16} stroke="#CBD5E1" strokeDasharray="3 3"/><rect x={Math.min(w-86,Math.max(24,xy[active][0]-34))} y="12" width="68" height="36" rx="8" fill="#102B3F"/><text x={Math.min(w-52,Math.max(58,xy[active][0]))} y="27" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">{pts[active]} tenders</text><text x={Math.min(w-52,Math.max(58,xy[active][0]))} y="41" textAnchor="middle" fontSize="8" fill="#CBD5E1">closing · next {range}d</text></g>}
        {xy.map(([x, y], i) => <g key={i} onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} className="cursor-pointer"><circle cx={x} cy={y} r="13" fill="transparent"/><circle cx={x} cy={y} r={active===i?5.5:3.5} fill={active===i?"#2F6FED":"#14243A"} stroke="#fff" strokeWidth="1.8"><title>Point {i + 1}: {pts[i]} tenders</title></circle></g>)}
      </svg>
    </div>
  );
}

function Doughnut({ rows }: { rows: [string, number][] }) {
  /* Elegant flat doughnut (Phase 2): regional colours, accurate %/totals
     from the same records, legend table doubles as demand table. */
  const [active, setActive] = useState<number | null>(null);
  const total = Math.max(1, rows.reduce((a, [, v]) => a + v, 0));
  const ranked = [...rows].sort((a, b) => b[1] - a[1]);
  const colours: Record<string, string> = {
    Punjab: "#D97706", Sindh: "#6547B8", KPK: "#2283C7",
    Balochistan: "#D94F78", Islamabad: "#171927",
  };
  const palette = ["#6547B8", "#D97706", "#2283C7", "#D94F78", "#171927", "#24365E"];
  const R = 70, C = 2 * Math.PI * R;
  let acc = 0;
  const segs = ranked.map(([name, v], i) => {
    const share = v / total;
    const seg = { name, v, share, colour: colours[name] ?? palette[i % palette.length], offset: acc };
    acc += share;
    return seg;
  });
  const pct = (v: number) => Math.round((v / total) * 100);
  const shown = active !== null ? segs[active] : segs[0];
  return (
    <div>
      <div className="relative mx-auto w-full max-w-[230px]">
        <svg viewBox="0 0 200 200" className="w-full -rotate-90" role="group"
          aria-label="Tender value distribution by province, doughnut chart. Hover, tap or tab through segments.">
          <circle cx="100" cy="100" r={R} fill="none" stroke="#EEF0F3" strokeWidth="26" />
          {segs.map((sg, i) => (
            <circle key={sg.name} cx="100" cy="100" r={R} fill="none"
              stroke={sg.colour} strokeWidth={active === i ? 32 : 26}
              strokeDasharray={`${Math.max(0, sg.share * C - 2)} ${C}`}
              strokeDashoffset={-sg.offset * C}
              tabIndex={0} role="button" aria-pressed={active === i}
              aria-label={`${sg.name}: PKR ${Math.round(sg.v / 1e6)} million, ${pct(sg.v)} percent`}
              className="cursor-pointer outline-none transition-all duration-300"
              opacity={1}
              onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)} onBlur={() => setActive(null)}
              onClick={() => setActive(i)}>
              <title>{sg.name}: PKR {Math.round(sg.v / 1e6)}M ({pct(sg.v)}%)</title>
            </circle>
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="mono text-[20px] font-extrabold leading-none text-[#171927]">PKR {Math.round(total / 1e6)}M</p>
            <p className="mt-1 text-[10.5px] font-semibold uppercase tracking-[.12em] text-[#788092]">Total value</p>
            {shown && <p className="mt-1 text-[11.5px] font-bold" style={{ color: shown.colour }}>{shown.name} · {pct(shown.v)}%</p>}
          </div>
        </div>
      </div>
      <table className="mt-3 w-full text-[12.5px]" aria-label="Regional demand by estimated tender value">
        <tbody>
          {segs.map((sg, i) => (
            <tr key={sg.name} className={active === i ? "bg-[#F8EFF2] font-bold" : ""}>
              <td className="py-1.5 pl-2"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: sg.colour }} />
                <button type="button" aria-pressed={active === i} className="min-h-8 font-semibold text-[#171927]"
                  onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}>{sg.name}</button></td>
              <td className="mono py-1.5 text-right text-[#788092]">PKR {Math.round(sg.v / 1e6)}M</td>
              <td className="mono py-1.5 pr-2 text-right font-bold text-[#171927]">{pct(sg.v)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p aria-live="polite" className="mt-1 min-h-5 text-center text-[12px] font-semibold text-[#788092]">
        {shown ? `${shown.name}: PKR ${Math.round(shown.v / 1e6)}M estimated value · ${pct(shown.v)}% of PKR ${Math.round(total / 1e6)}M` : ""}
      </p>
    </div>
  );
}

/* Variant 3C — Deadline Timeline helpers */
/* Calendar-day difference in Pakistan Standard Time (Asia/Karachi),
   regardless of the viewer's device timezone. Single definition used by
   banner chips, KPI cards, activity, groups and listings. */
const pktDayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" });
function pktDayNumber(ms: number) {
  const [y, m, d] = pktDayFmt.format(new Date(ms)).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}
export function daysLeftOf(closing: string, now: number) {
  return pktDayNumber(new Date(closing).getTime()) - pktDayNumber(now);
}
export function urgencyOf(days: number) {
  if (days < 0) return { key: "closed", rank: 3, color: "#DC2626", chipBg: "#FEF2F2", chipFg: "#991B1B" };
  if (days <= 2) return { key: "week", rank: 0, color: "#EF4444", chipBg: "#FEF2F2", chipFg: "#B91C1C" };
  if (days <= 7) return { key: "week", rank: 0, color: "#BE3A63", chipBg: "#FBD9E4", chipFg: "#8E1F45" };
  if (days <= 14) return { key: "next", rank: 1, color: "#1F6FB8", chipBg: "#CDE6F8", chipFg: "#144E82" };
  return { key: "later", rank: 2, color: "#6547B8", chipBg: "#E2D6FA", chipFg: "#46308A" };
}
function DeadlineBar({ closing, now, tr }: { closing: string; now: number; tr: (k: any) => string }) {
  const days = daysLeftOf(closing, now);
  const u = urgencyOf(days);
  const width = days < 0 ? 100 : Math.min(100, Math.max(9, (Math.max(days, 0.6) / 30) * 100));
  const dateLabel = new Date(closing).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const chip = days < 0 ? `${dateLabel} · ${tr("groupClosed")}`
    : days === 0 ? `${tr("closingToday")} · 0 ${tr("daysLeft")}`
    : days === 1 ? `${tr("tomorrowWord")} · 1 ${tr("dayLeft")}`
    : `${days} ${tr("daysLeft")} · ${dateLabel}`;
  return (
    <div className="tp-gantt" role="img" aria-label={`${tr("deadlineTimeline")}: ${chip}`}>
      <div className="tp-gantt-scale"><span>{tr("todayToClosing").split("→")[0].trim()}</span><span className="mono">{dateLabel}</span></div>
      <div className="tp-gantt-track"><span className="tp-gantt-fill" style={{ width: `${width}%`, background: `linear-gradient(90deg, ${u.color}CC, ${u.color})` }} /></div>
      <span className="tp-gantt-chip" style={{ background: u.chipBg, color: u.chipFg }}>◷ {chip}</span>
    </div>
  );
}

type SheetKey = "all" | "category" | "department" | "province" | "district" | "amount" | "closing" | "pec" | "source" | "status" | "duplicates";

export default function DashboardClient() {
  const { t: tr } = useLanguage();
  const { user, demo, subscription } = useAuth();
  const entitled = isEntitled(subscription);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [orgScope, setOrgScope] = useState("personal");
  const [saveName, setSaveName] = useState("");
  const [saveAlerts, setSaveAlerts] = useState(true);
  const [awards, setAwards] = useState<AwardResult[]>([]);
  const [saveMsg, setSaveMsg] = useState("");
  const [sourcesSel, setSourcesSel] = useState<string[]>([]);
  const [provincesSel, setProvincesSel] = useState<string[]>([]);
  const [districtsSel, setDistrictsSel] = useState<string[]>([]);
  const [deptSel, setDeptSel] = useState<string[]>([]);
  const [catSel, setCatSel] = useState<string[]>([]);
  const [pecSel, setPecSel] = useState<string[]>([]);
  const [codesSel, setCodesSel] = useState<string[]>([]);
  const [statusSel, setStatusSel] = useState<string[]>([]);
  const [corrigendumOnly, setCorrigendumOnly] = useState(false);
  const [dupGroupSel, setDupGroupSel] = useState("");
  const [dupGroupsTick, setDupGroupsTick] = useState(0);
  const [sortBy, setSortBy] = useState<"closing" | "amount" | "match" | "newest">("closing");
  const [sheet, setSheet] = useState<SheetKey | null>(null);
  const [deptQuery, setDeptQuery] = useState("");
  const [districtQuery, setDistrictQuery] = useState("");
  const [minBudget, setMinBudget] = useState(0);
  const [maxBudget, setMaxBudget] = useState(0);
  const [minMatch, setMinMatch] = useState(0);
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState<Tender | null>(null);
  const [buyer, setBuyer] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [profile, setProfile] = useState<FirmProfile>({});
  const [bidCount, setBidCount] = useState(0);
  type BidItem = { id: string; stage: string; docs: boolean[] };
  const [bidItems, setBidItems] = useState<BidItem[]>([]);
  const [added, setAdded] = useState("");
  const [tenderTab, setTenderTab] = useState<"latest" | "all">("latest");
  const [chartRange, setChartRange] = useState<7 | 30 | 90>(30);
  const [pastelTab, setPastelTab] = useState("Overview");
  const [cardView, setCardView] = useState(true);
  useEffect(() => { try { const v = localStorage.getItem("tp-tender-view"); if (v === "list" || v === "card") setCardView(v === "card"); } catch {} }, []);
  const chooseView = (card: boolean) => { setCardView(card); try { localStorage.setItem("tp-tender-view", card ? "card" : "list"); } catch {} };
  const [datePreset, setDatePreset] = useState("any");
  const [dateYear, setDateYear] = useState("All");
  const [dateMonth, setDateMonth] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [now, setNow] = useState(Date.now());
  const [calOpen, setCalOpen] = useState(false);
  const [calMonth, setCalMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    setProfile(loadProfile());
    try {
      const q = new URLSearchParams(window.location.search).get("q");
      if (q) { setQuery(q); setTenderTab("all"); setPastelTab("All Tenders"); }
      const saved = JSON.parse(localStorage.getItem("tp-bidroom") || "[]");
      setBidCount(Array.isArray(saved) ? saved.length : 0);
      /* Same state BidRoomClient uses: saved items, else its seed pipeline. */
      const stagesSeed = ["Interested", "Preparing Docs", "CDR Ready"];
      setBidItems(Array.isArray(saved) && saved.length
        ? saved.filter((x: any) => tenders.some((t) => t.id === x.id)).map((x: any) => ({ id: x.id, stage: x.stage || "Interested", docs: Array.from({ length: 6 }, (_, i) => Boolean(x.docs?.[i])) }))
        : tenders.slice(0, 4).map((t, i) => ({ id: t.id, stage: stagesSeed[i % 3], docs: Array.from({ length: 6 }, (_, d) => d < i) })));
    } catch { /* storage unavailable */ }
    setDupGroupsTick(1);
    const scope = loadActiveOrganizationId(); setOrgScope(scope); setSavedSearches(loadSavedSearches(scope));
    if (window.location.hash === "#all-tenders") setTenderTab("all");
    const onHash = () => { if (window.location.hash === "#all-tenders") setTenderTab("all"); };
    window.addEventListener("hashchange", onHash);
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => { clearInterval(id); window.removeEventListener("hashchange", onHash); };
  }, []);

  useEffect(() => {
    loadAwards(demo).then(setAwards).catch(() => {});
    /* Saved-search + tracked alerts generate on dashboard open (deduped,
       quiet-hours/frequency gated) so the bell count stays current. */
    syncAllAlerts({ demo, userId: user?.id }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, user?.id]);

  const scored = useMemo(() => tenders.map((t) => { const m = matchScore(t, profile); const hasProfile = !!(profile.pecCodes?.length || profile.pecCategory || profile.districts?.length || profile.maxValue); return { t, score: hasProfile ? m.score : t.matchScore, reasons: hasProfile ? m.reasons : t.matchReasons }; }), [profile]);
  const districts = useMemo(
    () => Array.from(new Set(tenders.filter((t) => !provincesSel.length || provincesSel.includes(t.province)).map((t) => t.district))).sort(),
    [provincesSel],
  );
  const codes = useMemo(() => Array.from(new Set(tenders.flatMap((t) => t.pecCodes))).sort(), []);
  const departments = useMemo(() => Array.from(new Set(tenders.map((t) => t.department))).sort(), []);
  const workCategories = useMemo(() => Array.from(new Set(tenders.map((t) => t.category))).sort(), []);
  const sourceOptions = useMemo(() => Array.from(new Set(tenders.map((t) => t.source))).sort(), []);
  const duplicateGroups = useMemo(() => Array.from(new Set(tenders.map((t) => duplicateGroupOf(t)).filter(Boolean))).sort(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dupGroupsTick]);
  const amountCapM = Math.max(100, Math.ceil(Math.max(...tenders.map((t) => t.estimatedCost)) / 1e7) * 10);
  const toggleIn = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const toggleProvince = (pr: string) => {
    const next = provincesSel.includes(pr) ? provincesSel.filter((x) => x !== pr) : [...provincesSel, pr];
    setProvincesSel(next);
    /* Drop districts that no longer belong to a selected province — a stale
       district silently filtered everything to 0 after switching province. */
    if (next.length) setDistrictsSel(districtsSel.filter((d) => tenders.some((t) => t.district === d && next.includes(t.province))));
  };
  const countOf = (fn: (t: Tender) => boolean) => tenders.filter(fn).length;
  const clearAllFilters = () => { setQuery(""); setSourcesSel([]); setProvincesSel([]); setDistrictsSel([]); setDeptSel([]); setCatSel([]); setPecSel([]); setCodesSel([]); setStatusSel([]); setCorrigendumOnly(false); setDupGroupSel(""); setMinBudget(0); setMaxBudget(0); setMinMatch(0); setDatePreset("any"); setDateYear("All"); setDateMonth("All"); setDateFrom(""); setDateTo(""); setCalOpen(false); setDeptQuery(""); setDistrictQuery(""); };
  const years = useMemo(() => ["All", ...Array.from(new Set(tenders.map((t) => String(new Date(t.closing).getFullYear())))).sort()], []);
  useEffect(() => { setPage(1); }, [query, sourcesSel, provincesSel, districtsSel, deptSel, catSel, pecSel, codesSel, statusSel, corrigendumOnly, dupGroupSel, sortBy, minBudget, maxBudget, minMatch, datePreset, dateYear, dateMonth, dateFrom, dateTo, tenderTab, pageSize]);

  const list = scored.filter(({ t, score }) => {
    if (sourcesSel.length && !sourcesSel.includes(t.source)) return false;
    if (provincesSel.length && !provincesSel.includes(t.province)) return false;
    if (districtsSel.length && !districtsSel.includes(t.district)) return false;
    if (deptSel.length && !deptSel.includes(t.department)) return false;
    if (catSel.length && !catSel.includes(t.category)) return false;
    if (pecSel.length && !pecSel.includes(t.pecCategory)) return false;
    if (codesSel.length && !t.pecCodes.some((c) => codesSel.includes(c))) return false;
    if (corrigendumOnly && !t.corrigendums.length) return false;
    if (dupGroupSel) { const g = duplicateGroupOf(t); if (dupGroupSel === "__any__" ? !g : g !== dupGroupSel) return false; }
    if (minBudget > 0 && t.estimatedCost < minBudget) return false;
    if (maxBudget > 0 && t.estimatedCost > maxBudget) return false;
    if (score < minMatch) return false;
    if (statusSel.length && !statusSel.includes(t.status === "Corrigendum Updated" ? "Extended" : t.status)) return false;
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
      else if (datePreset === "14d") end.setDate(end.getDate() + 14);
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

  const visibleList = [...list].sort((a, b) => {
    if (tenderTab === "all" && sortBy === "amount") return b.t.estimatedCost - a.t.estimatedCost;
    if (tenderTab === "all" && sortBy === "match") return b.score - a.score || +new Date(a.t.closing) - +new Date(b.t.closing);
    if (tenderTab === "all" && sortBy === "newest") return Number(b.t.status === "New") - Number(a.t.status === "New") || b.t.id.localeCompare(a.t.id);
    return urgencyOf(daysLeftOf(a.t.closing, now)).rank - urgencyOf(daysLeftOf(b.t.closing, now)).rank
      || (tenderTab === "latest" ? Number(b.t.status === "New") - Number(a.t.status === "New") : 0)
      || +new Date(a.t.closing) - +new Date(b.t.closing);
  });
  const fmtM = (n: number) => `PKR ${Math.round(n / 1e6)}M`;
  const amountBand = (lo: number, hi: number) => minBudget === lo && maxBudget === hi;
  const setAmountBand = (lo: number, hi: number) => { if (amountBand(lo, hi)) { setMinBudget(0); setMaxBudget(0); } else { setMinBudget(lo); setMaxBudget(hi); } };
  const filterTokens: [string, () => void][] = [
    ...(minBudget > 0 || maxBudget > 0 ? [[`${fmtM(minBudget)}–${maxBudget > 0 ? fmtM(maxBudget) : "∞"}`, () => { setMinBudget(0); setMaxBudget(0); }]] as [string, () => void][] : []),
    ...provincesSel.map((v) => [v, () => toggleIn(provincesSel, setProvincesSel, v)] as [string, () => void]),
    ...districtsSel.map((v) => [v, () => toggleIn(districtsSel, setDistrictsSel, v)] as [string, () => void]),
    ...deptSel.map((v) => [v, () => toggleIn(deptSel, setDeptSel, v)] as [string, () => void]),
    ...catSel.map((v) => [v, () => toggleIn(catSel, setCatSel, v)] as [string, () => void]),
    ...sourcesSel.map((v) => [v, () => toggleIn(sourcesSel, setSourcesSel, v)] as [string, () => void]),
    ...pecSel.map((v) => [`PEC ${v}`, () => toggleIn(pecSel, setPecSel, v)] as [string, () => void]),
    ...codesSel.map((v) => [v, () => toggleIn(codesSel, setCodesSel, v)] as [string, () => void]),
    ...(datePreset !== "any" ? [[`${tr("closingWord")} ${datePreset === "today" ? tr("closingToday") : datePreset}`, () => setDatePreset("any")]] as [string, () => void][] : []),
    ...(dateYear !== "All" ? [[`${tr("year")} ${dateYear}`, () => setDateYear("All")]] as [string, () => void][] : []),
    ...(dateMonth !== "All" ? [[`${tr("month")} ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][Number(dateMonth)-1]}`, () => setDateMonth("All")]] as [string, () => void][] : []),
    ...(dateFrom || dateTo ? [[`${dateFrom || "…"} — ${dateTo || "…"}`, () => { setDateFrom(""); setDateTo(""); }]] as [string, () => void][] : []),
    ...statusSel.map((v) => [v, () => toggleIn(statusSel, setStatusSel, v)] as [string, () => void]),
    ...(corrigendumOnly ? [[tr("corrigendumOnly"), () => setCorrigendumOnly(false)]] as [string, () => void][] : []),
    ...(dupGroupSel ? [[dupGroupSel === "__any__" ? tr("inDuplicateGroup") : `${tr("duplicateGroupWord")} ${dupGroupSel}`, () => setDupGroupSel("")]] as [string, () => void][] : []),
    ...(minMatch > 0 ? [[`AI ${minMatch}%+`, () => setMinMatch(0)]] as [string, () => void][] : []),
    ...(query ? [[`“${query}”`, () => setQuery("")]] as [string, () => void][] : []),
  ];
  const groupCounts = visibleList.reduce<Record<string, number>>((acc, x) => { const k = urgencyOf(daysLeftOf(x.t.closing, now)).key; acc[k] = (acc[k] || 0) + 1; return acc; }, {});
  const groupLabel = (k: string) => k === "week" ? tr("groupWeek") : k === "next" ? tr("groupNextWeek") : k === "closed" ? tr("groupClosed") : tr("groupLater");
  const totalPages = Math.max(1, Math.ceil(visibleList.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedList = visibleList.slice((safePage - 1) * pageSize, safePage * pageSize);
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1).filter((n) => n === 1 || n === totalPages || Math.abs(n - safePage) <= 2);
  /* Single source of truth: every headline figure derives from these. */
  const stats = {
    newCount: tenders.filter((t) => t.status === "New").length,
    active: tenders.filter((t) => t.status !== "Closed").length,
    closing7: tenders.filter((t) => { const d = daysLeftOf(t.closing, now); return d >= 0 && d <= 7; }).length,
    closingSoon: tenders.filter((t) => { const d = daysLeftOf(t.closing, now); return d >= 0 && d <= 2; }).length, /* today..+2 PKT days; subset of closing7 */
    matching: scored.filter((x) => x.score >= 80).length,
    totalValue: tenders.reduce((a, t) => a + t.estimatedCost, 0),
    corrigendum: tenders.filter((t) => t.corrigendums.length).length,
  };
  const kpis: [string, number, string, string, string, number[], string][] = [
    ["New Tenders", stats.newCount, "#2F6FED", "#E3ECFD", "▤", [3, 5, 4, 7, 9], "New-status listings"],
    ["Upcoming Deadlines", stats.closing7, "#C2413B", "#FBEAEA", "◷", [2, 3, 5, 4, 6], "Today + next 7 days (PKT)"],
    ["Financial Intelligence", stats.totalValue, "#0D9488", "#DDF3F0", "◉", [2, 4, 5, 6, 8], "Sum of listed estimated costs"],
    ["Matched Opportunities", stats.matching, "#6B4BC3", "#EAE4F8", "♩", [2, 4, 4, 6, 8], "AI match 80%+ on your PEC profile"],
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
        setBidItems(saved.map((x: any) => ({ id: x.id, stage: x.stage || "Interested", docs: Array.from({ length: 6 }, (_, i) => Boolean(x.docs?.[i])) })));
      }
      setAdded(`${t.id} added to Bid Room.`);
    } catch { setAdded("Browser storage is not available."); }
  }

  function downloadSummary(t: Tender) {
    const text = [t.title, t.titleUrdu, `ID: ${t.id}`, `Department: ${t.department}`,
      `District: ${t.district}, ${t.province}`, `Source: ${t.source}`,
      `PEC: ${t.pecCategory} ${t.pecCodes.join(" ")}`, entitled ? `Estimated: ${fmtPKR(t.estimatedCost)}` : "Estimated: hidden — start the free trial",
      `CDR 2%: ${fmtPKR(Math.round(t.estimatedCost * 0.02))} | 5%: ${fmtPKR(Math.round(t.estimatedCost * 0.05))}`,
      `Tender fee: ${fmtPKR(t.tenderFee)}`, `Closing: ${t.closing}`, `Opening: ${t.opening}`,
      `Scope: ${t.scope}`, "Verify from official notice before bidding."].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `${t.id}-summary.txt`; a.click();
    URL.revokeObjectURL(url);
  }

  const currentFilters = (): TenderFilters => ({
    query, sources: sourcesSel, provinces: provincesSel, districts: districtsSel,
    departments: deptSel, categories: catSel, pec: pecSel, codes: codesSel,
    statuses: statusSel, corrigendumOnly, duplicateGroup: dupGroupSel, minBudget, maxBudget, minMatch,
    datePreset, dateYear, dateMonth, dateFrom, dateTo, sortBy,
  });
  function applySavedSearch(s: SavedSearch) {
    const f = s.filters;
    setQuery(f.query || ""); setSourcesSel(f.sources || []); setProvincesSel(f.provinces || []);
    setDistrictsSel(f.districts || []); setDeptSel(f.departments || []); setCatSel(f.categories || []);
    setPecSel(f.pec || []); setCodesSel(f.codes || []); setStatusSel(f.statuses || []);
    setCorrigendumOnly(!!f.corrigendumOnly); setDupGroupSel(f.duplicateGroup || ""); setMinBudget(f.minBudget || 0); setMaxBudget(f.maxBudget || 0);
    setMinMatch(f.minMatch || 0); setDatePreset(f.datePreset || "any"); setDateYear(f.dateYear || "All");
    setDateMonth(f.dateMonth || "All"); setDateFrom(f.dateFrom || ""); setDateTo(f.dateTo || "");
    if (["closing", "amount", "match", "newest"].includes(f.sortBy)) setSortBy(f.sortBy as typeof sortBy);
    setTenderTab("all"); setPastelTab("All Tenders"); setSaveMsg(`Applied saved search “${s.name}”.`);
  }
  async function saveCurrentSearch() {
    const name = saveName.trim() || summarizeFilters(currentFilters()).slice(0, 60);
    const filters = currentFilters();
    const entry: SavedSearch = {
      id: `ss-${Date.now()}`, name, filters, createdAt: new Date().toISOString(),
      alertsEnabled: saveAlerts,
      baselineIds: scored.filter(({ t, score }) => matchesSavedSearch(t, filters, score)).map(({ t }) => t.id),
      lastCheckedAt: new Date().toISOString(),
    };
    const next = [entry, ...savedSearches.filter((s) => s.name.toLowerCase() !== name.toLowerCase())];
    setSavedSearches(next); storeSavedSearches(next, orgScope); setSaveName("");
    if (!demo && user) {
      const { error } = await getSupabase()!.from("saved_searches")
        .upsert({ user_id: user.id, name, filters: entry.filters, organization_id: isOrgUuid(orgScope) ? orgScope : null, alerts_enabled: entry.alertsEnabled, baseline_tender_ids: entry.baselineIds, last_checked_at: entry.lastCheckedAt }, { onConflict: "user_id,name" });
      setSaveMsg(error ? `Saved in this browser; database sync failed: ${error.message}` : `Saved search “${name}” to your account.`);
    } else setSaveMsg(`Saved search “${name}” in this browser.${saveAlerts ? " New matches will alert you in-app." : ""}`);
  }
  async function deleteSavedSearch(s: SavedSearch) {
    const next = savedSearches.filter((x) => x.id !== s.id);
    setSavedSearches(next); storeSavedSearches(next, orgScope);
    if (!demo && user) await getSupabase()!.from("saved_searches").delete().eq("user_id", user.id).eq("name", s.name);
    setSaveMsg(`Deleted saved search “${s.name}”.`);
  }
  async function toggleSavedAlerts(s: SavedSearch) {
    const enabling = !s.alertsEnabled;
    const updated: SavedSearch = {
      ...s, alertsEnabled: enabling,
      /* Baseline = current matches, so enabling never floods old tenders. */
      baselineIds: enabling
        ? scored.filter(({ t, score }) => matchesSavedSearch(t, s.filters, score)).map(({ t }) => t.id)
        : s.baselineIds,
      lastCheckedAt: new Date().toISOString(),
    };
    const next = savedSearches.map((x) => x.id === s.id ? updated : x);
    setSavedSearches(next); storeSavedSearches(next, orgScope);
    if (!demo && user) await getSupabase()!.from("saved_searches")
      .update({ alerts_enabled: enabling, baseline_tender_ids: updated.baselineIds, last_checked_at: updated.lastCheckedAt })
      .eq("user_id", user.id).eq("name", s.name);
    setSaveMsg(enabling
      ? `Alerts on for “${s.name}” — new matches will appear in notifications.`
      : `Alerts off for “${s.name}”.`);
  }
  const exportRows = (): ExportRow[] => visibleList.map(({ t, score }) => ({
    ID: t.id, Title: t.title, "Title (Urdu)": t.titleUrdu, Department: t.department,
    District: t.district, Province: t.province, Source: t.source, Category: t.category,
    "PEC category": t.pecCategory, "PEC codes": t.pecCodes.join(" "),
    "Estimated cost (PKR)": entitled ? t.estimatedCost : null, "CDR %": entitled ? t.cdrPercent : null,
    "CDR amount (PKR)": entitled ? Math.round(t.estimatedCost * t.cdrPercent / 100) : null,
    "Tender fee (PKR)": entitled ? t.tenderFee : null, Closing: t.closing, Opening: t.opening,
    "NIT number": t.nitNumber ?? null, "Pre-bid meeting": t.preBidAt ?? null,
    "Verification": t.verificationStatus ?? "preview", "Confidence %": t.confidenceScore ?? null,
    Status: t.status, "AI match %": score,
  }));

  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSheet(null); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [sheet]);
  const buyerRows = buyer ? tenders.filter((t) => t.department === buyer) : [];
  const selScore = sel ? matchScore(sel, profile) : null;

  const sheetTitle = sheet === "all" ? tr("filtersWord") : sheet === "category" ? tr("workCategory") : sheet === "department" ? tr("department") : sheet === "province" ? tr("provinceWord") : sheet === "district" ? tr("district") : sheet === "amount" ? `${tr("amountWord")} (${tr("estimatedCostWord")})` : sheet === "closing" ? tr("dateFilter") : sheet === "pec" ? tr("pecCatCode") : sheet === "source" ? tr("sourceWord") : sheet === "duplicates" ? tr("duplicateGroupWord") : tr("statusWord");
  const pillBtn = (key: SheetKey, label: string, active: number) => (
    <button key={key} type="button" aria-haspopup="dialog" aria-expanded={sheet === key} data-on={active > 0} className="tp-drib-pill" onClick={() => setSheet(key)}>
      {label}{active > 0 ? <span className="tp-drib-check" aria-label={`${active}`}>✓</span> : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="m6 9 6 6 6-6"/></svg>}
    </button>
  );
  const gridPill = (label: string, on: boolean, onClick: () => void, count?: number) => (
    <button key={label} type="button" aria-pressed={on} data-on={on} className="tp-drib-gridpill" onClick={onClick}>
      <span className="truncate">{label}</span>{count !== undefined && <span className="tp-drib-count mono">({count})</span>}{on && <span aria-hidden className="tp-drib-tick">✓</span>}
    </button>
  );
  const tagRow = (label: string, on: boolean, onClick: () => void, count: number) => (
    <button key={label} type="button" aria-pressed={on} data-on={on} className="tp-drib-tagrow" onClick={onClick}>
      <span className="min-w-0 truncate">{label} <span className="tp-drib-count mono">({count})</span></span>{on && <span aria-hidden className="tp-drib-tick">✓</span>}
    </button>
  );
  const sheetSearch = (value: string, set: (v: string) => void, placeholder: string) => (
    <span className="relative block">
      <input type="search" value={value} onChange={(e) => set(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="tp-drib-sheetsearch" />
      <svg className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-[#6e6d7a]" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="m6 15 6-6 6 6"/></svg>
    </span>
  );

  const openPastel = (label: string) => {
    setPastelTab(label);
    if (label === "Latest Tenders") { setTenderTab("latest"); clearAllFilters(); }
    if (label === "All Tenders") setTenderTab("all");
    const targetId = label === "Latest Tenders" || label === "All Tenders" ? "all-tenders"
      : label === "Analytics" ? "tp-analytics"
      : label === "Reports" ? "tp-reports" : "tp-overview";
    /* Wait two frames so the tender list re-renders (filters mount/unmount
       changes page height) before scrolling — scrolling immediately landed
       on the pre-render position and looked like the tab did nothing. */
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.getElementById(targetId);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.classList.remove("tp-section-open");
      void el.offsetWidth;
      el.classList.add("tp-section-open");
      window.setTimeout(() => el.classList.remove("tp-section-open"), 2600);
    }));
  };

  return (
    <div>
      <div className="min-w-0">
        <div className="tp-g1a-top">
        <section className="tp-greet tp-welcome" aria-label="Greeting">
          <svg className="tp-greet-art" viewBox="0 0 520 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <defs><linearGradient id="tpSkyB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1E3A8A"/><stop offset="1" stopColor="#172554"/></linearGradient></defs>
            <circle cx="468" cy="42" r="27" fill="#E7E0F2"/><circle cx="468" cy="42" r="40" fill="#F3E3E9" opacity=".28"/>
            <g fill="#EFF6FF" opacity=".92"><ellipse cx="330" cy="42" rx="42" ry="13"/><ellipse cx="358" cy="34" rx="28" ry="11"/><ellipse cx="92" cy="30" rx="34" ry="10" opacity=".5"/></g>
            <g stroke="#DBEAFE" strokeWidth="3" strokeLinecap="round"><path d="M382 190V28M382 28h92M474 28v34M382 52l58-24M382 76l92-48" fill="none"/></g>
            <rect x="462" y="62" width="24" height="16" rx="3" fill="#C18D9B"/>
            {[[238,92,42,98],[288,58,48,132],[344,82,44,108],[396,44,52,146],[456,76,46,114]].map(([x,y,w,h],i)=>(<g key={i}><rect x={x} y={y} width={w} height={h} rx="5" fill="url(#tpSkyB)"/>{[0,1,2,3,4].map(r=>[0,1].map(c=><rect key={r+"-"+c} x={x+9+c*18} y={y+14+r*20} width="8" height="10" rx="1.5" fill="#F3E3E9" opacity={((r+c+i)%3)?".95":".35"}/>))}</g>))}
            <path d="M210 178 C300 160 390 186 520 168" stroke="#7DD3FC" strokeWidth="3" fill="none" opacity=".8"/>
          </svg>
          <div className="relative z-10 max-w-[640px] px-5 py-5 sm:px-7 sm:py-6">
            <p className="text-[14px] font-semibold text-[#6547B8]">{(() => { const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Karachi" }).format(new Date(now))); return h < 12 ? "Good morning," : h < 17 ? "Good afternoon," : "Good evening,"; })()}</p>
            <h2 className="tp-welcome-title mt-0.5">Muhammad Mansoor Haidar</h2>
            <p className="mt-1.5 text-[13.5px] font-medium text-[#33415E]">{new Date(now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" })} · Pakistan time · Your tender intelligence summary is ready.</p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <span className="tp-greet-chip">● <span className="mono">{stats.active}</span>&nbsp;Active</span>
              <span className="tp-greet-chip">◷ <span className="mono">{stats.closingSoon}</span>&nbsp;Closing soon</span>
              <span className="tp-greet-chip">✦ <span className="mono">{stats.matching}</span>&nbsp;Matched alerts</span>
              <button type="button" className="tp-greet-cta" onClick={() => { setTenderTab("all"); setMinMatch(80); document.getElementById("all-tenders")?.scrollIntoView({ behavior: "smooth" }); }}>View matches →</button>
            </div>
            <div className="tp-ai-panel mt-3.5 flex items-start gap-3">
              <span className="tp-ai-icon" aria-hidden>✦</span>
              <p className="text-[13px] leading-relaxed text-[#171927]"><b>AI Daily Briefing.</b> {(() => { const top = [...scored].sort((a, b) => b.score - a.score)[0]; return top ? <>Top match <b>{top.t.title.replace(/ \(preview listing\)$/, "")}</b> at <span className="mono font-bold">{top.score}%</span> ({top.t.department}, {top.t.province}). </> : null; })()}{stats.matching} opportunities match 80%+; {stats.corrigendum} corrigendum update needs review. Figures from listed tenders only.</p>
            </div>
            <div className="tp-ai-actions mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => { const top=[...scored].sort((a,b)=>b.score-a.score)[0]; if(top) setSel(top.t); }}>Review top match</button>
              <button type="button" onClick={() => { setTenderTab("all"); setPastelTab("All Tenders"); setCorrigendumOnly(true); document.getElementById("all-tenders")?.scrollIntoView({behavior:"smooth"}); }}>Review corrigendum ({stats.corrigendum})</button>
              <Link href="/dashboard/bid-room">Continue bid preparation →</Link>
            </div>
          </div>
        </section>
        <div className="tp-pastel-row tp-tabs" role="tablist" aria-label="Dashboard views">
          {[["Overview","#E8EDF5","#14243A","tp-overview"],["Latest Tenders","#E3ECFD","#245BD1","all-tenders"],["All Tenders","#EAE4F8","#54399E","all-tenders"],["Analytics","#DDF3F0","#0B7A6E","tp-analytics"],["Reports","#FBEAEA","#9E3530","tp-reports"]].map(([label,bg,fg,target])=>(
            <button key={label} type="button" role="tab" aria-selected={pastelTab===label} aria-controls={target} data-active={pastelTab===label} className={`tp-pastel-tab tp-tab${pastelTab===label?" active":""}`} style={pastelTab===label?{background:"#14243A",color:"#fff"}:{background:bg,color:fg}}
              onClick={() => openPastel(label)}>{pastelTab===label && <span aria-hidden className="tp-pastel-dot" />}{label}</button>))}
          <span className="tp-range" role="group" aria-label="Chart range">
            {([7,30,90] as const).map(r=><button key={r} type="button" aria-pressed={chartRange===r} data-on={chartRange===r} onClick={()=>{setChartRange(r);openPastel("Analytics");}}>{r}d</button>)}
          </span>
        </div>
        <div id="tp-overview" className="mt-3 grid scroll-mt-28 grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map(([l, v, c, bg, icon, spark, desc], i) => (
            <VelocityTilt key={l} className={`card tp-card tp-stat tp-kpi min-w-0 overflow-hidden p-3.5 pop-in sm:p-4 ${i===2?"tp-warm":""}`} style={{ animationDelay: `${i * 0.08}s`, ["--accent" as string]: c, ["--accentbg" as string]: bg }}>
              <div className="flex items-center gap-3.5">
                <span className="tp-kpi-icon grid h-[46px] w-[46px] sm:h-[50px] sm:w-[50px] shrink-0 place-items-center rounded-[13px] text-white" style={{ background: `linear-gradient(145deg, ${["#2F6FED","#C2413B","#0D9488","#6B4BC3"][i]}, ${c})` }} aria-hidden><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{i===0?<><path d="M6 2h8l4 4v16H6z" fill="currentColor" opacity=".18"/><path d="M14 2v4h4M9 11h6M9 15h6M9 19h4"/></>:i===1?<><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.8 4.8a10.2 10.2 0 0 0 0 14.4M19.2 4.8a10.2 10.2 0 0 1 0 14.4"/></>:i===2?<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></>:<><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" fill="currentColor" opacity=".2"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></>}</svg></span>
                <span className="min-w-0">
                  <span className="tp-kpi-num block font-bold leading-none">{i === 2 ? <>PKR <CountUp value={Math.round(v / 1e6)} />M</> : <CountUp value={v} />}</span>
                  <span className="tp-kpi-label mt-1.5 block leading-tight">{l}</span>
                  <span className="mt-1 block text-[11.5px] font-bold" style={{ color: c }}>{["New-status listings","Today + next 7 days · PKT","Listed tenders total","80%+ AI match"][i]}</span>
                </span>
              </div>
              <p className="tp-kpi-desc mt-2.5 border-t pt-2 text-[11px] leading-snug">{desc}</p>
            </VelocityTilt>
          ))}
        </div></div>

        <section className="tp-ops mt-3" aria-label="Operational priorities">
          {([
            ["New tenders", String(stats.newCount), "Latest listings", () => openPastel("Latest Tenders")],
            ["Upcoming deadlines", String(stats.closing7), "Closing in 7 days · PKT", () => { setTenderTab("all"); setPastelTab("All Tenders"); setDatePreset("7d"); document.getElementById("all-tenders")?.scrollIntoView({behavior:"smooth"}); }],
            ["Matched opportunities", String(stats.matching), "AI match 80%+", () => { setTenderTab("all"); setPastelTab("All Tenders"); setMinMatch(80); document.getElementById("all-tenders")?.scrollIntoView({behavior:"smooth"}); }],
            ["Corrigendum updates", String(stats.corrigendum), "Needs review", () => { setTenderTab("all"); setPastelTab("All Tenders"); setCorrigendumOnly(true); document.getElementById("all-tenders")?.scrollIntoView({behavior:"smooth"}); }],
          ] as [string,string,string,()=>void][]).map(([l,v,d,fn])=>(
            <button key={l} type="button" className="tp-ops-item" onClick={fn}><span>{l}</span><b className="mono">{v}</b><small>{d} →</small></button>
          ))}
          <Link className="tp-ops-item" href="/dashboard/bid-room"><span>Bid preparation</span><b className="mono">{bidItems.length}</b><small>Tracked in Bid Room →</small></Link>
          <button type="button" className="tp-ops-item" onClick={() => openPastel("Analytics")}><span>Financial intelligence</span><b className="mono">PKR {Math.round(stats.totalValue/1e6)}M</b><small>Listed total value →</small></button>
        </section>
        <div className="tp-analytics-grid mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-[1.32fr_1.38fr_.76fr_.94fr]">
          <section id="tp-analytics" className="card tp-panel tp-dash-panel tp-cell-chart min-w-0 scroll-mt-28 p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="text-[15px] font-bold">Tender Analytics</h2><p className="mt-0.5 text-[11px] font-medium text-[#64748B]">Closing deadlines · next days, listed tenders</p></div></div>
            <LineChart range={chartRange} setRange={setChartRange} /><p className="-mt-1 flex gap-4 text-[11px] text-[#475569]"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#171927]"/>Total Tenders</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#0D9488]"/>Active Tenders</span></p>
          </section>
          <section className="card tp-panel tp-dash-panel tp-cell-doughnut min-w-0 p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="text-[15px] font-bold"><span className="mr-2 text-[#6547B8]">◉</span>Tender Distribution</h2><p className="mt-0.5 text-[11px] font-medium text-[#64748B]">By estimated tender value · share of listed total</p></div></div>
            <div className="mt-2"><Doughnut rows={distributionRows} /></div></section>
          <section className="tp-cell-bid min-w-0">
            {(() => {
              const stages = ["Interested", "Preparing Docs", "CDR Ready", "Submitted", "Awarded/Closed"];
              const stageShort = ["Interest", "Preparing", "CDR", "Submitted", "Awarded"];
              const counts = stages.map((s) => bidItems.filter((i) => i.stage === s).length);
              const readiness = bidItems.length ? Math.round(bidItems.reduce((a, i) => a + i.docs.filter(Boolean).length / 6, 0) / bidItems.length * 100) : 0;
              const next = bidItems.map((i) => tenders.find((t) => t.id === i.id)).filter(Boolean)
                .sort((a, b) => +new Date(a!.closing) - +new Date(b!.closing))[0];
              const nextDays = next ? daysLeftOf(next.closing, now) : null;
              return (
              <div className="tp-bidpanel tp-bidpanel-br2a" aria-label="Bid Room pipeline summary">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3>Bid Room Pipeline <small className="mono">{bidItems.length} tracked</small></h3>
                  <Link href="/dashboard/bid-room" className="tp-bidpanel-cta" aria-label="Open Bid Room">Open Bid Room →</Link>
                </div>
                <ul className="tp-bidpanel-cols" aria-label={`Pipeline stages: ${stages.map((s, i) => `${s} ${counts[i]}`).join(", ")}`}>
                  {stages.map((s, i) => { const share = bidItems.length ? Math.round(counts[i] / bidItems.length * 100) : 0; return (
                    <li key={s} data-stage={i} data-on={counts[i] > 0}>
                      <span className="tp-bidpanel-col-label">{stageShort[i]}</span>
                      <b className="mono">{counts[i]}</b>
                      <span className="tp-bidpanel-share">{counts[i] > 0 ? `${share}% of bids` : "—"}</span>
                      <span className="tp-bidpanel-ticks" aria-hidden>{counts[i] > 0 ? Array.from({ length: Math.min(counts[i], 4) }).map((_, k) => <i key={k} />) : <i className="tp-tick-off" />}</span>
                    </li>); })}
                </ul>
                <div className="tp-bidpanel-foot">
                  {next ? <p><small>Next deadline{nextDays !== null && nextDays >= 0 ? ` · ${nextDays}d left` : " · closed"}</small><b>{next.title.replace(/ \(preview listing\)$/, "")}</b><span className="mono">{new Date(next.closing).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Karachi" })} · PKR {Math.round(next.estimatedCost / 1e6)}M</span></p>
                    : <p><small>Next deadline</small><b>No tenders tracked yet</b><span>Add one from Latest Tenders</span></p>}
                  <div className="tp-bidpanel-ready">
                    <span className="tp-bidpanel-ready-label">Docs<br />readiness</span>
                    <span className="tp-bidpanel-ring" role="img" aria-label={`Documents readiness ${readiness}%`}>
                      <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden>
                        <circle cx="23" cy="23" r="19" fill="none" stroke="#E2D6FA" strokeWidth="5" />
                        <circle cx="23" cy="23" r="19" fill="none" stroke="#6547B8" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 19}`} strokeDashoffset={`${2 * Math.PI * 19 * (1 - readiness / 100)}`} transform="rotate(-90 23 23)" />
                      </svg>
                      <b className="mono">{readiness}%</b>
                    </span>
                  </div>
                </div>
              </div>);
            })()}
          </section>
        </div>

        <div className="mt-3 grid items-stretch gap-3">
        <section id="all-tenders" className="card tp-panel min-w-0 scroll-mt-24 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-1 pt-3.5">
            <h2 className="text-[15px] font-bold"><span className="mr-2 text-[#6547B8]">▤</span>{tenderTab === "all" ? tr("tabAll") : tr("tabLatest")} <span className="ml-1 text-[10px] font-bold tracking-wide text-[#94A3B8]">{visibleList.length}/{tenders.length}</span></h2>
            <GlideTabs label="Tender list" value={tenderTab} onChange={(v) => { const tab = v as "latest" | "all"; setTenderTab(tab); setPastelTab(tab === "all" ? "All Tenders" : "Latest Tenders"); if (tab === "latest") clearAllFilters(); }}
              options={[{ value: "latest", label: tr("tabLatest") }, { value: "all", label: `${tr("tabAll")} (${tenders.length})` }]} />
            <div className="tp-viewtoggle" role="group" aria-label="Tender view: card or list">
              <button type="button" aria-pressed={cardView} aria-label="Card view" title="Card view" data-on={cardView} onClick={() => chooseView(true)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg>
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button type="button" aria-pressed={!cardView} aria-label="List view" title="List view" data-on={!cardView} onClick={() => chooseView(false)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>
                <span className="hidden sm:inline">List</span>
              </button>
            </div>
          </div>
          {tenderTab === "all" && (
          <div className="tp-drib px-4 pb-3">
            <div className="tp-drib-search" role="search">
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("searchPlaceholder")} aria-label={tr("searchTenders")} />
              {query && <button type="button" aria-label={tr("clearWord")} onClick={() => setQuery("")} className="tp-drib-clear">×</button>}
              <span className="tp-drib-scope">{tr("tabAll")}</span>
              <button type="button" aria-label={tr("searchWord")} className="tp-drib-go" onClick={() => document.getElementById("all-tenders")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
              </button>
            </div>
            <div className="tp-drib-related">
              <span>{tr("relatedWord")}:</span>
              {workCategories.map((c) => (
                <button key={c} type="button" aria-pressed={catSel.includes(c)} data-on={catSel.includes(c)} onClick={() => toggleIn(catSel, setCatSel, c)}>{c}</button>
              ))}
            </div>
            <div className="tp-drib-pills" role="group" aria-label={tr("filtersWord")}>
              <button type="button" aria-haspopup="dialog" aria-label={tr("filtersWord")} className="tp-drib-sliders" onClick={() => setSheet("all")}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2.2"/><circle cx="9" cy="16" r="2.2"/></svg>
                {filterTokens.length > 0 && <span className="tp-drib-badge mono">{filterTokens.length}</span>}
              </button>
              {pillBtn("category", tr("category"), catSel.length)}
              {pillBtn("department", tr("department"), deptSel.length)}
              {pillBtn("province", tr("provinceWord"), provincesSel.length)}
              {pillBtn("district", tr("district"), districtsSel.length)}
              {pillBtn("amount", tr("amountWord"), minBudget > 0 || maxBudget > 0 ? 1 : 0)}
              {pillBtn("closing", tr("closingWord"), (datePreset !== "any" ? 1 : 0) + (dateFrom || dateTo ? 1 : 0) + (dateYear !== "All" ? 1 : 0) + (dateMonth !== "All" ? 1 : 0))}
              {pillBtn("pec", "PEC", pecSel.length + codesSel.length)}
              {pillBtn("source", tr("sourceWord"), sourcesSel.length)}
              {pillBtn("status", tr("statusWord"), statusSel.length + (corrigendumOnly ? 1 : 0) + (minMatch >= 80 ? 1 : 0))}
              {pillBtn("duplicates", tr("duplicateGroupWord"), dupGroupSel ? 1 : 0)}
            </div>
          </div>
          )}
          {tenderTab === "all" && sheet && (
            <div className="tp-drib-backdrop" onClick={() => setSheet(null)}>
              <div role="dialog" aria-modal="true" aria-label={sheetTitle} className="tp-drib-sheet" onClick={(e) => e.stopPropagation()}>
                <div className="tp-drib-sheethead">
                  <h3>{sheetTitle}</h3>
                  <button type="button" aria-label={tr("close")} className="tp-drib-x" onClick={() => setSheet(null)}>×</button>
                </div>
                <div className="tp-drib-sheetbody">
                  {sheet === "category" && <div className="tp-drib-grid">{workCategories.map((c) => gridPill(c, catSel.includes(c), () => toggleIn(catSel, setCatSel, c), countOf((t) => t.category === c)))}</div>}
                  {sheet === "province" && <div className="tp-drib-grid">
                    {gridPill(tr("allProvinces"), !provincesSel.length, () => { setProvincesSel([]); setDistrictsSel([]); }, tenders.length)}
                    {["Punjab", "Sindh", "KPK", "Balochistan", "Islamabad"].map((pr) => gridPill(pr, provincesSel.includes(pr), () => toggleProvince(pr), countOf((t) => t.province === pr)))}
                  </div>}
                  {sheet === "source" && <div className="tp-drib-grid">{sourceOptions.map((src) => gridPill(src, sourcesSel.includes(src), () => toggleIn(sourcesSel, setSourcesSel, src), countOf((t) => t.source === src)))}</div>}
                  {sheet === "department" && <>
                    {sheetSearch(deptQuery, setDeptQuery, tr("selectDepartments"))}
                    <div className="tp-drib-taglist">
                      {departments.filter((d) => d.toLowerCase().includes(deptQuery.toLowerCase())).map((d) => tagRow(d, deptSel.includes(d), () => toggleIn(deptSel, setDeptSel, d), countOf((t) => t.department === d)))}
                      {!departments.filter((d) => d.toLowerCase().includes(deptQuery.toLowerCase())).length && <p className="tp-drib-empty">{tr("noMatch")}</p>}
                    </div>
                  </>}
                  {sheet === "district" && <>
                    {sheetSearch(districtQuery, setDistrictQuery, tr("selectDistricts"))}
                    <div className="tp-drib-taglist">
                      {districts.filter((d) => d.toLowerCase().includes(districtQuery.toLowerCase())).map((d) => tagRow(d, districtsSel.includes(d), () => toggleIn(districtsSel, setDistrictsSel, d), countOf((t) => t.district === d)))}
                      {!districts.filter((d) => d.toLowerCase().includes(districtQuery.toLowerCase())).length && <p className="tp-drib-empty">{tr("noMatch")}</p>}
                    </div>
                  </>}
                  {sheet === "amount" && <>
                    <div className="tp-drib-grid">
                      {([[0, 10e6, `${tr("underWord")} 10M`], [10e6, 50e6, "10–50M"], [50e6, 100e6, "50–100M"], [100e6, 0, "100M+"]] as [number, number, string][]).map(([lo, hi, label]) => gridPill(`PKR ${label}`, amountBand(lo, hi), () => setAmountBand(lo, hi)))}
                    </div>
                    <div className="mt-5 flex items-center gap-2">
                      <label className="tp-drib-amt"><span>{tr("minimumWord")}</span>
                        <span className="flex items-baseline gap-1"><span className="text-[11px] font-semibold text-[#6e6d7a]">PKR</span><input type="number" min={0} max={amountCapM} aria-label={tr("minimumWord")} value={minBudget ? Math.round(minBudget / 1e6) : ""} placeholder="0" onChange={(e) => setMinBudget(Math.max(0, Math.min(+e.target.value || 0, amountCapM)) * 1e6)} onBlur={() => { if (maxBudget && minBudget > maxBudget) setMinBudget(maxBudget); }} className="mono" /><span className="text-[11px] font-semibold text-[#6e6d7a]">M</span></span></label>
                      <span aria-hidden className="text-[#c9c8d3]">—</span>
                      <label className="tp-drib-amt"><span>{tr("maximumWord")}</span>
                        <span className="flex items-baseline gap-1"><span className="text-[11px] font-semibold text-[#6e6d7a]">PKR</span><input type="number" min={0} max={amountCapM} aria-label={tr("maximumWord")} value={maxBudget ? Math.round(maxBudget / 1e6) : ""} placeholder={String(amountCapM)} onChange={(e) => setMaxBudget(e.target.value === "" ? 0 : Math.max(0, Math.min(+e.target.value || 0, amountCapM)) * 1e6)} onBlur={() => { if (maxBudget && maxBudget < minBudget) setMaxBudget(minBudget); }} className="mono" /><span className="text-[11px] font-semibold text-[#6e6d7a]">M</span></span></label>
                    </div>
                    <div className="tp-dual mt-2" dir="ltr">
                      <span className="track" />
                      <span className="fill" style={{ left: `${(minBudget / 1e6 / amountCapM) * 100}%`, right: `${100 - ((maxBudget ? maxBudget / 1e6 : amountCapM) / amountCapM) * 100}%` }} />
                      <input type="range" min={0} max={amountCapM} step={1} aria-label={tr("minimumWord")} value={Math.round(minBudget / 1e6)} onChange={(e) => setMinBudget(Math.min(+e.target.value, maxBudget ? maxBudget / 1e6 : amountCapM) * 1e6)} />
                      <input type="range" min={0} max={amountCapM} step={1} aria-label={tr("maximumWord")} value={maxBudget ? Math.round(maxBudget / 1e6) : amountCapM} onChange={(e) => { const v = +e.target.value; setMaxBudget(v >= amountCapM ? 0 : Math.max(v, minBudget / 1e6) * 1e6); }} />
                    </div>
                    <div className="mono flex justify-between text-[10.5px] font-medium text-[#9e9ea7]" dir="ltr"><span>0</span><span>{Math.round(amountCapM / 4)}M</span><span>{Math.round(amountCapM / 2)}M</span><span>{amountCapM}M+</span></div>
                    <p className="mt-3 text-center text-[13px] font-medium text-[#6e6d7a]">{minBudget > 0 || maxBudget > 0 ? `${fmtM(minBudget)} – ${maxBudget > 0 ? fmtM(maxBudget) : "∞"}` : tr("anyAmount")}</p>
                  </>}
                  {sheet === "closing" && <>
                    <div className="tp-drib-grid">
                      {([["any", tr("anyDate")], ["today", tr("closingToday")], ["7d", tr("next7")], ["14d", tr("next14")], ["30d", tr("next30")], ["month", tr("thisMonth")], ["year", tr("thisYear")]] as [string, string][]).map(([v, label]) => gridPill(label, datePreset === v, () => setDatePreset(v)))}
                    </div>
                    <button type="button" aria-expanded={calOpen} onClick={() => setCalOpen(!calOpen)} className="tp-drib-calbtn">
                      <span className="mono truncate">{dateFrom || dateTo ? `${dateFrom || "…"} — ${dateTo || "…"}` : tr("pickDates")}</span>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#46516B" strokeWidth="2" aria-hidden><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
                    </button>
                    {calOpen && <div className="tp-drib-cal">
                      <div className="mb-2 flex items-center justify-between">
                        <button type="button" aria-label="Previous month" className="grid h-9 w-9 place-items-center rounded-full hover:bg-[#f3f3f4]" onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}>‹</button>
                        <b className="text-[14px] text-[#0d0c22]">{calMonth.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</b>
                        <button type="button" aria-label="Next month" className="grid h-9 w-9 place-items-center rounded-full hover:bg-[#f3f3f4]" onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}>›</button>
                      </div>
                      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-[#9e9ea7]">{["S","M","T","W","T","F","S"].map((d,i)=><span key={i} className="py-1">{d}</span>)}</div>
                      <div className="grid grid-cols-7">
                        {Array.from({ length: 42 }, (_, i) => {
                          const first = new Date(calMonth.getFullYear(), calMonth.getMonth(), 1);
                          const d = new Date(first); d.setDate(1 - first.getDay() + i);
                          const iso = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
                          const due = tenders.filter((t) => { const c = new Date(t.closing); return c.getFullYear()===d.getFullYear() && c.getMonth()===d.getMonth() && c.getDate()===d.getDate(); });
                          const inRange = !!(dateFrom && dateTo && iso >= dateFrom && iso <= dateTo);
                          const edge = iso === dateFrom || iso === dateTo;
                          const isToday = d.toDateString() === new Date(now).toDateString();
                          return <button key={iso} type="button" data-range={inRange} data-edge={edge} data-today={isToday}
                            aria-label={`${d.toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"})}${due.length ? ` — ${due.length} ${tr("tendersWord")}` : ""}`}
                            className={`tp-cal-day ${d.getMonth() !== calMonth.getMonth() ? "opacity-35" : ""}`}
                            onClick={() => { if (!dateFrom || (dateFrom && dateTo)) { setDateFrom(iso); setDateTo(""); } else if (iso >= dateFrom) setDateTo(iso); else { setDateTo(dateFrom); setDateFrom(iso); } }}>
                            {d.getDate()}{due.length > 0 && <span className="tp-cal-dot" style={{ background: urgencyOf(daysLeftOf(due[0].closing, now)).color }} />}
                          </button>;
                        })}
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <label className="text-[11px] font-medium text-[#6e6d7a]">{tr("fromDate")}<input type="date" className="tp-drib-date" value={dateFrom} max={dateTo||undefined} onChange={(e)=>setDateFrom(e.target.value)} /></label>
                        <label className="text-[11px] font-medium text-[#6e6d7a]">{tr("toDate")}<input type="date" className="tp-drib-date" value={dateTo} min={dateFrom||undefined} onChange={(e)=>setDateTo(e.target.value)} /></label>
                      </div>
                      {(dateFrom || dateTo) && <button type="button" className="mt-2 min-h-10 text-[13px] font-semibold text-[#6e6d7a] hover:text-[#0d0c22]" onClick={() => { setDateFrom(""); setDateTo(""); }}>{tr("clearWord")}</button>}
                    </div>}
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <label className="text-[11px] font-medium text-[#6e6d7a]">{tr("year")}<select className="tp-drib-date" value={dateYear} onChange={(e)=>setDateYear(e.target.value)}>{years.map(y=><option key={y} value={y}>{y==="All"?tr("allYears"):y}</option>)}</select></label>
                      <label className="text-[11px] font-medium text-[#6e6d7a]">{tr("month")}<select className="tp-drib-date" value={dateMonth} onChange={(e)=>setDateMonth(e.target.value)}><option value="All">{tr("allMonths")}</option>{["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((m,i)=><option key={m} value={i+1}>{m}</option>)}</select></label>
                    </div>
                  </>}
                  {sheet === "pec" && <>
                    <div className="tp-drib-grid">{["C-A", "C-B", "C-1", "C-2", "C-3", "C-4", "C-5", "C-6"].map((c) => gridPill(c, pecSel.includes(c), () => toggleIn(pecSel, setPecSel, c)))}</div>
                    <p className="tp-drib-subhead">{tr("code")}</p>
                    <div className="tp-drib-grid">{codes.map((c) => gridPill(c, codesSel.includes(c), () => toggleIn(codesSel, setCodesSel, c)))}</div>
                  </>}
                  {sheet === "duplicates" && <>
                    <div className="tp-drib-grid">
                      {gridPill(tr("all"), !dupGroupSel, () => setDupGroupSel(""), tenders.length)}
                      {gridPill(tr("inDuplicateGroup"), dupGroupSel === "__any__", () => setDupGroupSel(dupGroupSel === "__any__" ? "" : "__any__"), countOf((t) => !!duplicateGroupOf(t)))}
                      {duplicateGroups.map((g) => gridPill(g, dupGroupSel === g, () => setDupGroupSel(dupGroupSel === g ? "" : g), countOf((t) => duplicateGroupOf(t) === g)))}
                    </div>
                    {!duplicateGroups.length && <p className="mt-3 text-[13px] text-[#6e6d7a]">{tr("noDuplicateGroup")}</p>}
                  </>}
                  {sheet === "status" && <>
                    <div className="tp-drib-grid">{["New", "Closing Soon", "Extended", "Closed"].map((st) => gridPill(st, statusSel.includes(st), () => toggleIn(statusSel, setStatusSel, st), countOf((t) => (t.status === "Corrigendum Updated" ? "Extended" : t.status) === st)))}</div>
                    <div className="mt-4">
                      <button type="button" role="switch" aria-checked={corrigendumOnly} className="tp-drib-switchrow" onClick={() => setCorrigendumOnly(!corrigendumOnly)}>{tr("corrigendumOnly")}<span className="tp-switch" data-on={corrigendumOnly} aria-hidden /></button>
                      <button type="button" role="switch" aria-checked={minMatch >= 80} className="tp-drib-switchrow" onClick={() => setMinMatch(minMatch >= 80 ? 0 : 80)}>{tr("ai80Only")}<span className="tp-switch" data-on={minMatch >= 80} aria-hidden /></button>
                    </div>
                  </>}
                  {sheet === "all" && <div className="tp-drib-allrows">
                    {([["category", tr("workCategory"), catSel.join(", ")], ["department", tr("department"), deptSel.join(", ")], ["province", tr("provinceWord"), provincesSel.join(", ")], ["district", tr("district"), districtsSel.join(", ")], ["amount", tr("amountWord"), minBudget > 0 || maxBudget > 0 ? `${fmtM(minBudget)} – ${maxBudget > 0 ? fmtM(maxBudget) : "∞"}` : ""], ["closing", tr("dateFilter"), datePreset !== "any" ? datePreset : dateFrom || dateTo ? `${dateFrom || "…"} — ${dateTo || "…"}` : ""], ["pec", tr("pecCatCode"), [...pecSel, ...codesSel].join(", ")], ["source", tr("sourceWord"), sourcesSel.join(", ")], ["status", tr("statusWord"), statusSel.join(", ")], ["duplicates", tr("duplicateGroupWord"), dupGroupSel === "__any__" ? tr("inDuplicateGroup") : dupGroupSel]] as [SheetKey, string, string][]).map(([key, label, summary]) => (
                      <button key={key} type="button" className="tp-drib-allrow" onClick={() => setSheet(key)}>
                        <span>{label}</span><span className="tp-drib-allsummary">{summary || tr("all")}</span><span aria-hidden className="tp-drib-chev">›</span>
                      </button>
                    ))}
                    <button type="button" role="switch" aria-checked={corrigendumOnly} className="tp-drib-switchrow" onClick={() => setCorrigendumOnly(!corrigendumOnly)}>{tr("corrigendumOnly")}<span className="tp-switch" data-on={corrigendumOnly} aria-hidden /></button>
                    <button type="button" role="switch" aria-checked={minMatch >= 80} className="tp-drib-switchrow" onClick={() => setMinMatch(minMatch >= 80 ? 0 : 80)}>{tr("ai80Only")}<span className="tp-switch" data-on={minMatch >= 80} aria-hidden /></button>
                    <button type="button" className="tp-drib-clearall" onClick={clearAllFilters}>{tr("clearAllFilters")}</button>
                  </div>}
                </div>
                <div className="tp-drib-sheetfoot">
                  <button type="button" className="tp-drib-apply" onClick={() => setSheet(null)}>{tr("applyWord")}{visibleList.length !== tenders.length ? ` · ${visibleList.length}` : ""}</button>
                </div>
              </div>
            </div>
          )}
          <div className="min-w-0">
          {tenderTab === "all" && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#EDF2F5] px-3 py-2.5 sm:px-4 lg:border-t-0">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5" aria-live="polite">
                {filterTokens.length ? filterTokens.map(([label, clear], ti) => (
                  <span key={`${label}-${ti}`} className="tp-token">{label}<button type="button" aria-label={`${tr("clearWord")} ${label}`} onClick={clear}>×</button></span>
                )) : <span className="text-[12.5px] font-semibold text-[#94A3B8]"><b className="mono text-[#102B3F]">{visibleList.length}</b> {tr("results")}</span>}
                {filterTokens.length > 0 && <><span className="text-[12.5px] font-semibold text-[#94A3B8]"><b className="mono text-[#102B3F]">{visibleList.length}</b> {tr("results")}</span><button type="button" onClick={clearAllFilters} className="min-h-9 rounded-full border border-[#E2E8F0] bg-white px-3 text-[12px] font-bold text-[#B91C1C] hover:border-[#FCA5A5]">{tr("clearAllFilters")}</button></>}
              </div>
              <div className="flex items-center gap-1 text-[12.5px] text-[#64748B]" role="group" aria-label={tr("sortWord")}>
                <span className="me-0.5 font-bold">{tr("sortWord")}:</span>
                {([["closing", tr("sortClosing")], ["amount", tr("sortAmount")], ["match", tr("sortMatch")], ["newest", tr("sortNewest")]] as const).map(([v, label], i) => (
                  <span key={v} className="flex items-center gap-1">{i > 0 && <span aria-hidden className="text-[#CBD5E1]">·</span>}
                    <button type="button" aria-pressed={sortBy === v} onClick={() => setSortBy(v)} className={`min-h-11 rounded-full px-2.5 font-semibold transition ${sortBy === v ? "font-extrabold text-[#102B3F] underline decoration-[#46516B] decoration-2 underline-offset-4" : "hover:text-[#6547B8]"}`}>{label}{sortBy === v ? " ↓" : ""}</button></span>
                ))}
              </div>
            </div>
          )}
          {tenderTab === "all" && (
            <div className="border-t border-[#EDF2F5] px-3 py-2.5 sm:px-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <OrgPicker value={orgScope} onChange={(id) => { setOrgScope(id); setSavedSearches(loadSavedSearches(id)); }} />
                <span className="text-[12.5px] font-bold text-[#64748B]">{tr("savedSearches")}:</span>
                <input aria-label={tr("saveSearch")} className="!w-44 !py-1.5 text-[12.5px]" placeholder={tr("saveSearch")}
                  value={saveName} onChange={(e) => setSaveName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") saveCurrentSearch(); }} />
                <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={saveCurrentSearch}>{tr("saveSearch")}</button>
                <label className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#64748B]">
                  <input type="checkbox" className="!w-auto" checked={saveAlerts} onChange={(e) => setSaveAlerts(e.target.checked)} />
                  Alert on new matches
                </label>
                <span className="mx-1 hidden h-5 w-px bg-[#E2E8F0] sm:block" aria-hidden />
                <span className="text-[12.5px] font-bold text-[#64748B]">{tr("exportWord")} ({visibleList.length}):</span>
                <button type="button" className="btn-ghost !py-1.5 text-xs" disabled={!visibleList.length} onClick={() => exportCsv("tenderpulse-tenders", exportRows())}>CSV</button>
                <button type="button" className="btn-ghost !py-1.5 text-xs" disabled={!visibleList.length} onClick={() => exportExcel("tenderpulse-tenders", "All Tenders", exportRows())}>Excel</button>
                <button type="button" className="btn-ghost !py-1.5 text-xs" disabled={!visibleList.length} onClick={() => exportJson("tenderpulse-tenders", exportRows())}>JSON</button>
                <button type="button" className="btn-ghost !py-1.5 text-xs" disabled={!visibleList.length} onClick={() => exportPrintPdf("All Tenders — TenderPulse Pakistan", exportRows())}>PDF</button>
              </div>
              {savedSearches.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {savedSearches.map((s) => (
                    <span key={s.id} className="tp-token" title={summarizeFilters(s.filters)}>
                      <button type="button" className="font-semibold" onClick={() => applySavedSearch(s)}>{s.name}</button>
                      <button type="button" aria-pressed={!!s.alertsEnabled}
                        aria-label={`${s.alertsEnabled ? "Turn off" : "Turn on"} new-match alerts for ${s.name}`}
                        title={s.alertsEnabled ? "New-match alerts on" : "New-match alerts off"}
                        onClick={() => toggleSavedAlerts(s)}>{s.alertsEnabled ? "🔔" : "🔕"}</button>
                      <button type="button" aria-label={`Delete saved search ${s.name}`} onClick={() => deleteSavedSearch(s)}>×</button>
                    </span>
                  ))}
                </div>
              )}
              {saveMsg && <p className="mt-1.5 text-[12px] font-semibold text-[#6547B8]" role="status">{saveMsg}</p>}
            </div>
          )}
          
          {cardView && (
          <div className="tp-cardgrid grid gap-4 bg-[#F1F5F9] p-3 sm:p-4 md:grid-cols-2 xl:grid-cols-3">
            {pagedList.map(({ t, score }) => (
              <article key={t.id} className="tp-tcard">
                <div className="flex items-start gap-3">
                  <span className="tp-tcard-avatar" aria-hidden>{t.department.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("")}</span>
                  <span className="min-w-0 flex-1">
                    <button className="block text-left text-[15px] font-bold leading-snug text-[#111827] hover:text-[#6547B8]" onClick={() => { setSel(t); setZoom(1); }}>{t.title.replace(/ \(preview listing\)$/, "")}</button>
                    <span className="mono mt-0.5 block text-[12px] text-[#8B96A9]">{t.id} · {t.source}</span>
                  </span>
                  <StatusBadge status={t.status === "Corrigendum Updated" ? "Extended" : t.status} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="tp-metricbox"><small>{tr("department")}</small><b className="block truncate text-[13.5px]">{t.department}</b><span className="text-[11.5px] text-[#8B96A9]">{t.district}, {t.province}</span></div>
                  <div className="tp-metricbox"><small>{tr("estValue")}</small><Gated entitled={entitled}><b className="mono">PKR {(t.estimatedCost/1e6).toFixed(t.estimatedCost%1e6?1:0)}M</b></Gated><span className="block text-[11.5px] text-[#8B96A9]">PEC {t.pecCategory} · {score}% {tr("matchWord")}</span></div>
                </div>
                <div className="space-y-1.5 text-[13px] text-[#334155]">
                  <p className="flex justify-between gap-2"><span>{t.category}</span><span className="mono text-[#8B96A9]">{t.pecCodes.join(" ")}</span></p>
                  <p className="flex justify-between gap-2"><span>{tr("closing")}</span><span className="mono font-semibold">{new Date(t.closing).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" })}</span></p>
                </div>
                <div className="tp-elig"><span>Eligibility · PEC {t.pecCategory} {t.pecCodes.join(" ")}</span><span className="tp-aimatch" data-tier={score>=80?"high":score>=65?"mid":"low"}>AI match {score}%</span></div>
                <DeadlineBar closing={t.closing} now={now} tr={tr} />
                <div className="tp-notesbox">
                  <button type="button" aria-expanded={expandedId === t.id} className="flex min-h-9 w-full items-center justify-between text-left"
                    onClick={() => setExpandedId(expandedId === t.id ? null : t.id)}>
                    <small>{tr("tenderDetails")} · scope</small><span aria-hidden className="font-bold text-[#6547B8]">{expandedId === t.id ? "▾" : "▸"}</span>
                  </button>
                  {expandedId === t.id
                    ? <p className="text-[13px] leading-relaxed text-[#334155]">{t.scope} PEC {t.pecCategory} · {t.pecCodes.join(" ")} · {t.district}, {t.province} · {t.source}.</p>
                    : <p className="line-clamp-1 text-[13px] leading-relaxed text-[#788092]">{t.scope}</p>}
                </div>
                <div className="mt-auto grid gap-2">
                  <button className="tp-cardbtn" onClick={() => { setSel(t); setZoom(1); }}>{tr("viewFull")} <span aria-hidden>↗</span></button>
                  <button className="tp-cardbtn tp-cardbtn-dark" onClick={() => addToBidRoom(t)}>＋ {tr("addBidRoom")}</button>
                </div>
              </article>
            ))}
            {!visibleList.length && <p className="p-2 text-sm text-muted">{tr("noMatch")}</p>}
          </div>)}
          {!cardView && (<div className="tp-listrows grid gap-2.5 bg-[#F1F5F9] p-3 lg:hidden">
            {pagedList.flatMap(({ t, score }, idx) => {
              const g = urgencyOf(daysLeftOf(t.closing, now)).key;
              const showGroup = idx === 0 || urgencyOf(daysLeftOf(pagedList[idx-1].t.closing, now)).key !== g;
              const expanded = expandedId === t.id;
              return [
                ...(showGroup ? [<div key={`g-${g}`} className={`tp-group-row tp-group-${g} rounded-xl px-3 py-2 text-[13px] font-bold`} style={{ background: g==="week"?"#FFFBEB":g==="next"?"#EFF6FF":g==="closed"?"#FEF2F2":"#EEF2FF", color: g==="week"?"#92400E":g==="next"?"#2F6FA3":g==="closed"?"#991B1B":"#3730A3", boxShadow: `inset 4px 0 0 ${g==="week"?"#C18D9B":g==="next"?"#7FA8C9":g==="closed"?"#DC2626":"#6366F1"}` }}>◷ {groupLabel(g)}<span className="tp-group-count">{groupCounts[g]} {groupCounts[g]===1?"tender":tr("tendersWord")}</span></div>] : []),
                <article key={t.id} className="tp-mobile-tender">
                  <button className="block w-full text-left" onClick={() => { setSel(t); setZoom(1); }}>
                    <span className="flex items-start justify-between gap-2"><b className="tp-link text-[14px] leading-snug">{t.title.replace(/ \(preview listing\)$/,"")}</b><span className={`tp-metric shrink-0 ${score>=80?"tp-metric-green":score>=65?"tp-metric-amber":"tp-metric-red"}`}>{score}%</span></span>
                    <span className="mt-1 block text-[12px] text-slate-500"><span className="mono">{t.id}</span> · {t.category} · {t.source}</span>
                    <span className="mt-0.5 block text-[12.5px] text-slate-500">{t.department} · {t.province}</span>
                  </button>
                  <div className="mt-2.5"><DeadlineBar closing={t.closing} now={now} tr={tr} /></div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px]">
                    <Gated entitled={entitled}><span className="mono font-bold text-[#102B3F]">PKR {(t.estimatedCost/1e6).toFixed(t.estimatedCost%1e6?1:0)}M</span></Gated>
                    <StatusBadge status={t.status === "Corrigendum Updated" ? "Extended" : t.status} />
                    <button type="button" aria-expanded={expanded} className="ml-auto min-h-9 rounded-full px-2 font-bold text-[#6547B8]" onClick={() => setExpandedId(expanded ? null : t.id)}>{expanded ? "▾" : "▸"} {tr("tenderDetails")}</button>
                  </div>
                  {expanded && <div className="mt-2 rounded-xl bg-[#F8EFF2] p-3 text-[12.5px] leading-relaxed text-[#334155]">
                    <p>{t.scope}</p>
                    <p className="mono mt-1.5">PEC {t.pecCategory} · {t.pecCodes.join(" ")} · <Gated entitled={entitled}>CDR {t.cdrPercent}% {fmtPKR(Math.round(t.estimatedCost*t.cdrPercent/100))} · {tr("tenderFee")} {fmtPKR(t.tenderFee)}</Gated></p>
                  </div>}
                  <div className="mt-2.5 flex gap-2">
                    <button className="tp-touch flex-1 rounded-full bg-[#6547B8] px-3 text-[13px] font-bold text-white" onClick={() => addToBidRoom(t)}>+ Bid Room</button>
                    <button className="tp-touch flex-1 rounded-full border border-slate-200 bg-white px-3 text-[13px] font-bold text-[#102B3F]" onClick={() => { setSel(t); setZoom(1); }}>{tr("viewFull")} ›</button>
                  </div>
                </article>,
              ];
            })}
            {!visibleList.length && <p className="p-2 text-sm text-muted">{tr("noMatch")}</p>}
          </div>)}
          {!cardView && (<div className="tp-listtable hidden lg:block"><table className="tp-table">
            <thead><tr><th>Title</th><th>{tr("department")} · Location</th><th>Value</th><th>{tr("deadlineTimeline")}<span className="block text-[10px] font-semibold normal-case text-[#94A3B8]">{tr("todayToClosing")}</span></th><th>{tr("matchWord")} %</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {pagedList.flatMap(({ t, score, reasons }, idx) => {
                const g = urgencyOf(daysLeftOf(t.closing, now)).key;
                const showGroup = idx === 0 || urgencyOf(daysLeftOf(pagedList[idx-1].t.closing, now)).key !== g;
                const expanded = expandedId === t.id;
                return [
                  ...(showGroup ? [<tr key={`g-${g}`} className={`tp-group-row tp-group-${g}`}><td colSpan={7}>◷ {groupLabel(g)}<span className="tp-group-count">{groupCounts[g]} {groupCounts[g]===1?"tender":tr("tendersWord")}</span><span className="float-right text-[11.5px] font-semibold opacity-75">{new Date(Math.min(...visibleList.filter(x=>urgencyOf(daysLeftOf(x.t.closing,now)).key===g).map(x=>+new Date(x.t.closing)))).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"short",year:"numeric"})}</span></td></tr>] : []),
                  <tr key={t.id} style={{ boxShadow: `inset 4px 0 0 ${urgencyOf(daysLeftOf(t.closing, now)).color}` }}>
                    <td><span className="flex items-start gap-1.5">
                      <button type="button" aria-expanded={expanded} aria-label={tr("tenderDetails")} className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#6547B8]" onClick={() => setExpandedId(expanded ? null : t.id)}>{expanded ? "▾" : "▸"}</button>
                      <span className="min-w-0">
                        <button className="tp-link text-left font-medium leading-snug" onClick={() => { setSel(t); setZoom(1); }}>{t.title.replace(/ \(preview listing\)$/,"")}</button>
                        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]"><span className="mono">{t.id}</span><span className="rounded-md bg-[#EEF2FF] px-1.5 py-0.5 font-semibold text-[#4338CA]">{t.category}</span><span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-semibold">{t.source}</span><span className="tp-metric tp-metric-blue !px-1.5 !py-0.5 !text-[10.5px]">PEC {t.pecCategory} {t.pecCodes.join(" ")}</span><span className="rounded-md bg-[#F5F1FC] px-1.5 py-0.5 font-semibold text-[#54399E]">AI {score}%</span></span>
                      </span></span></td>
                    <td><button className="tp-link text-left font-normal leading-snug" onClick={() => setBuyer(t.department)}>{t.department}</button><span className="block text-[11.5px] text-[#64748B]">{t.district}, {t.province}</span></td>
                    <td className="mono whitespace-nowrap"><Gated entitled={entitled}><b className="text-[#102B3F]">PKR {(t.estimatedCost/1e6).toFixed(t.estimatedCost%1e6?1:0)}M</b></Gated><span className="block text-[11px] font-normal text-[#94A3B8]">{tr("estValue")}</span></td>
                    <td><DeadlineBar closing={t.closing} now={now} tr={tr} /></td>
                    <td><span title={reasons.join(", ")} className={`tp-metric ${score>=80?"tp-metric-green":score>=65?"tp-metric-amber":"tp-metric-red"}`}>{score}%</span></td>
                    <td><StatusBadge status={t.status === "Corrigendum Updated" ? "Extended" : t.status} /> <CorrigendumBadge tender={t} /></td>
                    <td className="whitespace-nowrap"><span className="flex gap-1">
                      <button aria-label={tr("viewFull")} title={tr("viewFull")} className="grid h-9 w-9 place-items-center rounded-full border border-[#E2E8F0] text-[#475569] transition hover:border-[#A99BC9] hover:text-[#6547B8]" onClick={() => { setSel(t); setZoom(1); }}>◉</button>
                      <button aria-label={tr("addBidRoom")} title={tr("addBidRoom")} className="grid h-9 w-9 place-items-center rounded-full bg-[#EFF6FF] font-bold text-[#6547B8] transition hover:bg-[#6547B8] hover:text-white" onClick={() => addToBidRoom(t)}>＋</button>
                      <button aria-label={tr("setAlert")} title={tr("setAlert")} className="grid h-9 w-9 place-items-center rounded-full border border-[#E2E8F0] text-[#475569] transition hover:border-[#A99BC9] hover:text-[#6547B8]" onClick={() => { window.location.href = "/dashboard/alerts"; }}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></svg></button>
                    </span></td>
                  </tr>,
                  ...(expanded ? [<tr key={`${t.id}-x`}><td colSpan={7} className="!bg-[#F8EFF2]">
                    <div className="grid gap-3 py-1 lg:grid-cols-[1.4fr_1fr_auto]">
                      <div><p className="text-[10.5px] font-extrabold uppercase tracking-[.12em] text-[#6547B8]">{tr("tenderDetails")}</p>
                        <p className="mt-1 text-[13px] leading-relaxed text-[#334155]">{t.scope}</p>
                        <p className="mono mt-2 text-[12px] text-[#475569]">{t.id} · {t.source} · PEC {t.pecCategory} {t.pecCodes.join(" ")} · {tr("closing")} {new Date(t.closing).toLocaleString("en-PK")} · Opening {new Date(t.opening).toLocaleString("en-PK")}</p></div>
                      <div className="text-[12.5px] leading-loose text-[#334155]">
                        <p>CDR {t.cdrPercent}%: <Gated entitled={entitled}><b className="mono">{fmtPKR(Math.round(t.estimatedCost*t.cdrPercent/100))}</b></Gated></p>
                        <p>{tr("tenderFee")}: <Gated entitled={entitled}><b className="mono">{fmtPKR(t.tenderFee)}</b></Gated></p>
                        <p>{tr("estimatedFull")}: <Gated entitled={entitled}><b className="mono">{fmtPKR(t.estimatedCost)}</b></Gated></p>
                        {t.corrigendums.length > 0 && <p className="font-semibold text-[#B91C1C]">⚠ {t.corrigendums[t.corrigendums.length-1].note}</p>}
                      </div>
                      <div className="flex flex-col gap-2">
                        <button className="min-h-10 rounded-full bg-[#6547B8] px-4 text-[13px] font-bold text-white" onClick={() => { setSel(t); setZoom(1); }}>{tr("viewFull")} →</button>
                        <Link className="grid min-h-10 place-items-center rounded-full border border-[#B9CBD6] bg-white px-4 text-[13px] font-bold text-[#102B3F]" href="/dashboard/alerts">♩ {tr("setAlert")}</Link>
                        <button className="min-h-10 rounded-full border border-[#B9CBD6] bg-white px-4 text-[13px] font-bold text-[#102B3F]" onClick={() => addToBidRoom(t)}>＋ {tr("addBidRoom")}</button>
                      </div>
                    </div></td></tr>] : []),
                ];
              })}
              {!visibleList.length && <tr><td colSpan={7} className="text-muted">{tr("noMatch")}</td></tr>}
            </tbody>
          </table></div>)}
          <nav aria-label="Tender pages" className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E2E8F0] px-3 py-3 sm:px-4">
            <label className="flex items-center gap-2 text-[12.5px] font-semibold text-[#64748B]">{tr("perPage")}<select aria-label={tr("perPage")} className="!mt-0 !min-h-10 !w-auto !rounded-full !px-3" value={pageSize} onChange={(e)=>setPageSize(Number(e.target.value))}>{[5,10,20,50,100].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" disabled={safePage<=1} onClick={()=>setPage(safePage-1)} className="min-h-10 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-[13px] font-bold text-[#102B3F] disabled:opacity-40">‹ {tr("previous")}</button>
              {pageNumbers.map((n,i)=><span key={n} className="flex items-center gap-1.5">{i>0&&n-pageNumbers[i-1]>1&&<span className="px-1 text-[#94A3B8]">…</span>}<button type="button" aria-current={n===safePage?"page":undefined} onClick={()=>setPage(n)} className={`grid h-10 min-w-10 place-items-center rounded-full px-2 text-[13px] font-bold ${n===safePage?"bg-[#6547B8] text-white":"border border-[#E2E8F0] bg-white text-[#102B3F] hover:border-[#A99BC9]"}`}>{n}</button></span>)}
              <button type="button" disabled={safePage>=totalPages} onClick={()=>setPage(safePage+1)} className="min-h-10 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-[13px] font-bold text-[#102B3F] disabled:opacity-40">{tr("next")} ›</button>
            </div>
            <span className="mono text-[12px] text-[#64748B]">{tr("page")} {safePage}/{totalPages}</span>
          </nav>
          </div>
        </section>
        </div>
        <div className="tp-below-tenders mt-3 grid gap-3 md:grid-cols-2">
          <section className="card tp-panel tp-dash-panel tp-cell-quick min-w-0 p-4"><h2 className="text-[15px] font-bold"><span className="mr-2 text-[#6547B8]">✦</span>Quick Actions</h2>
            <div className="tp-quickgrid grid grid-cols-2 gap-2.5 mt-3 text-center text-[13px] font-semibold">
              <button type="button" className="tp-quick" onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); window.dispatchEvent(new Event("tp-open-search")); }}><span aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4a7 7 0 1 0 4.9 12.3L21 21"/></svg></span>Search Tenders</button>
              <Link className="tp-quick" href="/dashboard/alerts"><span aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/></svg></span>Create Alert</Link>
              <Link className="tp-quick" href="/dashboard/bid-room"><span aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg></span>My Watchlist</Link>
              <Link className="tp-quick" href="/dashboard/tools"><span aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg></span>View Reports</Link>
            </div></section>
          <section className="card tp-panel tp-dash-panel tp-cell-activity min-w-0 p-4"><div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="text-[15px] font-bold"><span className="mr-2 text-[#6547B8]">↻</span>Recent Activity</h2></div><Link className="inline-block py-2 text-[11px] font-bold text-[#6547B8] hover:underline" href="/dashboard/notifications">View All →</Link></div>
            <ul className="tp-activity mt-2 space-y-0 text-[12.5px] leading-snug">
              <li><span className="tp-dot" style={{ background: "#7A4FD0" }}>✦</span><span><span className="flex justify-between gap-2"><b>Matching opportunities</b><small className="mono text-[#94A3B8]">{stats.matching}</small></span><span className="text-[#64748B]">AI match 80%+ on your profile</span></span></li>
              <li><span className="tp-dot" style={{ background: "#D94F78" }}>◷</span><span><span className="flex justify-between gap-2"><b>Closing within 7 days</b><small className="mono text-[#94A3B8]">{stats.closing7}</small></span><span className="text-[#64748B]">Deadlines needing action this week</span></span></li>
              <li><span className="tp-dot" style={{ background: "#2283C7" }}>i</span><span><span className="flex justify-between gap-2"><b>Listed tenders</b><small className="mono text-[#94A3B8]">{tenders.length}</small></span><span className="text-[#64748B]">{stats.active} active · PKR {Math.round(stats.totalValue / 1e6)}M total value</span></span></li>
              <li><span className="tp-dot" style={{ background: "#171927" }}>♛</span><span><span className="flex justify-between gap-2"><b>Bid Room</b><small className="mono text-[#94A3B8]">{bidCount}</small></span><span className="text-[#64748B]">Shortlisted tenders being tracked</span></span></li>
            </ul></section>
        </div>
        <p className="text-xs text-muted mt-2">AI match is calculated live from your saved PEC codes, districts and budget band{profile.pecCodes?.length ? "" : " — set your profile on the Alerts page, otherwise a baseline score is used"}.</p>
        {added && <p className="text-sm font-semibold mt-2" style={{ color: "#6547B8" }}>{added} <Link className="underline" href="/dashboard/bid-room">Open Bid Room</Link></p>}

        <div className="mt-4"><AwardResultsPanel awards={awards} /></div>
      </div>

      <aside className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <section className="card p-4"><h2 className="font-bold">Notifications</h2>
          <ul className="text-sm space-y-2.5 mt-3">
            <li className="flex justify-between gap-2"><span>WhatsApp alerts</span><span className="badge status-closing">After live setup</span></li>
            <li className="flex justify-between gap-2"><span>Email digest 12:00 PKT</span><span className="badge status-closing">Resend key needed</span></li>
            <li className="flex justify-between gap-2"><span>In-app centre</span><Link className="inline-block py-1.5 font-bold underline" style={{ color: "#6547B8" }} href="/dashboard/notifications">Open</Link></li>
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
        <div id="tp-reports" className="scroll-mt-28"><DepartmentAnalytics /></div>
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
            <p className="text-xs text-muted mt-3">Award patterns come only from recorded, source-cited notices — no winner is claimed without one.</p>
            <DepartmentAwards awards={awards} department={buyer} />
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
                  <div className="mono">{tr("estimatedFull")}: <Gated entitled={entitled}>{fmtPKR(sel.estimatedCost)}</Gated></div>
                  <div className="mono">CDR: <Gated entitled={entitled}>2%: {fmtPKR(Math.round(sel.estimatedCost * 0.02))} · 5%: {fmtPKR(Math.round(sel.estimatedCost * 0.05))}</Gated></div>
                  <div className="mono">{tr("tenderFee")}: <Gated entitled={entitled}>{fmtPKR(sel.tenderFee)}</Gated></div>
                  <div>{tr("closing")}: <span className="mono text-crimson font-bold">{new Date(sel.closing).toLocaleString("en-PK")}</span> <span className="mono badge bg-red-50 text-crimson">{countdown(sel.closing, now)}</span></div>
                  <div>Opening: <span className="mono">{new Date(sel.opening).toLocaleString("en-PK")}</span></div>
                  <div><MatchBadge tender={sel} score={selScore.score} reasons={selScore.reasons} />
                    <ul className="text-xs text-muted mt-1 space-y-0.5">{selScore.reasons.map((r) => <li key={r}>✓ {r}</li>)}</ul></div>
                  <div className="rounded-card border border-line bg-slate-50 p-3">
                      <b className="text-sm">Canonical record</b>
                      <ul className="mono mt-1 space-y-0.5 text-xs text-[#475569]">
                        <li>NIT number: {sel.nitNumber ?? "Not in source yet"}</li>
                        <li>Pre-bid meeting: {sel.preBidAt ? new Date(sel.preBidAt).toLocaleString("en-PK") : "Not announced / not captured"}</li>
                        <li>Published: {sel.publishedAt ? new Date(sel.publishedAt).toLocaleDateString("en-PK") : "—"} · Source: {sel.source}</li>
                        {(sel.newspaperName || sel.newspaperPage) && <li>Newspaper: {sel.newspaperName ?? ""} {sel.newspaperEdition ?? ""} {sel.newspaperPage ? `· page ${sel.newspaperPage}` : ""}</li>}
                        <li>Verification: {sel.verificationStatus ?? "preview"} · Extraction confidence: {sel.confidenceScore != null ? `${sel.confidenceScore}%` : "not scored"}</li>
                        {sel.duplicateGroupId && <li>Duplicate group: {sel.duplicateGroupId}</li>}
                        {sel.submissionMethod && <li>Submission: {sel.submissionMethod}</li>}
                      </ul>
                      {!entitled && <p className="mt-2 text-xs font-semibold text-[#6547B8]">Exact cost, CDR and fee are blurred. <Link className="underline" href="/pricing">Start the 7-day free trial</Link> to reveal them.</p>}
                    </div>
                  <div className="rounded-card border border-line bg-white p-3">
                    <b className="text-sm">Eligibility</b>
                    <p className="mt-1 text-[13px] text-[#334155]">PEC category <b>{sel.pecCategory}</b> · Codes <span className="mono">{sel.pecCodes.join(" ")}</span> · Category {sel.category}. Verify eligibility from the official notice before bidding.</p>
                  </div>
                  <div className="rounded-card border border-line bg-white p-3">
                    <b className="text-sm">Official documents</b>
                    {sel.sourceUrl
                      ? <p className="mt-1 text-[13px]"><a className="font-semibold text-[#2F6FED] underline" href={sel.sourceUrl} target="_blank" rel="noopener noreferrer">Open official source notice ↗</a></p>
                      : <p className="mt-1 text-[13px] text-[#526176]">Official document link not captured in this record yet — source: {sel.source}. Use Download summary for the structured record.</p>}
                  </div>
                  {sel.corrigendums.length === 0 && <div className="rounded-card border border-line bg-slate-50 p-3"><b className="text-sm">{tr("corrigendumHistory")}</b><p className="mt-1 text-[13px] text-[#526176]">No corrigendum recorded for this tender.</p></div>}
                  <AwardForTender award={awardForTender(awards, sel)} tender={sel} />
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
