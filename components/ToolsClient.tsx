"use client";
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { pecCodes, fmtPKR } from "@/lib/data";
import { useAuth } from "@/components/AuthProvider";
import { loadPecLimits, pecLimitVerified, type PecLimit } from "@/lib/pec-limits";
import { loadPecCodes, pecCodeVerified, type PecCodeEntry } from "@/lib/pec-codes";
import { exportCsv, exportExcel, exportPrintPdf, type ExportRow } from "@/lib/exports";

const RANK: Record<string, number> = { "C-A": 8, "C-B": 7, "C-1": 6, "C-2": 5, "C-3": 4, "C-4": 3, "C-5": 2, "C-6": 1 };
const MIXES: Record<string, [number, number, number]> = {
  "1:2:4 (M15)": [1, 2, 4], "1:1.5:3 (M20)": [1, 1.5, 3], "1:1:2 (M25)": [1, 1, 2], "1:3:6 (PCC)": [1, 3, 6],
};

export default function ToolsClient() {
  const { t } = useLanguage();
  const { demo } = useAuth();
  const [enteredLimits, setEnteredLimits] = useState<PecLimit[]>([]);
  const [enteredCodes, setEnteredCodes] = useState<PecCodeEntry[]>([]);
  useEffect(() => { loadPecLimits(demo).then(setEnteredLimits); loadPecCodes(demo).then(setEnteredCodes); }, [demo]);
  const [cost, setCost] = useState(50000000);
  const [myCat, setMyCat] = useState("C-5");
  const [tenderCat, setTenderCat] = useState("C-5");
  const [l, setL] = useState(10); const [b, setB] = useState(5); const [d, setD] = useState(0.15);
  const [mix, setMix] = useState("1:2:4 (M15)");
  const [wallL, setWallL] = useState(10); const [wallH, setWallH] = useState(3); const [wallT, setWallT] = useState(0.23);
  const [roadL, setRoadL] = useState(1000); const [roadW, setRoadW] = useState(3.65); const [asphaltT, setAsphaltT] = useState(0.05);
  const [fillD, setFillD] = useState(0.3);
  const [q, setQ] = useState("");
  const vol = l * b * d;
  const dry = vol * 1.54;
  const [mc, ms, ma] = MIXES[mix];
  const parts = mc + ms + ma;
  const cementBags = (dry * (mc / parts)) / 0.035; // 1 bag = 0.035 m3
  const sandM3 = dry * (ms / parts);
  const crushM3 = dry * (ma / parts);
  const brickVol = wallL * wallH * wallT;
  const bricks = brickVol * 500;
  const mortar = brickVol * 0.3;
  const earthwork = roadL * roadW * fillD;
  const asphaltVol = roadL * roadW * asphaltT;
  const asphaltTons = asphaltVol * 2.4;
  const eligible = RANK[myCat] >= RANK[tenderCat];
  const myLimit = enteredLimits.find((x) => x.category === myCat);
  const myLimitVerified = myLimit ? pecLimitVerified(myLimit) : false;
  const boqRows = (): ExportRow[] => [
    { Section: "CDR", Item: "Estimated cost", Quantity: cost, Unit: "PKR", Note: `${myCat} vs tender ${tenderCat}` },
    ...[2, 3, 5].map((p) => ({ Section: "CDR", Item: `${p}% CDR / earnest money`, Quantity: Math.round(cost * p / 100), Unit: "PKR", Note: "Verify % from official notice" })),
    { Section: "Concrete", Item: `Wet volume ${l}×${b}×${d} m, mix ${mix}`, Quantity: +vol.toFixed(3), Unit: "m3", Note: "" },
    { Section: "Concrete", Item: "Dry volume (×1.54)", Quantity: +dry.toFixed(3), Unit: "m3", Note: "" },
    { Section: "Concrete", Item: "Cement", Quantity: +cementBags.toFixed(1), Unit: "bags (50 kg)", Note: "1 bag = 0.035 m3" },
    { Section: "Concrete", Item: "Sand", Quantity: +sandM3.toFixed(3), Unit: "m3", Note: "" },
    { Section: "Concrete", Item: "Crush / aggregate", Quantity: +crushM3.toFixed(3), Unit: "m3", Note: "" },
    { Section: "Concrete", Item: "Steel @80 kg/m3", Quantity: +(vol * 80).toFixed(0), Unit: "kg", Note: "Preliminary only" },
    { Section: "Brickwork", Item: `Wall ${wallL}×${wallH}×${wallT} m volume`, Quantity: +brickVol.toFixed(3), Unit: "m3", Note: "" },
    { Section: "Brickwork", Item: "Bricks @500/m3", Quantity: Math.ceil(bricks), Unit: "nos", Note: "" },
    { Section: "Brickwork", Item: "Mortar (approx 30%)", Quantity: +mortar.toFixed(3), Unit: "m3", Note: "" },
    { Section: "Road", Item: `Earthwork fill ${roadL}×${roadW}×${fillD} m`, Quantity: +earthwork.toFixed(1), Unit: "m3", Note: "" },
    { Section: "Road", Item: "Asphalt volume", Quantity: +asphaltVol.toFixed(1), Unit: "m3", Note: `Thickness ${asphaltT} m` },
    { Section: "Road", Item: "Asphalt weight @2.4 t/m3", Quantity: +asphaltTons.toFixed(1), Unit: "ton", Note: "Rates not included — verify MRS/market" },
  ];
  const codes = useMemo(() => {
    const entered = new Map(enteredCodes.map((e) => [e.code, e]));
    const all = pecCodes.map((c) => ({ ...c, entry: entered.get(c.code) }));
    for (const e of enteredCodes) if (!all.some((c) => c.code === e.code)) all.push({ code: e.code, name: "", entry: e });
    return all.filter((c) => (c.code + c.name + (c.entry?.name || "") + (c.entry?.description || ""))
      .toLowerCase().includes(q.toLowerCase()));
  }, [q, enteredCodes]);

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <section id="cdr" className="card p-5 scroll-mt-24">
        <h2 className="font-bold text-lg">{t("toolsCdr")}</h2>
        <label className="mt-3">{t("toolsCost")}</label>
        <input type="number" min={0} value={cost} onChange={(e) => setCost(+e.target.value)} />
        <div className="grid grid-cols-3 gap-2 mt-4">
          {[2, 3, 5].map((p) => (
            <div key={p} className="bg-slate-50 border border-line rounded-md p-3">
              <div className="text-xs text-muted">{p}% CDR</div>
              <div className="mono font-bold">{fmtPKR(Math.round(cost * p / 100))}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <label>My PEC category<select value={myCat} onChange={(e) => setMyCat(e.target.value)}>{Object.keys(RANK).map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Tender PEC category<select value={tenderCat} onChange={(e) => setTenderCat(e.target.value)}>{Object.keys(RANK).map((c) => <option key={c}>{c}</option>)}</select></label>
        </div>
        <p className={`text-sm font-semibold mt-3 ${eligible ? "text-emerald2" : "text-crimson"}`}>
          {eligible
            ? `${myCat} category rank covers a ${tenderCat} tender — but always verify the financial limit against current PEC rules.`
            : `${tenderCat} tender is above your ${myCat} category — consider a JV/upgrade or check the PEC rules.`}
        </p>
        {myLimitVerified && myLimit && (
          <p className="text-sm font-semibold mt-2">
            {myLimit.noLimit
              ? `${myCat} has no financial limit per the cited PEC source.`
              : `${myCat} verified limit ${fmtPKR(myLimit.limitPkr || 0)} — this cost is ${cost <= (myLimit.limitPkr || 0) ? "within" : "above"} your limit.`}
            {" "}<a className="text-[#087F65] underline" href={myLimit.sourceUrl} target="_blank" rel="noopener noreferrer">Official PEC source ↗</a>
            {myLimit.effectiveFrom && <span className="mono text-xs text-muted"> effective {myLimit.effectiveFrom}</span>}
          </p>
        )}
        <p className="text-xs text-muted mt-2">{t("toolsVerify")} PEC financial limits are not invented here; a figure appears only after an admin enters it from the official PEC list with its source.</p>
      </section>

      <section id="boq" className="card p-5 scroll-mt-24">
        <h2 className="font-bold text-lg">{t("toolsBoq")}</h2>
        <div className="grid grid-cols-4 gap-2 mt-3">
          <div><label>{t("length")}</label><input type="number" value={l} onChange={(e) => setL(+e.target.value)} /></div>
          <div><label>{t("width")}</label><input type="number" value={b} onChange={(e) => setB(+e.target.value)} /></div>
          <div><label>{t("thickness")}</label><input type="number" value={d} step="0.01" onChange={(e) => setD(+e.target.value)} /></div>
          <div><label>Mix ratio<select value={mix} onChange={(e) => setMix(e.target.value)}>{Object.keys(MIXES).map((m) => <option key={m}>{m}</option>)}</select></label></div>
        </div>
        <ul className="mono text-sm mt-4 space-y-1">
          <li>{t("wetConcrete")}: {vol.toFixed(2)} m³</li>
          <li>{t("dryVolume")}: {dry.toFixed(2)} m³</li>
          <li>Cement: {cementBags.toFixed(1)} bags (50 kg)</li>
          <li>Sand: {sandM3.toFixed(2)} m³ · Crush/aggregate: {crushM3.toFixed(2)} m³</li>
          <li>{t("steel")}: {(vol * 80).toFixed(0)} kg ({(vol * 80 / 1000).toFixed(2)} ton)</li>
        </ul>
        <h3 className="font-bold mt-5">Brickwork</h3>
        <div className="grid grid-cols-3 gap-2 mt-2">
          <div><label>Wall length m</label><input type="number" value={wallL} onChange={(e) => setWallL(+e.target.value)} /></div>
          <div><label>Height m</label><input type="number" value={wallH} onChange={(e) => setWallH(+e.target.value)} /></div>
          <div><label>Thickness m</label><input type="number" value={wallT} step="0.01" onChange={(e) => setWallT(+e.target.value)} /></div>
        </div>
        <ul className="mono text-sm mt-3 space-y-1">
          <li>Brickwork volume: {brickVol.toFixed(2)} m³</li>
          <li>Bricks @500/m³: {Math.ceil(bricks).toLocaleString("en-PK")}</li>
          <li>Mortar (approx 30%): {mortar.toFixed(2)} m³</li>
        </ul>
        <h3 className="font-bold mt-5">Road earthwork &amp; asphalt</h3>
        <div className="grid grid-cols-4 gap-2 mt-2">
          <div><label>Length m</label><input type="number" value={roadL} onChange={(e) => setRoadL(+e.target.value)} /></div>
          <div><label>Width m</label><input type="number" value={roadW} step="0.01" onChange={(e) => setRoadW(+e.target.value)} /></div>
          <div><label>Fill depth m</label><input type="number" value={fillD} step="0.05" onChange={(e) => setFillD(+e.target.value)} /></div>
          <div><label>Asphalt m</label><input type="number" value={asphaltT} step="0.01" onChange={(e) => setAsphaltT(+e.target.value)} /></div>
        </div>
        <ul className="mono text-sm mt-3 space-y-1">
          <li>Earthwork fill: {earthwork.toFixed(1)} m³</li>
          <li>Asphalt volume: {asphaltVol.toFixed(1)} m³ · weight @2.4 t/m³: {asphaltTons.toFixed(1)} ton</li>
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[12.5px] font-bold text-[#64748B]">Export BOQ:</span>
          <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => exportCsv("tenderpulse-boq", boqRows())}>CSV</button>
          <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => exportExcel("tenderpulse-boq", "BOQ Estimate", boqRows())}>Excel</button>
          <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => exportPrintPdf("BOQ Estimate — TenderPulse Pakistan", boqRows())}>PDF</button>
        </div>
        <p className="text-xs text-muted mt-2">{t("toolsPrelim")} Verify rates separately against MRS/market; no rate has been invented here.</p>
      </section>

      <section id="pec" className="card p-5 lg:col-span-2 scroll-mt-24">
        <h2 className="font-bold text-lg">{t("toolsPec")}</h2>
        <input className="mt-3" placeholder={t("toolsSearch")} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="grid md:grid-cols-2 gap-4 mt-4">
          <div className="overflow-x-auto"><table><thead><tr><th>{t("category")}</th><th>{t("financialLimit")}</th></tr></thead>
            <tbody>{enteredLimits.map((p) => (
              <tr key={p.category}><td className="mono font-bold">{p.category}</td>
                <td>{pecLimitVerified(p)
                  ? <>{p.noLimit ? "No limit" : <span className="mono">{fmtPKR(p.limitPkr || 0)}</span>}
                      {" "}<a className="font-semibold text-[#087F65] underline" href={p.sourceUrl} target="_blank" rel="noopener noreferrer">PEC source ↗</a>
                      {p.effectiveFrom && <span className="mono block text-xs text-muted">effective {p.effectiveFrom}</span>}</>
                  : "Verify current PEC financial limit — check PEC"}</td></tr>
            ))}</tbody></table></div>
          <div className="overflow-x-auto"><table><thead><tr><th>{t("code")}</th><th>{t("work")}</th></tr></thead>
            <tbody>{codes.map((c) => (
              <tr key={c.code}><td className="mono font-bold text-indigo2">{c.code}</td>
                <td>{c.entry && pecCodeVerified(c.entry)
                  ? <>{c.entry.name} <span className="badge bg-emerald-50 text-emerald2">Verified</span>
                      {c.entry.description && <span className="block text-xs text-muted">{c.entry.description}</span>}
                      {" "}<a className="font-semibold text-[#087F65] underline" href={c.entry.sourceUrl} target="_blank" rel="noopener noreferrer">PEC source ↗</a>
                      {c.entry.effectiveFrom && <span className="mono block text-xs text-muted">effective {c.entry.effectiveFrom}</span>}</>
                  : (c.name || "Verify PEC list")}</td></tr>
            ))}</tbody></table></div>
        </div>
        {!codes.length && <p className="text-sm text-muted mt-3">No code matched this search — try CE01, CE09 or EE04.</p>}
        <p className="text-xs text-muted mt-2">Code names are not invented here; a name shows as verified only after an admin enters it from the official PEC list with its source.</p>
      </section>
    </div>
  );
}
