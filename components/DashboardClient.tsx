"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n";
import { tenders, fmtPKR, type Tender } from "@/lib/data";
import { AwardTracking, CorrigendumBadge, DepartmentAnalytics, MatchBadge, RegionalAnalytics, StatusBadge } from "@/components/Intelligence";
import { closingWithin, countdown, loadProfile, matchScore, type FirmProfile } from "@/lib/match";

const SOURCES = ["All", "Federal PPRA", "Punjab PPRA", "Sindh PPRA", "KP PPRA", "Balochistan PPRA", "EPADS", "Jang", "Dawn", "Nawaiwaqt", "Express"];
const STATUSES = ["All", "New Today", "Corrigendum / Extended", "Closing Within 48h"] as const;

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

  const kpis: [string, number, string][] = [
    [tr("kpiActive"), tenders.length, "bg-emerald2"],
    [tr("kpiClosing"), tenders.filter((t) => closingWithin(t.closing, 48, now) || t.status === "Closing Soon").length, "bg-crimson"],
    [tr("kpiMatch"), scored.filter((x) => x.score >= 80).length, "bg-success"],
    [tr("kpiBidRoom"), bidCount, "bg-amber2"],
  ];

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
    <div className="grid xl:grid-cols-[1fr_300px] gap-4">
      <div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {kpis.map(([l, v, c]) => (
            <div key={l} className="card p-4"><div className={`h-1.5 rounded ${c} mb-3`} />
              <div className="mono text-3xl font-bold">{v}</div><div className="text-sm text-muted">{l}</div></div>
          ))}
        </div>
        <div className="card p-3 mt-4 grid sm:grid-cols-3 lg:grid-cols-5 gap-2" aria-label="Tender filters">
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
        <p className="text-xs text-muted mt-2">AI match aap ke saved PEC codes, districts aur budget band se live calculate hota hai{profile.pecCodes?.length ? "" : " — Alerts page par profile set karein, warna baseline score hai"}. SAMPLE data.</p>
        {added && <p className="text-sm font-semibold text-emerald2 mt-2">{added} <Link className="underline" href="/dashboard/bid-room">Bid Room kholein</Link></p>}
        <div className="grid gap-3 mt-4">
          {list.map(({ t, score, reasons }) => (
            <article key={t.id} className="card p-4 hover:border-emerald2">
              <div className="flex flex-wrap gap-2">
                <span className="badge bg-emerald-50 text-emerald2">{t.source}</span> <StatusBadge status={t.status} />
                <span className="badge bg-indigo-50 text-indigo2 tabular-data">{t.pecCategory} · {t.pecCodes.join(" ")}</span>
                <MatchBadge tender={t} score={score} reasons={reasons} />
                <CorrigendumBadge tender={t} />
                <span className="badge bg-slate-100 text-muted mono">{countdown(t.closing, now)}</span>
              </div>
              <button className="text-left w-full" onClick={() => { setSel(t); setZoom(1); }}>
                <h2 className="font-bold mt-2">{t.title}</h2>
                <p className="font-urdu text-muted" dir="rtl" lang="ur">{t.titleUrdu}</p>
              </button>
              <p className="text-sm text-muted">
                <button className="font-semibold text-indigo2 underline" onClick={() => setBuyer(t.department)}>{t.department}</button>
                {" "}· {t.district}, {t.province} · {tr("closing")} <span className="mono text-crimson font-bold">{new Date(t.closing).toLocaleString("en-PK")}</span>
              </p>
              <p className="mono text-sm mt-1">{tr("estimated")} {fmtPKR(t.estimatedCost)} · CDR {t.cdrPercent}% = {fmtPKR(Math.round(t.estimatedCost * t.cdrPercent / 100))}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                <button className="btn !py-1.5" onClick={() => addToBidRoom(t)}>{tr("addBidRoom")}</button>
                <button className="btn-ghost !py-1.5" onClick={() => { setSel(t); setZoom(1); }}>Details / cutout</button>
              </div>
            </article>
          ))}
          {!list.length && <p className="card p-5 text-muted">{tr("noMatch")}</p>}
        </div>
        <div className="mt-4"><AwardTracking /></div>
      </div>
      <aside className="space-y-4">
        <div className="card p-4"><h2 className="font-bold">{tr("activity")}</h2>
          <ul className="text-sm text-muted space-y-3 mt-3">
            <li>● {tenders.filter((t) => t.corrigendums.length).length} corrigendum linked (sample)</li>
            <li>● Digest scheduled 12:00 PM PKT</li>
            <li>● Bid Room: <span className="mono">{bidCount}</span> shortlisted</li>
          </ul></div>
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
