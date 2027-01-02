"use client";
import Link from "next/link";
import { useState } from "react";
import { awardTracking, fmtPKR, tenders, type Tender } from "@/lib/data";
import { awardVerified, awardAnalytics, winnerAnalytics, winnerDepartmentDrilldown, winnerProvinceDrilldown, awardsForDepartment, type AwardResult } from "@/lib/awards";
import { StatusBadge } from "@/components/Intelligence";
import { exportCsv, exportExcel } from "@/lib/exports";

/* Award results on the dashboard + tender drawer (SRS §7). Winner and
   amount render only with a cited official source; unverified rows are
   labelled and their winner/amount stay hidden. With no records yet,
   the tracking placeholders show with no winner claimed. */
export function AwardResultRows({ awards }: { awards: AwardResult[] }) {
  return (
    <div className="tp-scrollwrap overflow-x-auto mt-3"><table>
      <thead><tr><th>Tender</th><th>Department</th><th>Status</th><th>Winner / amount</th><th>Source</th></tr></thead>
      <tbody>{awards.map((a) => {
        const verified = awardVerified(a);
        return (<tr key={a.id}>
          <td><b>{a.tenderTitle}</b>{a.tenderRef && <span className="mono block text-xs text-muted">{a.tenderRef}</span>}</td>
          <td>{a.department || "—"}</td>
          <td><StatusBadge status={a.status} /></td>
          <td>{verified
            ? <>{a.winner || "—"}{a.amount ? <span className="mono block text-xs">{fmtPKR(Number(a.amount))}</span> : null}
                {a.awardedOn && <span className="mono block text-xs text-muted">{a.awardedOn}</span>}</>
            : <span className="badge bg-amber-50 text-amber-700">Unverified — winner hidden</span>}</td>
          <td>{verified
            ? <a className="font-semibold text-[#46516B] underline" href={a.sourceUrl} target="_blank" rel="noopener noreferrer">Official notice ↗</a>
            : <span className="text-muted">Not cited yet</span>}
            {a.note && <span className="block text-xs text-muted">{a.note}</span>}</td>
        </tr>);
      })}</tbody>
    </table></div>
  );
}

export function AwardResultsPanel({ awards }: { awards: AwardResult[] }) {
  const verifiedCount = awards.filter(awardVerified).length;
  return (
    <section aria-label="Award and result tracking" className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-lg">Award &amp; result tracking</h2>
        {awards.length > 0 && (
          <span className="badge bg-emerald-50 text-emerald2">
            <span className="mono">{verifiedCount}</span> source-verified · <span className="mono">{awards.length}</span> recorded
          </span>)}
      </div>
      <p className="text-sm text-muted mt-1">
        Evaluation, award and result notices recorded from official sources. A winner is shown
        only with its official notice link — never claimed without one.
      </p>
      {awards.length > 0 && <AwardAnalytics awards={awards} />}
      {awards.length > 0 && <WinnerAnalytics awards={awards} />}
      {awards.length > 0 ? <AwardResultRows awards={awards} /> : (
        <div className="tp-scrollwrap overflow-x-auto mt-3"><table>
          <thead><tr><th>Tender</th><th>Department</th><th>Status</th><th>Note</th></tr></thead>
          <tbody>{awardTracking.map((a) => <tr key={a.id}><td><b>{a.tender}</b></td><td>{a.department}</td>
            <td><StatusBadge status={a.status} /></td><td className="text-muted">{a.note}</td></tr>)}</tbody>
        </table></div>
      )}
    </section>
  );
}

const analyticsRows = (stats: ReturnType<typeof awardAnalytics>) => stats.departments.map((d) => ({
  Department: d.department, Recorded: d.recorded, Verified: d.verified, Awarded: d.awarded,
  VerifiedTotalPkr: d.totalAwardedPkr || "", AverageAwardPkr: d.averageAwardPkr ?? "",
  RepeatWinnersVerified: d.repeatWinners.map((w) => `${w.winner} (${w.wins})`).join("; "),
  Note: "Money/winners count source-verified notices only",
}));

/** Department award history: verified money only, honest empty states. */
export function AwardAnalytics({ awards }: { awards: AwardResult[] }) {
  const stats = awardAnalytics(awards);
  return (
    <div className="mt-4 rounded-card border border-line bg-slate-50 p-4" aria-label="Award history by department">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold">Award history by department</h3>
        <span className="flex gap-1.5">
          <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => exportCsv("tenderpulse-award-analytics", analyticsRows(stats))}>Export CSV</button>
          <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => exportExcel("tenderpulse-award-analytics", "Award analytics by department", analyticsRows(stats))}>Excel</button>
        </span>
        <span className="text-xs text-muted">
          {stats.byStatus.map((s) => `${s.status}: ${s.count}`).join(" · ")}
          {stats.totalAwardedPkr > 0 && <> · verified awarded total <span className="mono font-bold">{fmtPKR(stats.totalAwardedPkr)}</span></>}
        </span>
      </div>
      <div className="overflow-x-auto mt-2"><table>
        <thead><tr><th>Department</th><th>Recorded</th><th>Verified</th><th>Awarded</th><th>Verified total</th><th>Average award</th><th>Repeat winners (verified)</th></tr></thead>
        <tbody>{stats.departments.map((d) => (
          <tr key={d.department}>
            <td><b>{d.department}</b></td>
            <td className="mono">{d.recorded}</td><td className="mono">{d.verified}</td><td className="mono">{d.awarded}</td>
            <td className="mono">{d.totalAwardedPkr > 0 ? fmtPKR(d.totalAwardedPkr) : "Not verified yet"}</td>
            <td className="mono">{d.averageAwardPkr != null ? fmtPKR(d.averageAwardPkr) : "—"}</td>
            <td>{d.repeatWinners.length ? d.repeatWinners.map((w) => `${w.winner} (${w.wins})`).join(", ") : "None recorded"}</td>
          </tr>))}
        </tbody></table></div>
      <p className="mt-2 text-xs text-muted">Money and repeat winners count source-verified award notices only — unverified rows never enter these figures.</p>
    </div>
  );
}

const winnerRows = (rows: ReturnType<typeof winnerAnalytics>) => rows.map((w) => ({
  Winner: w.winner, VerifiedWins: w.wins, ShareOfVerifiedWinsPct: w.shareOfVerifiedWins,
  VerifiedTotalPkr: w.totalAwardedPkr || "", AverageAwardPkr: w.averageAwardPkr ?? "",
  Departments: w.departments.join("; "), LatestAwardedOn: w.latestAwardedOn,
  Note: "Source-verified award notices only",
}));

/** Award history by winner: verified notices only, honest empty state.
    Each winner expands into a department drilldown (per-department
    wins/total/average + the verified award rows behind them). */
export function WinnerAnalytics({ awards }: { awards: AwardResult[] }) {
  const rows = winnerAnalytics(awards);
  const [openWinner, setOpenWinner] = useState("");
  const drill = openWinner ? winnerDepartmentDrilldown(awards, openWinner) : null;
  const provDrill = openWinner ? winnerProvinceDrilldown(awards, openWinner, tenders) : [];
  return (
    <div className="mt-4 rounded-card border border-line bg-slate-50 p-4" aria-label="Award history by winner">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold">Award history by winner (verified)</h3>
        {rows.length > 0 && (
          <span className="flex gap-1.5">
            <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => exportCsv("tenderpulse-award-winners", winnerRows(rows))}>Export CSV</button>
            <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => exportExcel("tenderpulse-award-winners", "Award analytics by winner", winnerRows(rows))}>Excel</button>
          </span>)}
      </div>
      {rows.length ? (
        <div className="overflow-x-auto mt-2"><table>
          <thead><tr><th>Winner</th><th>Verified wins</th><th>Share</th><th>Verified total</th><th>Average award</th><th>Departments</th><th>Latest</th><th>Drilldown</th></tr></thead>
          <tbody>{rows.map((w) => (
            <tr key={w.winner}>
              <td><b>{w.winner}</b></td>
              <td className="mono">{w.wins}</td><td className="mono">{w.shareOfVerifiedWins}%</td>
              <td className="mono">{w.totalAwardedPkr > 0 ? fmtPKR(w.totalAwardedPkr) : "Not in notice"}</td>
              <td className="mono">{w.averageAwardPkr != null ? fmtPKR(w.averageAwardPkr) : "—"}</td>
              <td>{w.departments.join(", ") || "—"}</td>
              <td className="mono">{w.latestAwardedOn || "—"}</td>
              <td><button type="button" className="btn-ghost !py-1 text-xs" aria-expanded={openWinner === w.winner}
                onClick={() => setOpenWinner(openWinner === w.winner ? "" : w.winner)}>
                {openWinner === w.winner ? "Hide departments" : "Departments"}</button></td>
            </tr>))}
          </tbody></table></div>
      ) : <p className="mt-2 text-sm text-muted">No source-verified winner recorded yet — winners appear here only from official award notices.</p>}
      {drill && (
        <div className="mt-3 rounded-xl border border-line bg-white p-3" aria-label={`Department drilldown for ${openWinner}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold">{openWinner} — by department (verified)</h4>
            <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => exportCsv(
              `tenderpulse-winner-${openWinner.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-departments`,
              drill.departments.map((d) => ({
                Winner: openWinner, Department: d.department, VerifiedWins: d.wins,
                ShareOfWinnerWinsPct: d.shareOfWinnerWins, VerifiedTotalPkr: d.totalAwardedPkr || "",
                AverageAwardPkr: d.averageAwardPkr ?? "", LatestAwardedOn: d.latestAwardedOn,
                Note: "Source-verified award notices only",
              })))}>Export drilldown CSV</button>
          </div>
          <div className="overflow-x-auto mt-2"><table>
            <thead><tr><th>Department</th><th>Wins</th><th>Share of winner</th><th>Verified total</th><th>Average award</th><th>Latest</th></tr></thead>
            <tbody>{drill.departments.map((d) => (
              <tr key={d.department}>
                <td><b>{d.department}</b></td>
                <td className="mono">{d.wins}</td><td className="mono">{d.shareOfWinnerWins}%</td>
                <td className="mono">{d.totalAwardedPkr > 0 ? fmtPKR(d.totalAwardedPkr) : "Not in notice"}</td>
                <td className="mono">{d.averageAwardPkr != null ? fmtPKR(d.averageAwardPkr) : "—"}</td>
                <td className="mono">{d.latestAwardedOn || "—"}</td>
              </tr>))}
            </tbody></table></div>
          <h5 className="mt-3 text-sm font-bold">{openWinner} — by province (verified)</h5>
          <p className="text-xs text-muted">Province as recorded on the award, else from the matched tender — otherwise “Province not recorded”, never guessed.</p>
          <div className="overflow-x-auto mt-1"><table>
            <thead><tr><th>Province</th><th>Wins</th><th>Share of winner</th><th>Verified total</th><th>Average award</th><th>Departments</th><th>Latest</th></tr></thead>
            <tbody>{provDrill.map((d) => (
              <tr key={d.province}>
                <td><b>{d.province}</b></td>
                <td className="mono">{d.wins}</td><td className="mono">{d.shareOfWinnerWins}%</td>
                <td className="mono">{d.totalAwardedPkr > 0 ? fmtPKR(d.totalAwardedPkr) : "Not in notice"}</td>
                <td className="mono">{d.averageAwardPkr != null ? fmtPKR(d.averageAwardPkr) : "—"}</td>
                <td>{d.departments.join(", ") || "—"}</td>
                <td className="mono">{d.latestAwardedOn || "—"}</td>
              </tr>))}
            </tbody></table></div>
          <button type="button" className="btn-ghost mt-1 !py-1 text-xs" onClick={() => exportCsv(
            `tenderpulse-winner-${openWinner.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-provinces`,
            provDrill.map((d) => ({
              Winner: openWinner, Province: d.province, VerifiedWins: d.wins,
              ShareOfWinnerWinsPct: d.shareOfWinnerWins, VerifiedTotalPkr: d.totalAwardedPkr || "",
              AverageAwardPkr: d.averageAwardPkr ?? "", Departments: d.departments.join("; "),
              LatestAwardedOn: d.latestAwardedOn, Note: "Source-verified award notices only; province recorded or tender-matched, never guessed",
            })))}>Export province CSV</button>
          <ul className="mt-2 space-y-1 text-sm">
            {drill.rows.slice(0, 10).map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line px-2 py-1.5">
                <span className="min-w-0 flex-1"><b>{a.tenderTitle}</b>
                  <span className="block text-xs text-muted">{a.department || "Department not recorded"}{a.awardedOn ? ` · ${a.awardedOn}` : ""}{a.amount ? ` · ${fmtPKR(Number(a.amount))}` : ""}</span></span>
                <a className="py-1 text-xs font-semibold text-[#46516B] underline" href={a.sourceUrl} target="_blank" rel="noopener noreferrer">Official notice ↗</a>
              </li>))}
          </ul>
          {drill.rows.length > 10 && <p className="mt-1 text-xs text-muted">Showing latest 10 of <span className="mono">{drill.rows.length}</span> verified awards.</p>}
        </div>
      )}
      <p className="mt-2 text-xs text-muted">Only winners named in a cited official notice are counted — unverified rows never enter this table.</p>
    </div>
  );
}

/** Drawer block: the award/result for this tender, or an honest empty state. */
export function AwardForTender({ award, tender }: { award: AwardResult | null; tender: Tender }) {
  return (
    <div className="rounded-card border border-line bg-slate-50 p-3">
      <b className="text-sm">Award / result</b>
      {award ? (
        <div className="mt-1 space-y-1 text-sm">
          <p><StatusBadge status={award.status} />{" "}
            {awardVerified(award)
              ? <span className="badge bg-emerald-50 text-emerald2">Source cited</span>
              : <span className="badge bg-amber-50 text-amber-700">Unverified</span>}</p>
          {awardVerified(award) && award.winner && <p>Winner: <b>{award.winner}</b></p>}
          {awardVerified(award) && award.amount && <p className="mono">Award amount: {fmtPKR(Number(award.amount))}</p>}
          {award.awardedOn && <p className="mono text-xs text-muted">Award date: {award.awardedOn}</p>}
          {award.note && <p className="text-xs text-muted">{award.note}</p>}
          {awardVerified(award)
            ? <a className="inline-block py-1 font-semibold text-[#46516B] underline" href={award.sourceUrl} target="_blank" rel="noopener noreferrer">Official award notice ↗</a>
            : <p className="text-xs text-muted">Winner/amount stay hidden until an official source is cited.</p>}
        </div>
      ) : (
        <p className="mt-1 text-xs text-muted">
          No award/result recorded for this tender yet. Results appear here only from verified
          official notices — no winner is claimed before then.
        </p>
      )}
      <Link className="mt-1 inline-block py-1 text-xs font-semibold text-[#64748B] underline"
        href={`/takedown?tender=${encodeURIComponent(tender.id)}&title=${encodeURIComponent(tender.title)}`}>
        Report incorrect information / request takedown
      </Link>
    </div>
  );
}

export function DepartmentAwards({ awards, department }: { awards: AwardResult[]; department: string }) {
  const rows = awardsForDepartment(awards, department);
  if (!rows.length) return null;
  return (
    <div className="mt-4">
      <h3 className="text-sm font-bold">Recorded awards — {department} (<span className="mono">{rows.length}</span>)</h3>
      <ul className="mt-2 space-y-2 text-sm">
        {rows.slice(0, 5).map((a) => (
          <li key={a.id} className="rounded-xl border border-line p-3">
            <b>{a.tenderTitle}</b> <StatusBadge status={a.status} />
            <span className="block text-xs text-muted">
              {awardVerified(a)
                ? <>{a.winner ? `Winner: ${a.winner}` : "Winner not in notice"}{a.amount ? ` · ${fmtPKR(Number(a.amount))}` : ""} · source cited</>
                : "Unverified — winner hidden until an official source is cited"}
            </span>
          </li>))}
      </ul>
    </div>
  );
}
