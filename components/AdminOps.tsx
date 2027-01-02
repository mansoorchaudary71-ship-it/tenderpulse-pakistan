"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { demoGet, demoSet } from "@/lib/demo-store";
import { exportCsv, exportExcel } from "@/lib/exports";
import { tenders, type Tender } from "@/lib/data";
import { duplicateScore, liveDuplicatePairs, tenderCandidate } from "@/lib/duplicates";
import { TAKEDOWN_KEY, takedownAgeingReport, takedownSlaBreaches, takedownSlaDigest, type TakedownRequest, type TakedownStatus } from "@/lib/takedown";
import { syncTakedownSlaAlerts } from "@/lib/notifications";
import { loadPecCodesLocal, storePecCodesLocal, pecCodeVerified, emptyPecCode, pecCodeCsvRows, parsePecCodesCsv, mergePecCodeImport, type PecCodeEntry } from "@/lib/pec-codes";
import { loadPecAudit, appendPecAudit, diffPecLimits, diffPecCodes, pecAuditCsvRows, type PecAuditEntry } from "@/lib/pec-audit";
import { loadGroupHistory, recordGroupHistory, groupHistoryCsvRows, type GroupHistoryEvent } from "@/lib/group-history";
import { loadPecLimitsLocal, storePecLimitsLocal, pecLimitVerified, pecLimitCsvRows, parsePecLimitsCsv, mergePecLimitImport, type PecLimit } from "@/lib/pec-limits";

/* Admin operations (SRS §9): source registry, moderation queue with manual
   tender entry, coupons. Browser store in demo; Supabase tables
   source_registry / moderation_queue / coupons when signed in as admin.
   Punjab PPRA is first and Federal PPRA EPADS is the accessible fallback by
   owner decision (2027-01-01): proceed without permission because no
   permission or explicit prohibition was found; no permission is claimed.
   Portal Scout auto-publishes official-source rows to tenders and stores an
   approved audit record here; manual/public leads remain pending review. */
type Source = { id: string; name: string; kind: string; url: string; enabled: boolean; note: string };
type QueueItem = { id: string; title: string; department: string; province: string; closing: string; source: string; status: string; note: string; mergedInto?: string; duplicateOf?: string; district?: string; category?: string; opening?: string; published?: string; sourceUrl?: string; externalId?: string; verificationStatus?: string; confidenceScore?: number | null; rawMetadata?: Record<string, unknown>; publishedTenderId?: string };
type Award = { id: string; tenderRef: string; tenderTitle: string; department: string; province: string; status: string; winner: string; amount: string; awardedOn: string; sourceUrl: string; note: string };
type Coupon = { id: string; code: string; percentOff: number; active: boolean; note: string };
type AgentControl = { agent: string; label: string; enabled: boolean; note: string };
type PlanConfig = { plan: string; name: string; monthly: number; annualMonthly: number; active: boolean };
type AgentLog = { agent: string; status: string; message: string; created_at: string };

const seedAgents: AgentControl[] = [
  { agent: "portal_scout", label: "Agent 1 · Portal Scout", enabled: true, note: "PPRA/EPADS listing fetch" },
  { agent: "epaper_cropper", label: "Agent 2 · E-Paper Cropper", enabled: true, note: "Newspaper page capture" },
  { agent: "civil_analyst", label: "Agent 3 · Civil Analyst", enabled: true, note: "Gemini extraction" },
  { agent: "client_concierge", label: "Agent 4 · Client Concierge", enabled: true, note: "Digest / alerts" },
];
/* Launch placeholder prices — owner confirms final pricing; admin edits here
   are configuration only until checkout reads plan_config on the Node deploy. */
const seedPlans: PlanConfig[] = [
  { plan: "starter", name: "Starter", monthly: 2999, annualMonthly: 2399, active: true },
  { plan: "pro", name: "Pro Contractor", monthly: 5999, annualMonthly: 4799, active: true },
  { plan: "enterprise", name: "Enterprise", monthly: 14999, annualMonthly: 11999, active: true },
];

const seedSources: Source[] = [
  { id: "src-punjab-ppra", name: "Punjab PPRA", kind: "Portal", url: "http://eproc.punjab.gov.pk/ActiveTenders.aspx", enabled: true, note: "Owner decision: proceed without permission; no permission or explicit prohibition found. Public metadata only, attribution/original link, auto-publish with approved audit record; admin can remove later." },
  { id: "src-federal-ppra-epads", name: "Federal PPRA EPADS", kind: "Portal", url: "https://epads.gov.pk/", enabled: true, note: "Official public Open Opportunities listing. Fallback after Punjab PPRA; one capped request, max 100 rows, public metadata only, attribution/original link, auto-publish with approved audit record; admin can remove later. No permission is claimed." },
  { id: "src-jang-epaper", name: "Jang e-paper", kind: "E-paper", url: "https://jang.com.pk/", enabled: false, note: "Automated collection/republication permission not verified; publisher permission required." },
  { id: "src-dawn-epaper", name: "Dawn e-paper", kind: "E-paper", url: "https://epaper.dawn.com/", enabled: false, note: "Dawn terms prohibit republication without prior written permission." },
  { id: "src-nawaiwaqt-epaper", name: "Nawaiwaqt e-paper", kind: "E-paper", url: "https://www.nawaiwaqt.com.pk/", enabled: false, note: "Automated collection/republication permission not verified; publisher permission required." },
  { id: "src-express-epaper", name: "Express e-paper", kind: "E-paper", url: "https://www.express.com.pk/", enabled: false, note: "Express material may not be redistributed or derived from; written permission required." },
];

export default function AdminOps() {
  const { demo, user } = useAuth();
  const [sources, setSources] = useState<Source[]>(seedSources);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [msg, setMsg] = useState("");
  const [manual, setManual] = useState({ title: "", department: "", province: "Punjab", closing: "", source: "Manual entry", note: "" });
  const [coupon, setCoupon] = useState({ code: "", percentOff: 10 });
  const [agents, setAgents] = useState<AgentControl[]>(seedAgents);
  const [plans, setPlans] = useState<PlanConfig[]>(seedPlans);
  const [agentLogs, setAgentLogs] = useState<AgentLog[]>([]);
  const [mergeKeep, setMergeKeep] = useState("");
  const [mergeDrop, setMergeDrop] = useState("");
  const [awards, setAwards] = useState<Award[]>([]);
  const [award, setAward] = useState({ tenderRef: "", tenderTitle: "", department: "", province: "", status: "Result awaited", winner: "", amount: "", awardedOn: "", sourceUrl: "", note: "" });
  const [takedowns, setTakedowns] = useState<TakedownRequest[]>([]);
  const [dupGroups, setDupGroups] = useState<Record<string, string>>({});
  const [pecLimits, setPecLimits] = useState<PecLimit[]>([]);
  const [pecCodeRows, setPecCodeRows] = useState<PecCodeEntry[]>([]);
  const [bulkSel, setBulkSel] = useState<string[]>([]);
  const [bulkGroup, setBulkGroup] = useState("");
  const [groupRename, setGroupRename] = useState<Record<string, string>>({});
  const [groupMergeInto, setGroupMergeInto] = useState<Record<string, string>>({});
  const [slaNotified, setSlaNotified] = useState(0);
  const [pecAudit, setPecAudit] = useState<PecAuditEntry[]>([]);
  const [groupHistory, setGroupHistory] = useState<GroupHistoryEvent[]>([]);
  const [slaCopy, setSlaCopy] = useState(() => demoGet("tp-sla-digest-copy", { lastCopiedPktDate: "", snoozedPktDate: "" }));

  useEffect(() => {
    const storedSources = demoGet<Source[]>("tp-admin-sources", seedSources);
    setSources([...seedSources.map((seed) => storedSources.find((x) => x.id === seed.id) || seed),
      ...storedSources.filter((x) => !seedSources.some((seed) => seed.id === x.id) && x.id !== "src-newspapers")]);
    setQueue(demoGet<QueueItem[]>("tp-admin-queue", []));
    setCoupons(demoGet<Coupon[]>("tp-admin-coupons", []));
    setAgents(demoGet<AgentControl[]>("tp-admin-agents", seedAgents));
    setPlans(demoGet<PlanConfig[]>("tp-admin-plans", seedPlans));
    setAwards(demoGet<Award[]>("tp-admin-awards", []).map((a) => ({ ...a, tenderRef: a.tenderRef || "", province: a.province || "" })));
    setTakedowns(demoGet<TakedownRequest[]>(TAKEDOWN_KEY, []));
    setDupGroups(demoGet<Record<string, string>>("tp-admin-dup-groups", {}));
    setPecLimits(loadPecLimitsLocal());
    setPecCodeRows(loadPecCodesLocal());
    setPecAudit(loadPecAudit());
    setGroupHistory(loadGroupHistory());
    if (!demo && user) {
      const sb = getSupabase(); if (!sb) return;
      sb.from("source_registry").select("id,name,kind,url,enabled,note").then(({ data }) => { if (data?.length) setSources(data as Source[]); });
      sb.from("moderation_queue").select("id,title,department,province,district,category,closing_at,opening_at,published_at,source,source_url,external_id,verification_status,confidence_score,raw_metadata,published_tender_id,status,note").order("created_at", { ascending: false })
        .then(({ data }) => { if (data?.length) setQueue(data.map((r: any) => ({ ...r, closing: r.closing_at || "", opening: r.opening_at || "", published: r.published_at || "", sourceUrl: r.source_url || "", externalId: r.external_id || "", verificationStatus: r.verification_status || "pending_review", confidenceScore: r.confidence_score, rawMetadata: r.raw_metadata || {}, publishedTenderId: r.published_tender_id || "" }))); });
      sb.from("coupons").select("id,code,percent_off,active,note").then(({ data }) => {
        if (data?.length) setCoupons(data.map((r: any) => ({ id: r.id, code: r.code, percentOff: r.percent_off, active: r.active, note: r.note || "" })));
      });
      sb.from("agent_controls").select("agent,enabled,note").then(({ data }) => {
        if (data?.length) setAgents(seedAgents.map((a) => {
          const row = data.find((r: any) => r.agent === a.agent);
          return row ? { ...a, enabled: !!row.enabled, note: row.note || a.note } : a;
        }));
      });
      sb.from("plan_config").select("plan,name,monthly,annual_monthly,active").then(({ data }) => {
        if (data?.length) setPlans(data.map((r: any) => ({ plan: r.plan, name: r.name, monthly: r.monthly, annualMonthly: r.annual_monthly, active: !!r.active })));
      });
      sb.from("award_results").select("id,tender_ref,tender_title,department,province,status,winner,amount,awarded_on,source_url,note").order("created_at", { ascending: false })
        .then(({ data }) => { if (data?.length) setAwards(data.map((r: any) => ({
          id: r.id, tenderRef: r.tender_ref || "", tenderTitle: r.tender_title, department: r.department || "", province: r.province || "", status: r.status,
          winner: r.winner || "", amount: r.amount ? String(r.amount) : "",
          awardedOn: r.awarded_on || "", sourceUrl: r.source_url || "", note: r.note || "",
        }))); });
      sb.from("takedown_requests").select("id,reference,requester_name,requester_email,organization,tender_ref,tender_title,tender_url,reason,details,evidence_url,status,admin_note,created_at")
        .order("created_at", { ascending: false })
        .then(({ data }) => { if (data?.length) setTakedowns(data.map((r: any) => ({
          id: r.id, reference: r.reference || "", requesterName: r.requester_name,
          requesterEmail: r.requester_email, organization: r.organization || "",
          tenderRef: r.tender_ref || "", tenderTitle: r.tender_title, tenderUrl: r.tender_url || "",
          reason: r.reason, details: r.details, evidenceUrl: r.evidence_url || "",
          status: r.status, adminNote: r.admin_note || "", createdAt: r.created_at,
        }))); });
      sb.from("pec_category_limits").select("category,limit_pkr,no_limit,source_url,effective_from,note").then(({ data }) => {
        if (data?.length) setPecLimits(loadPecLimitsLocal().map((e) => {
          const r: any = data.find((x: any) => x.category === e.category);
          return r ? { category: e.category, limitPkr: r.limit_pkr != null ? Number(r.limit_pkr) : null,
            noLimit: !!r.no_limit, sourceUrl: r.source_url || "", effectiveFrom: r.effective_from || "", note: r.note || "" } : e;
        }));
      });
      sb.from("pec_codes").select("code,name,description,source_url,effective_from,note").order("code").then(({ data }) => {
        if (data?.length) setPecCodeRows(loadPecCodesLocal().map((e) => {
          const r: any = data.find((x: any) => x.code === e.code);
          return r ? { code: e.code, name: r.name || "", description: r.description || "",
            sourceUrl: r.source_url || "", effectiveFrom: r.effective_from || "", note: r.note || "" } : e;
        }).concat(data.filter((r: any) => !loadPecCodesLocal().some((e) => e.code === r.code))
          .map((r: any) => ({ code: r.code, name: r.name || "", description: r.description || "",
            sourceUrl: r.source_url || "", effectiveFrom: r.effective_from || "", note: r.note || "" }))));
      });
      sb.from("agent_logs").select("agent,status,message,created_at").order("created_at", { ascending: false }).limit(8)
        .then(({ data }) => { if (data?.length) setAgentLogs(data as AgentLog[]); });
    }
  }, [demo, user]);

  const saveSources = (next: Source[]) => { setSources(next); demoSet("tp-admin-sources", next); };
  const saveQueue = (next: QueueItem[]) => { setQueue(next); demoSet("tp-admin-queue", next); };
  const saveCoupons = (next: Coupon[]) => { setCoupons(next); demoSet("tp-admin-coupons", next); };
  const saveAgents = (next: AgentControl[]) => { setAgents(next); demoSet("tp-admin-agents", next); };
  const savePlans = (next: PlanConfig[]) => { setPlans(next); demoSet("tp-admin-plans", next); };

  async function toggleAgent(a: AgentControl) {
    const next = agents.map((x) => x.agent === a.agent ? { ...x, enabled: !x.enabled } : x);
    saveAgents(next);
    const enabled = !a.enabled;
    if (!demo && user) {
      const { error } = await getSupabase()!.from("agent_controls")
        .upsert({ agent: a.agent, enabled, note: a.note, updated_by: user.id, updated_at: new Date().toISOString() }, { onConflict: "agent" });
      setMsg(error ? `Kill switch saved in this browser; database sync failed: ${error.message}`
        : `${a.label} ${enabled ? "enabled" : "STOPPED — next scheduled run will skip it"}.`);
    } else setMsg(`${a.label} ${enabled ? "enabled" : "stopped"} in this browser. Live runs read agent_controls once keys are connected.`);
  }

  async function savePlanConfig() {
    if (!demo && user) {
      const { error } = await getSupabase()!.from("plan_config").upsert(
        plans.map((pl) => ({ plan: pl.plan, name: pl.name, monthly: pl.monthly, annual_monthly: pl.annualMonthly, active: pl.active, updated_by: user.id, updated_at: new Date().toISOString() })),
        { onConflict: "plan" });
      setMsg(error ? `Plan config saved in this browser; database sync failed: ${error.message}` : "Plan / price configuration saved.");
    } else setMsg("Plan / price configuration saved in this browser. Checkout reads it on the Node deploy; prices stay launch placeholders until the owner confirms final pricing.");
  }

  /* Freshness & accuracy (SRS §9/§13): computed from the current tender set
     and queue — measured, never invented. Live agent runs appear from
     agent_logs once the workflow runs with keys. */
  const now = Date.now();
  const verified = tenders.filter((t) => t.verificationStatus === "verified").length;
  const withConfidence = tenders.filter((t) => typeof t.confidenceScore === "number");
  const avgConfidence = withConfidence.length
    ? Math.round(withConfidence.reduce((a, t) => a + (t.confidenceScore || 0), 0) / withConfidence.length) : null;
  const closing7 = tenders.filter((t) => { const d = (new Date(t.closing).getTime() - now) / 864e5; return d >= 0 && d <= 7; }).length;
  const stale = tenders.filter((t) => new Date(t.closing).getTime() < now).length;
  const queueBy = (st: string) => queue.filter((q) => q.status === st).length;
  const queueLiveMatchesCount = queue
    .filter((q) => q.status === "pending" || q.status === "approved")
    .reduce((n, q) => n + tenders.filter((t) => duplicateScore(q, tenderCandidate(t)) >= 0.6).length, 0);
  const freshness: [string, string][] = [
    ["Tenders in set", String(tenders.length)],
    ["Verified", `${verified} (${tenders.length ? Math.round(verified / tenders.length * 100) : 0}%)`],
    ["Avg extraction confidence", avgConfidence === null ? "Not measured yet" : `${avgConfidence}%`],
    ["Closing within 7 days", String(closing7)],
    ["Past closing (stale)", String(stale)],
    ["Queue pending / auto-published approved / rejected", `${queueBy("pending")} / ${queueBy("approved")} / ${queueBy("rejected")}`],
    ["Queue matches vs live tenders", String(queueLiveMatchesCount)],
    ["Takedown open / actioned", `${takedowns.filter((r) => r.status === "received" || r.status === "under_review").length} / ${takedowns.filter((r) => r.status === "actioned").length}`],
    ["Takedown SLA breaches (ack / decision)", `${takedownSlaDigest(takedowns).ackOverdue} / ${takedownSlaDigest(takedowns).decisionOverdue}`],
    ["Sources enabled", `${sources.filter((x) => x.enabled).length} / ${sources.length}`],
    ["Agents enabled", `${agents.filter((x) => x.enabled).length} / ${agents.length}`],
    ["Last agent run", agentLogs[0] ? `${agentLogs[0].agent} · ${agentLogs[0].status} · ${agentLogs[0].created_at.slice(0, 16).replace("T", " ")}` : "No live runs recorded yet"],
  ];

  async function addManual(e: React.FormEvent) {
    e.preventDefault();
    const item: QueueItem = { id: `mq-${Date.now()}`, ...manual, status: "pending" };
    saveQueue([item, ...queue]);
    setManual({ title: "", department: "", province: "Punjab", closing: "", source: "Manual entry", note: "" });
    if (!demo && user) {
      const { error } = await getSupabase()!.from("moderation_queue").insert({
        title: item.title, department: item.department, province: item.province,
        closing_at: item.closing || null, source: item.source, note: item.note || null, submitted_by: user.id,
      });
      setMsg(error ? "Queued in this browser; database insert failed: " + error.message : "Manual tender queued for review.");
    } else setMsg("Manual tender queued for review (this browser). Publish stays an admin decision after verification.");
  }

  async function decide(item: QueueItem, status: "approved" | "rejected") {
    if (status === "rejected") {
      saveQueue(queue.map((q) => (q.id === item.id ? { ...q, status } : q)));
      if (!demo && user) {
        const sb = getSupabase()!;
        const tenderId = item.publishedTenderId || item.externalId;
        if (tenderId) await sb.from("tenders").delete().eq("id", tenderId);
        await sb.from("moderation_queue").update({ status, reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq("id", item.id);
      }
      setMsg(item.publishedTenderId
        ? "Removed from live tenders. The rejected audit record prevents Portal Scout from republishing it."
        : "Rejected and kept in the queue record.");
      return;
    }
    if (demo || !user) {
      saveQueue(queue.map((q) => (q.id === item.id ? { ...q, status } : q)));
      setMsg("Approved in this browser only. Sign in as admin on the live deploy to publish this tender.");
      return;
    }
    const sb = getSupabase()!;
    const tenderId = item.externalId || `MQ-${item.id}`;
    const closingAt = item.closing
      ? (item.closing.length === 10 ? `${item.closing}T23:59:59+05:00` : item.closing)
      : null;
    const raw = item.rawMetadata || {};
    const { error: publishError } = await sb.from("tenders").upsert({
      id: tenderId,
      source: item.source,
      source_external_id: item.externalId || null,
      province: item.province || null,
      district: item.district || null,
      department: item.department || null,
      title: item.title,
      category: item.category || null,
      closing_at: closingAt,
      opening_at: item.opening || null,
      published_at: item.published || null,
      status: typeof raw.status_text === "string" && raw.status_text ? raw.status_text : "New",
      scope: item.category || null,
      raw_url: item.sourceUrl || null,
      nit_number: typeof raw.reference === "string" ? raw.reference : null,
      confidence_score: item.confidenceScore ?? null,
      verification_status: "verified",
      is_sample: false,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    if (publishError) {
      setMsg(`Publish failed; queue item stays pending: ${publishError.message}`);
      return;
    }
    const { error: queueError } = await sb.from("moderation_queue").update({
      status, verification_status: "verified", published_tender_id: tenderId,
      reviewed_by: user.id, reviewed_at: new Date().toISOString(),
    }).eq("id", item.id);
    saveQueue(queue.map((q) => (q.id === item.id ? { ...q, status, verificationStatus: "verified", publishedTenderId: tenderId } : q)));
    setMsg(queueError
      ? `Tender published as ${tenderId}; queue sync failed: ${queueError.message}`
      : `Approved and published to live tenders as ${tenderId}, with original-source attribution.`);
  }

  /* Duplicate detection (SRS §3/§9): same normalized title tokens +
     department similarity inside the queue. Suggestion only — an admin
     merges explicitly; nothing is auto-deleted or auto-published. */
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2);
  const similarity = (a: QueueItem, b: QueueItem) => {
    const A = new Set(norm(a.title)), B = new Set(norm(b.title));
    if (!A.size || !B.size) return 0;
    const hit = [...A].filter((w) => B.has(w)).length;
    let score = hit / Math.max(A.size, B.size);
    if (a.department && a.department.toLowerCase() === b.department.toLowerCase()) score += 0.2;
    if (a.closing && a.closing === b.closing) score += 0.1;
    return Math.min(1, score);
  };
  const duplicatePairs = queue.flatMap((a, i) => queue.slice(i + 1)
    .filter((b) => a.status !== "merged" && b.status !== "merged")
    .map((b) => ({ a, b, score: similarity(a, b) }))
    .filter((x) => x.score >= 0.6)).sort((x, y) => y.score - x.score);

  /* Duplicate detection against the LIVE tender set (not only the queue):
     queue items that match a published tender, plus live-vs-live pairs.
     Suggestion only — marking a queue item merged is an explicit admin
     action and live records are never auto-merged or deleted. */
  const queueLiveMatches = queue
    .filter((q) => q.status === "pending" || q.status === "approved")
    .flatMap((q) => tenders
      .map((t) => ({ q, t, score: duplicateScore(q, tenderCandidate(t)) }))
      .filter((x) => x.score >= 0.6))
    .sort((x, y) => y.score - x.score);
  const livePairs = liveDuplicatePairs(tenders);

  async function markDuplicateOfLive(q: QueueItem, t: Tender) {
    const note = [q.note, `Duplicate of live tender ${t.id} (${t.source}) — marked by admin, kept for audit.`]
      .filter(Boolean).join(" · ");
    saveQueue(queue.map((x) => x.id === q.id ? { ...x, status: "merged", mergedInto: t.id, duplicateOf: t.id, note } : x));
    if (!demo && user) {
      const { error } = await getSupabase()!.from("moderation_queue").update({
        status: "merged", note, duplicate_of_label: t.id,
        duplicate_of_tender_id: /^[0-9a-f-]{36}$/i.test(t.id) ? t.id : null,
        reviewed_by: user.id, reviewed_at: new Date().toISOString(),
      }).eq("id", q.id);
      setMsg(error ? `Marked duplicate in this browser; database sync failed: ${error.message}`
        : `Queue item marked as duplicate of live tender ${t.id}. The live record is untouched.`);
    } else setMsg(`Queue item marked as duplicate of live tender ${t.id} in this browser. The live record is untouched.`);
  }

  /* Takedown review: status moves only by admin decision; actioned means
     the admin has corrected/removed the listing through the normal
     publishing path — this queue never edits live tenders itself. */
  async function decideTakedown(req: TakedownRequest, status: TakedownStatus) {
    const next = takedowns.map((x) => x.id === req.id ? { ...x, status } : x);
    setTakedowns(next); demoSet(TAKEDOWN_KEY, next);
    if (!demo && user) {
      const { error } = await getSupabase()!.from("takedown_requests")
        .update({ status, reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq("id", req.id);
      setMsg(error ? `Status saved in this browser; database sync failed: ${error.message}`
        : `Takedown ${req.reference} marked ${status.replace("_", " ")}.`);
    } else setMsg(`Takedown ${req.reference} marked ${status.replace("_", " ")} in this browser.`);
  }

  async function mergeDuplicates() {
    const keep = queue.find((q) => q.id === mergeKeep);
    const drop = queue.find((q) => q.id === mergeDrop);
    if (!keep || !drop || keep.id === drop.id) { setMsg("Choose two different queue items to merge."); return; }
    const merged: QueueItem = {
      ...keep,
      closing: keep.closing || drop.closing,
      source: keep.source || drop.source,
      note: [keep.note, drop.note ? `Merged duplicate (${drop.source || "queue"}): ${drop.note}` : `Merged duplicate from ${drop.source || "queue"}.`]
        .filter(Boolean).join(" · "),
    };
    saveQueue(queue.map((q) => q.id === keep.id ? merged
      : q.id === drop.id ? { ...q, status: "merged", mergedInto: keep.id } : q));
    setMergeKeep(""); setMergeDrop("");
    if (!demo && user) {
      const sb = getSupabase()!;
      const r1 = await sb.from("moderation_queue").update({ note: merged.note, closing_at: merged.closing || null }).eq("id", keep.id);
      const r2 = await sb.from("moderation_queue").update({
        status: "merged", merged_into_id: /^[0-9a-f-]{36}$/i.test(keep.id) ? keep.id : null,
        reviewed_by: user.id, reviewed_at: new Date().toISOString(),
      }).eq("id", drop.id);
      setMsg(r1.error || r2.error
        ? `Merged in this browser; database sync failed: ${(r1.error || r2.error)?.message}`
        : "Duplicates merged. The kept record stays in review — publishing still needs source verification.");
    } else setMsg("Duplicates merged in this browser. The kept record stays in review — nothing was auto-published.");
  }

  /* Award / result entry (SRS §7): recorded only from an official notice
     the admin cites. Winner/amount stay blank until verified — never
     invented, and unverified rows are labelled as such. */
  async function addAward(e: React.FormEvent) {
    e.preventDefault();
    const row: Award = { id: `aw-${Date.now()}`, ...award };
    const next = [row, ...awards];
    setAwards(next); demoSet("tp-admin-awards", next);
    setAward({ tenderRef: "", tenderTitle: "", department: "", province: "", status: "Result awaited", winner: "", amount: "", awardedOn: "", sourceUrl: "", note: "" });
    if (!demo && user) {
      const { error } = await getSupabase()!.from("award_results").insert({
        tender_ref: row.tenderRef || null,
        tender_title: row.tenderTitle, department: row.department || null, status: row.status,
        winner: row.winner || null, amount: row.amount ? Number(row.amount) : null,
        awarded_on: row.awardedOn || null, source_url: row.sourceUrl || null,
        note: row.note || null, province: row.province || null, verified: Boolean(row.sourceUrl), entered_by: user.id,
      });
      setMsg(error ? `Award saved in this browser; database insert failed: ${error.message}` : "Award / result recorded.");
    } else setMsg("Award / result recorded in this browser. It is shown as verified only with an official source link.");
  }

  async function addCoupon(e: React.FormEvent) {
    e.preventDefault();
    const code = coupon.code.trim().toUpperCase();
    if (!code || coupons.some((c) => c.code === code)) { setMsg("Coupon code is empty or already exists."); return; }
    const row: Coupon = { id: `cp-${Date.now()}`, code, percentOff: Math.min(90, Math.max(1, coupon.percentOff)), active: true, note: "" };
    saveCoupons([row, ...coupons]); setCoupon({ code: "", percentOff: 10 });
    if (!demo && user) {
      const { error } = await getSupabase()!.from("coupons").insert({ code: row.code, percent_off: row.percentOff, active: true });
      setMsg(error ? "Coupon saved in this browser; database insert failed: " + error.message : `Coupon ${code} created.`);
    } else setMsg(`Coupon ${code} saved in this browser. Checkout application activates with live payments.`);
  }

  /* Audit/history recorders: browser store always; live also inserts
     into pec_entry_audit / duplicate_group_history (admin RLS). */
  async function recordPecAudit(entries: PecAuditEntry[]) {
    if (!entries.length) return;
    setPecAudit(appendPecAudit(entries));
    if (!demo && user) await getSupabase()!.from("pec_entry_audit").insert(entries.map((e) => ({
      kind: e.kind, entry_key: e.key, field: e.field, before_value: e.before,
      after_value: e.after, verified_after: e.verifiedAfter, entered_by: user.id,
    }))).then(() => {}, () => {});
  }
  async function recordGroup(e: Omit<GroupHistoryEvent, "id" | "at">) {
    setGroupHistory(recordGroupHistory(e));
    if (!demo && user) await getSupabase()!.from("duplicate_group_history").insert({
      action: e.action, group_id: e.group || null, previous_group_id: e.previousGroup || null,
      tender_ids: e.tenderIds, note: e.note || null, entered_by: user.id,
    }).then(() => {}, () => {});
  }

  /* Duplicate group assignment on LIVE tenders: grouping only — both
     records stay published and untouched until an admin merges through
     the normal publishing path. Group id = shared duplicate_group_id. */
  async function assignDupGroup(a: Tender, b: Tender) {
    const groupId = dupGroups[a.id] || dupGroups[b.id] || `DUP-${a.id}-${b.id}`;
    const next = { ...dupGroups, [a.id]: groupId, [b.id]: groupId };
    setDupGroups(next); demoSet("tp-admin-dup-groups", next);
    recordGroup({ action: "assign", group: groupId, previousGroup: dupGroups[a.id] || dupGroups[b.id] || "", tenderIds: [a.id, b.id], note: "Pair assigned from suggested duplicates" });
    if (!demo && user) {
      const uuid = /^[0-9a-f-]{36}$/i;
      const ids = [a.id, b.id].filter((id) => uuid.test(id));
      if (ids.length) {
        const { error } = await getSupabase()!.from("tenders")
          .update({ duplicate_group_id: groupId }).in("id", ids);
        setMsg(error ? `Group ${groupId} saved in this browser; database sync failed: ${error.message}`
          : `Duplicate group ${groupId} assigned. Both tenders stay published — merge is a separate admin decision.`);
        return;
      }
    }
    setMsg(`Duplicate group ${groupId} assigned in this browser. Both tenders stay published — nothing was merged or deleted.`);
  }
  async function clearDupGroup(t: Tender) {
    const prevGroup = dupGroups[t.id] || "";
    const next = { ...dupGroups }; delete next[t.id];
    setDupGroups(next); demoSet("tp-admin-dup-groups", next);
    recordGroup({ action: "remove", group: "", previousGroup: prevGroup, tenderIds: [t.id], note: "Removed from duplicate group" });
    if (!demo && user && /^[0-9a-f-]{36}$/i.test(t.id)) {
      await getSupabase()!.from("tenders").update({ duplicate_group_id: null }).eq("id", t.id);
    }
    setMsg(`${t.id} removed from its duplicate group.`);
  }

  /* PEC verified limits entry: figures come from the official PEC list
     the admin cites — code never invents a limit. A row without a
     source link stays "check PEC" on the Tools page. */
  async function savePecLimits() {
    recordPecAudit(diffPecLimits(loadPecLimitsLocal(), pecLimits));
    storePecLimitsLocal(pecLimits);
    if (!demo && user) {
      const { error } = await getSupabase()!.from("pec_category_limits").upsert(
        pecLimits.map((r) => ({ category: r.category, limit_pkr: r.noLimit ? null : r.limitPkr,
          no_limit: r.noLimit, source_url: r.sourceUrl || null,
          effective_from: r.effectiveFrom || null, note: r.note || null,
          updated_by: user.id, updated_at: new Date().toISOString() })),
        { onConflict: "category" });
      setMsg(error ? `PEC limits saved in this browser; database sync failed: ${error.message}`
        : "PEC limits saved. Only rows with an official source link show a figure on Tools.");
    } else setMsg("PEC limits saved in this browser. Only rows with an official source link show a figure on Tools — the rest stay check PEC.");
  }

  /* PEC limits CSV import: stages rows in the editor only — admin
     reviews then clicks Save PEC limits. Verified rule unchanged. */
  async function importPecLimits(file: File) {
    const text = await file.text();
    const { rows, errors } = parsePecLimitsCsv(text);
    if (!rows.length) { setMsg(`PEC limits import failed: ${errors.join(" ") || "no rows found."}`); return; }
    const merged = mergePecLimitImport(pecLimits, rows);
    setPecLimits(merged.rows);
    setMsg(`PEC limits CSV staged: ${merged.updated} categor${merged.updated === 1 ? "y" : "ies"} updated in the editor — review, then Save PEC limits.${errors.length ? " Notes: " + errors.join(" ") : ""}`);
  }

  /* Duplicate-group rename / merge groups: renaming a group relabels
     every member; merging moves all members of one group into another
     existing group. Grouping only — tenders stay published, nothing
     is merged or deleted as records. */
  async function renameDupGroup(oldGroup: string, newGroupRaw: string) {
    const newGroup = newGroupRaw.trim();
    if (!newGroup) { setMsg("Enter a new group name first."); return; }
    if (newGroup === oldGroup) { setMsg(`Group is already named ${oldGroup}.`); return; }
    const memberIds = Object.entries(dupGroups).filter(([, g]) => g === oldGroup).map(([id]) => id);
    if (!memberIds.length) { setMsg(`No tenders in group ${oldGroup}.`); return; }
    const next = { ...dupGroups }; memberIds.forEach((id) => { next[id] = newGroup; });
    setDupGroups(next); demoSet("tp-admin-dup-groups", next);
    const merging = Object.values(dupGroups).includes(newGroup);
    recordGroup({ action: merging ? "merge_groups" : "rename", group: newGroup, previousGroup: oldGroup, tenderIds: memberIds, note: merging ? "Groups merged (relabel only)" : "Group renamed" });
    if (!demo && user) {
      const uuidIds = memberIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
      if (uuidIds.length) {
        const { error } = await getSupabase()!.from("tenders").update({ duplicate_group_id: newGroup }).in("id", uuidIds);
        setMsg(error ? `Group ${oldGroup} ${merging ? "merged into" : "renamed to"} ${newGroup} in this browser (${memberIds.length} tenders); database sync failed: ${error.message}`
          : `Group ${oldGroup} ${merging ? "merged into" : "renamed to"} ${newGroup} — ${memberIds.length} tender(s) relabelled, all stay published.`);
        return;
      }
    }
    setMsg(`Group ${oldGroup} ${merging ? "merged into" : "renamed to"} ${newGroup} in this browser — ${memberIds.length} tender(s) relabelled, all stay published, nothing merged or deleted as records.`);
  }

  /* PEC codes verified entry: names come from the official PEC list the
     admin cites — code never invents a specialization name. */
  async function savePecCodes() {
    const rows = pecCodeRows.filter((r) => r.code.trim())
      .map((r) => ({ ...r, code: r.code.trim().toUpperCase() }));
    recordPecAudit(diffPecCodes(loadPecCodesLocal(), rows));
    setPecCodeRows(rows); storePecCodesLocal(rows);
    if (!demo && user) {
      const { error } = await getSupabase()!.from("pec_codes").upsert(
        rows.map((r) => ({ code: r.code, name: r.name || null, description: r.description || null,
          source_url: r.sourceUrl || null, effective_from: r.effectiveFrom || null,
          note: r.note || null, updated_by: user.id, updated_at: new Date().toISOString() })),
        { onConflict: "code" });
      setMsg(error ? `PEC codes saved in this browser; database sync failed: ${error.message}`
        : "PEC codes saved. Only rows with a name + official source link show as verified on Tools.");
    } else setMsg("PEC codes saved in this browser. Only rows with a name + official source link show as verified on Tools — the rest stay verify PEC list.");
  }

  /* PEC codes CSV import: stages rows in the editor only — admin reviews
     then clicks Save PEC codes. Verified rule unchanged. */
  async function importPecCodes(file: File) {
    const text = await file.text();
    const { rows, errors } = parsePecCodesCsv(text);
    if (!rows.length) { setMsg(`PEC codes import failed: ${errors.join(" ") || "no rows found."}`); return; }
    const merged = mergePecCodeImport(pecCodeRows, rows);
    setPecCodeRows(merged.rows);
    setMsg(`PEC codes CSV staged: ${merged.added} added, ${merged.updated} updated in the editor — review, then Save PEC codes.${errors.length ? " Notes: " + errors.join(" ") : ""}`);
  }

  /* Duplicate-group BULK assign: select 2+ live tenders, one shared group.
     Grouping only — nothing merged, unpublished or deleted. */
  async function bulkAssignDupGroup() {
    const ids = [...new Set(bulkSel)];
    if (ids.length < 2) { setMsg("Select at least two tenders for a duplicate group."); return; }
    const existing = ids.map((id) => dupGroups[id]).find(Boolean);
    const groupId = bulkGroup.trim() || existing || `DUP-${ids.join("-")}`;
    const next = { ...dupGroups }; ids.forEach((id) => { next[id] = groupId; });
    setDupGroups(next); demoSet("tp-admin-dup-groups", next);
    recordGroup({ action: "bulk_assign", group: groupId, previousGroup: existing || "", tenderIds: ids, note: "Bulk assign" });
    if (!demo && user) {
      const uuidIds = ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
      if (uuidIds.length) {
        const { error } = await getSupabase()!.from("tenders").update({ duplicate_group_id: groupId }).in("id", uuidIds);
        setMsg(error ? `Group ${groupId} saved in this browser for ${ids.length} tenders; database sync failed: ${error.message}`
          : `Duplicate group ${groupId} assigned to ${ids.length} tenders. All stay published — merge is a separate decision.`);
        return;
      }
    }
    setMsg(`Duplicate group ${groupId} assigned to ${ids.length} tenders in this browser. All stay published — nothing merged or deleted.`);
  }
  async function bulkClearDupGroup() {
    const ids = [...new Set(bulkSel)];
    if (!ids.length) { setMsg("Select tenders to remove from duplicate groups."); return; }
    const prevGroups = [...new Set(ids.map((id) => dupGroups[id]).filter(Boolean))].join(", ");
    const next = { ...dupGroups }; ids.forEach((id) => delete next[id]);
    setDupGroups(next); demoSet("tp-admin-dup-groups", next);
    recordGroup({ action: "bulk_remove", group: "", previousGroup: prevGroups, tenderIds: ids, note: "Bulk remove" });
    if (!demo && user) {
      const uuidIds = ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
      if (uuidIds.length) await getSupabase()!.from("tenders").update({ duplicate_group_id: null }).in("id", uuidIds);
    }
    setMsg(`${ids.length} tender(s) removed from duplicate groups.`);
  }

  const ageing = takedownAgeingReport(takedowns);
  const slaBreaches = takedownSlaBreaches(takedowns);
  /* SLA breach -> admin in-app notification (deduped per reference). */
  useEffect(() => {
    if (!slaBreaches.length) return;
    syncTakedownSlaAlerts({ demo, userId: user?.id }, takedowns)
      .then((fresh) => { if (fresh.length) setSlaNotified((n) => n + fresh.length); })
      .catch(() => { /* banner below still shows the breach */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [takedowns.map((r) => r.reference + r.status).join("|"), demo, user?.id]);

  return (
    <div className="space-y-4">
      {msg && <p className="text-sm font-semibold text-emerald2" role="status">{msg}</p>}

      <section className="card p-5">
        <h2 className="font-bold">Source registry</h2>
        <p className="mt-1 text-sm text-muted">Punjab PPRA runs first and Federal PPRA EPADS is the accessible fallback, enabled by owner decision without a permission claim. Portal Scout reads one public listing page per source per run and auto-publishes official-source metadata to live tenders and keeps an approved audit record here; no admin approval is needed. Manual/public leads still wait for review.</p>
        <div className="mt-3 space-y-2">
          {sources.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
              <div className="min-w-0 flex-1">
                <b className="text-sm">{s.name}</b> <span className="badge bg-slate-100 text-muted">{s.kind}</span>
                <span className={`badge ml-1 ${s.enabled ? "bg-emerald-50 text-emerald2" : "bg-amber-50 text-amber-700"}`}>{s.enabled ? "Enabled" : "Disabled"}</span>
                <p className="text-xs text-muted">{s.note}</p>
              </div>
              <input aria-label={`${s.name} verified URL`} className="max-w-64" placeholder="Verified official URL"
                value={s.url} onChange={(e) => saveSources(sources.map((x) => x.id === s.id ? { ...x, url: e.target.value } : x))} />
              <button type="button" className="btn-ghost !py-1 text-xs" disabled={!s.url.trim() && !s.enabled}
                onClick={() => saveSources(sources.map((x) => x.id === s.id ? { ...x, enabled: !x.enabled } : x))}>
                {s.enabled ? "Disable" : "Enable"}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Auto-published audit, moderation queue &amp; manual entry</h2>
          {queue.length > 0 && <button type="button" className="btn-ghost !py-1 text-xs"
            onClick={() => exportCsv("tenderpulse-moderation-queue", queue.map((q) => ({ Title: q.title, Department: q.department, Province: q.province, District: q.district || "", Category: q.category || "", Closing: q.closing, Opening: q.opening || "", Published: q.published || "", Source: q.source, OriginalURL: q.sourceUrl || "", ExternalID: q.externalId || "", Verification: q.verificationStatus || "pending_review", Confidence: q.confidenceScore ?? "", Status: q.status, Note: q.note })))}>Export CSV</button>}
        </div>
        <form onSubmit={addManual} className="mt-3 grid gap-2 sm:grid-cols-2">
          <input aria-label="Tender title" required placeholder="Tender title" value={manual.title} onChange={(e) => setManual({ ...manual, title: e.target.value })} />
          <input aria-label="Department" required placeholder="Department" value={manual.department} onChange={(e) => setManual({ ...manual, department: e.target.value })} />
          <select aria-label="Province" value={manual.province} onChange={(e) => setManual({ ...manual, province: e.target.value })}>
            {["Punjab", "Sindh", "KPK", "Balochistan", "Islamabad"].map((p) => <option key={p}>{p}</option>)}
          </select>
          <input aria-label="Closing date" type="date" value={manual.closing} onChange={(e) => setManual({ ...manual, closing: e.target.value })} />
          <input aria-label="Source" placeholder="Source" value={manual.source} onChange={(e) => setManual({ ...manual, source: e.target.value })} />
          <input aria-label="Review note" placeholder="Verification note" value={manual.note} onChange={(e) => setManual({ ...manual, note: e.target.value })} />
          <button className="btn sm:col-span-2">Add to review queue</button>
        </form>
        <div className="mt-3 space-y-2">
          {!queue.length && <p className="text-sm text-muted">Queue is empty. Official portal rows will appear here as approved audit records after auto-publishing; manual entries and user-submitted leads wait here for review.</p>}
          {queue.map((q) => (
            <article key={q.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
              <div className="min-w-0 flex-1">
                <b className="text-sm">{q.title}</b>
                <span className={`badge ml-2 ${q.status === "approved" ? "bg-emerald-50 text-emerald2" : q.status === "rejected" ? "bg-red-50 text-crimson" : "bg-amber-50 text-amber-700"}`}>{q.status}</span>
                <p className="text-xs text-muted">{q.department} · {q.province}{q.district ? ` · ${q.district}` : ""}{q.category ? ` · ${q.category}` : ""} · {q.source}{q.closing ? ` · closing ${q.closing}` : ""}{q.opening ? ` · opening ${q.opening.slice(0, 16).replace("T", " ")}` : ""}{q.published ? ` · published ${q.published.slice(0, 10)}` : ""}</p>
                <p className="text-xs text-muted">{q.verificationStatus || "pending_review"}{typeof q.confidenceScore === "number" ? ` · confidence ${q.confidenceScore}%` : ""}{q.externalId ? <> · <span className="mono">{q.externalId}</span></> : ""}{q.publishedTenderId ? <> · published as <span className="mono">{q.publishedTenderId}</span></> : ""}</p>
                {q.sourceUrl && <p className="text-xs"><a className="font-semibold text-emerald2 underline" href={q.sourceUrl} target="_blank" rel="noreferrer">Original source</a></p>}
                {q.note && <p className="text-xs text-muted">{q.note}</p>}
              </div>
              {q.status === "pending" && <>
                <button type="button" className="btn !py-1 text-xs" onClick={() => decide(q, "approved")}>Approve</button>
                <button type="button" className="btn-ghost !py-1 text-xs !text-crimson" onClick={() => decide(q, "rejected")}>Reject</button>
              </>}
              {q.status === "approved" && (q.publishedTenderId || q.externalId) && (
                <button type="button" className="btn-ghost !py-1 text-xs !text-crimson" onClick={() => decide(q, "rejected")}>Remove</button>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Duplicate merge</h2>
        <p className="mt-1 text-sm text-muted">Likely duplicates in the queue are suggested by title, department and closing date. Merging keeps one record in review and marks the other merged; merged official-source audit rows are not republished by Portal Scout.</p>
        {duplicatePairs.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {duplicatePairs.slice(0, 6).map(({ a, b, score }) => (
              <li key={a.id + b.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
                <span className="badge bg-amber-50 text-amber-700">{Math.round(score * 100)}% similar</span>
                <span className="min-w-0 flex-1"><b>{a.title}</b> <span className="text-muted">vs</span> <b>{b.title}</b>
                  <span className="block text-xs text-muted">{a.department} · {a.source} / {b.department} · {b.source}</span></span>
                <button type="button" className="btn-ghost !py-1 text-xs"
                  onClick={() => { setMergeKeep(a.id); setMergeDrop(b.id); }}>Select pair</button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <select aria-label="Keep this record" value={mergeKeep} onChange={(e) => setMergeKeep(e.target.value)}>
            <option value="">Keep this record…</option>
            {queue.filter((q) => q.status !== "merged").map((q) => <option key={q.id} value={q.id}>{q.title} ({q.source})</option>)}
          </select>
          <select aria-label="Merge this duplicate into it" value={mergeDrop} onChange={(e) => setMergeDrop(e.target.value)}>
            <option value="">Merge this duplicate…</option>
            {queue.filter((q) => q.status !== "merged").map((q) => <option key={q.id} value={q.id}>{q.title} ({q.source})</option>)}
          </select>
          <button type="button" className="btn" onClick={mergeDuplicates}>Merge duplicates</button>
        </div>
        {queue.some((q) => q.status === "merged") && (
          <p className="mt-2 text-xs text-muted"><span className="mono">{queue.filter((q) => q.status === "merged").length}</span> merged record(s) kept for audit.</p>
        )}
        <h3 className="mt-5 text-sm font-bold">Queue vs live tenders</h3>
        <p className="mt-1 text-sm text-muted">Pending/approved queue items that match a published tender. Marking one merged keeps it for audit and leaves the live record untouched.</p>
        {queueLiveMatches.length ? (
          <ul className="mt-3 space-y-1 text-sm">
            {queueLiveMatches.slice(0, 8).map(({ q, t, score }) => (
              <li key={q.id + t.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
                <span className="badge bg-amber-50 text-amber-700">{Math.round(score * 100)}% similar</span>
                <span className="min-w-0 flex-1"><b>{q.title}</b> <span className="text-muted">matches live</span> <b>{t.title}</b>
                  <span className="block text-xs text-muted">{q.department} · {q.source} / <span className="mono">{t.id}</span> · {t.department} · {t.source} · closing {t.closing.slice(0, 10)}</span></span>
                <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => markDuplicateOfLive(q, t)}>
                  Mark queue item duplicate
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-muted">No queue item currently matches a live tender at 60%+ similarity.</p>}
        <h3 className="mt-5 text-sm font-bold">Live tender set duplicates</h3>
        {livePairs.length ? (
          <ul className="mt-3 space-y-1 text-sm">
            {livePairs.slice(0, 8).map(({ a, b, score }) => (
              <li key={a.id + b.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
                <span className="badge bg-red-50 text-crimson">{Math.round(score * 100)}% similar</span>
                <span className="min-w-0 flex-1"><b>{a.title}</b> <span className="mono text-xs text-muted">{a.id}</span>
                  <span className="text-muted"> vs </span><b>{b.title}</b> <span className="mono text-xs text-muted">{b.id}</span>
                  <span className="block text-xs text-muted">Verify both against the official notices before merging live records — never auto-merged.</span></span>
                {dupGroups[a.id] && dupGroups[a.id] === dupGroups[b.id]
                  ? <span className="badge bg-indigo-50 text-indigo2 mono">{dupGroups[a.id]}</span>
                  : <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => assignDupGroup(a, b)}>Assign duplicate group</button>}
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-muted">No duplicate pairs inside the current live tender set (<span className="mono">{tenders.length}</span> tenders checked).</p>}
        <h3 className="mt-5 text-sm font-bold">Bulk assign duplicate group</h3>
        <p className="mt-1 text-sm text-muted">Select two or more live tenders and assign one shared duplicate group in a single action. Grouping only — every tender stays published, nothing is merged or deleted.</p>
        <div className="mt-3 space-y-1">
          {tenders.map((t) => (
            <label key={t.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3 text-sm">
              <input type="checkbox" className="!w-auto" checked={bulkSel.includes(t.id)}
                onChange={(e) => setBulkSel(e.target.checked ? [...bulkSel, t.id] : bulkSel.filter((x) => x !== t.id))} />
              <span className="min-w-0 flex-1"><b>{t.title}</b> <span className="mono text-xs text-muted">{t.id}</span>
                <span className="block text-xs text-muted">{t.department} · {t.source} · closing {t.closing.slice(0, 10)}</span></span>
              {dupGroups[t.id] && <span className="badge bg-indigo-50 text-indigo2 mono">{dupGroups[t.id]}</span>}
            </label>))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input aria-label="Bulk duplicate group name" placeholder="Group name (optional — auto if blank)" className="max-w-72"
            value={bulkGroup} onChange={(e) => setBulkGroup(e.target.value)} />
          <button type="button" className="btn" disabled={bulkSel.length < 2} onClick={bulkAssignDupGroup}>
            Assign group to selected (<span className="mono">{bulkSel.length}</span>)</button>
          <button type="button" className="btn-ghost" disabled={!bulkSel.length} onClick={bulkClearDupGroup}>Remove selected from groups</button>
          <button type="button" className="btn-ghost" onClick={() => setBulkSel([...new Set(livePairs.flatMap(({ a, b }) => [a.id, b.id]))])}
            disabled={!livePairs.length}>Select suggested pairs</button>
          {bulkSel.length > 0 && <button type="button" className="btn-ghost" onClick={() => setBulkSel([])}>Clear selection</button>}
        </div>
        {Object.keys(dupGroups).length > 0 && (
          <div className="mt-3">
            <h4 className="text-sm font-bold">Assigned duplicate groups — rename / merge groups</h4>
            <div className="mt-2 space-y-2">
              {[...new Set(Object.values(dupGroups))].sort().map((group) => {
                const members = Object.entries(dupGroups).filter(([, g]) => g === group).map(([id]) => id);
                const otherGroups = [...new Set(Object.values(dupGroups))].filter((g) => g !== group).sort();
                return (
                  <div key={group} className="rounded-xl border border-line p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge bg-indigo-50 text-indigo2 mono">{group}</span>
                      <span className="text-xs text-muted"><span className="mono">{members.length}</span> tender(s)</span>
                      <input aria-label={`Rename group ${group}`} placeholder="New group name" className="max-w-56 !py-1 text-xs"
                        value={groupRename[group] || ""} onChange={(e) => setGroupRename({ ...groupRename, [group]: e.target.value })} />
                      <button type="button" className="btn-ghost !py-1 text-xs"
                        onClick={() => renameDupGroup(group, groupRename[group] || "")}>Rename group</button>
                      {otherGroups.length > 0 && (<>
                        <select aria-label={`Merge group ${group} into`} className="!w-auto !py-1 text-xs"
                          value={groupMergeInto[group] || ""} onChange={(e) => setGroupMergeInto({ ...groupMergeInto, [group]: e.target.value })}>
                          <option value="">Merge into group…</option>
                          {otherGroups.map((g) => <option key={g} value={g}>{g}</option>)}
                        </select>
                        <button type="button" className="btn-ghost !py-1 text-xs" disabled={!groupMergeInto[group]}
                          onClick={() => renameDupGroup(group, groupMergeInto[group])}>Merge groups</button>
                      </>)}
                    </div>
                    <ul className="mt-2 space-y-1 text-sm">
                      {members.map((id) => {
                        const t = tenders.find((x) => x.id === id);
                        return (<li key={id} className="flex flex-wrap items-center gap-2">
                          <span className="min-w-0 flex-1"><b>{t?.title || id}</b> <span className="mono text-xs text-muted">{id}</span></span>
                          <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => t && clearDupGroup(t)}>Remove from group</button>
                        </li>);
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted">Renaming/merging groups only relabels members. Grouping never unpublishes or merges a tender record — it only marks records for the merge decision.</p>
          </div>
        )}
      </section>

      <section className="card p-5">
        <h2 className="font-bold">PEC category limits (verified entry)</h2>
        <p className="mt-1 text-sm text-muted">Enter each financial limit from the official PEC list with its source link and effective date. Rows without a source link stay “check PEC” on the Tools page — no limit is ever invented.</p>
        <div className="mt-3 space-y-2">
          {pecLimits.map((r, i) => (
            <div key={r.category} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-[64px_1fr_auto_1fr_150px]">
              <span className="mono font-bold self-center">{r.category}</span>
              <input aria-label={`${r.category} limit PKR`} type="number" min={0} disabled={r.noLimit}
                placeholder="Limit PKR (official list)" value={r.limitPkr ?? ""}
                onChange={(e) => setPecLimits(pecLimits.map((x, j) => j === i ? { ...x, limitPkr: e.target.value ? Number(e.target.value) : null } : x))} />
              <label className="flex items-center gap-1 text-xs font-semibold">
                <input type="checkbox" className="!w-auto" checked={r.noLimit}
                  onChange={(e) => setPecLimits(pecLimits.map((x, j) => j === i ? { ...x, noLimit: e.target.checked } : x))} /> No limit
              </label>
              <input aria-label={`${r.category} official source URL`} type="url" placeholder="Official PEC source URL"
                value={r.sourceUrl}
                onChange={(e) => setPecLimits(pecLimits.map((x, j) => j === i ? { ...x, sourceUrl: e.target.value } : x))} />
              <input aria-label={`${r.category} effective from`} type="date" value={r.effectiveFrom}
                onChange={(e) => setPecLimits(pecLimits.map((x, j) => j === i ? { ...x, effectiveFrom: e.target.value } : x))} />
              <span className={`badge sm:col-span-5 ${pecLimitVerified(r) ? "bg-emerald-50 text-emerald2" : "bg-amber-50 text-amber-700"}`}>
                {pecLimitVerified(r) ? "Verified — figure shows on Tools with source" : "Not verified — Tools shows check PEC"}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="btn-ghost cursor-pointer">
            Import CSV
            <input type="file" accept=".csv,text/csv" className="sr-only" aria-label="Import PEC limits CSV"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) importPecLimits(f); e.target.value = ""; }} />
          </label>
          <button type="button" className="btn-ghost" onClick={() => exportCsv("tenderpulse-pec-limits", pecLimitCsvRows(pecLimits))}>Export CSV</button>
          <button type="button" className="btn-ghost" onClick={() => exportExcel("tenderpulse-pec-limits", "PEC category limits", pecLimitCsvRows(pecLimits))}>Excel</button>
          <button type="button" className="btn-ghost" onClick={() => exportCsv("tenderpulse-pec-limits-template",
            pecLimits.map((r) => ({ category: r.category, limit_pkr: "", no_limit: "no", source_url: "", effective_from: "", note: "" })))}>CSV template</button>
          <button type="button" className="btn" onClick={savePecLimits}>Save PEC limits</button>
        </div>
        <p className="mt-2 text-xs text-muted">CSV columns: <span className="mono">category,limit_pkr,no_limit,source_url,effective_from,note</span>. Import stages rows in this editor only — review, then Save. A figure shows on Tools only with limit/no-limit + official source link.</p>
      </section>

      <section className="card p-5">
        <h2 className="font-bold">PEC specialization codes (verified entry)</h2>
        <p className="mt-1 text-sm text-muted">Enter each code name from the official PEC list with its source link and effective date. Rows without a name + source link stay “verify PEC list” on the Tools page — no code name is ever invented.</p>
        <div className="mt-3 space-y-2">
          {pecCodeRows.map((r, i) => (
            <div key={i} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-[90px_1fr_1fr_150px]">
              <input aria-label="PEC code" placeholder="CE01" className="mono font-bold uppercase" value={r.code}
                onChange={(e) => setPecCodeRows(pecCodeRows.map((x, j) => j === i ? { ...x, code: e.target.value.toUpperCase() } : x))} />
              <input aria-label={`${r.code || "PEC code"} official name`} placeholder="Official name (PEC list)" value={r.name}
                onChange={(e) => setPecCodeRows(pecCodeRows.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
              <input aria-label={`${r.code || "PEC code"} official source URL`} type="url" placeholder="Official PEC source URL" value={r.sourceUrl}
                onChange={(e) => setPecCodeRows(pecCodeRows.map((x, j) => j === i ? { ...x, sourceUrl: e.target.value } : x))} />
              <input aria-label={`${r.code || "PEC code"} effective from`} type="date" value={r.effectiveFrom}
                onChange={(e) => setPecCodeRows(pecCodeRows.map((x, j) => j === i ? { ...x, effectiveFrom: e.target.value } : x))} />
              <input aria-label={`${r.code || "PEC code"} description`} placeholder="Description / scope (optional, from source)" className="sm:col-span-4" value={r.description}
                onChange={(e) => setPecCodeRows(pecCodeRows.map((x, j) => j === i ? { ...x, description: e.target.value } : x))} />
              <span className={`badge sm:col-span-4 ${pecCodeVerified(r) ? "bg-emerald-50 text-emerald2" : "bg-amber-50 text-amber-700"}`}>
                {pecCodeVerified(r) ? "Verified — name shows on Tools with source" : "Not verified — Tools shows verify PEC list"}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-ghost" onClick={() => setPecCodeRows([...pecCodeRows, emptyPecCode()])}>Add code</button>
          <label className="btn-ghost cursor-pointer">
            Import CSV
            <input type="file" accept=".csv,text/csv" className="sr-only" aria-label="Import PEC codes CSV"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) importPecCodes(f); e.target.value = ""; }} />
          </label>
          <button type="button" className="btn-ghost" onClick={() => exportCsv("tenderpulse-pec-codes", pecCodeCsvRows(pecCodeRows))}>Export CSV</button>
          <button type="button" className="btn-ghost" onClick={() => exportExcel("tenderpulse-pec-codes", "PEC specialization codes", pecCodeCsvRows(pecCodeRows))}>Excel</button>
          <button type="button" className="btn-ghost" onClick={() => exportCsv("tenderpulse-pec-codes-template", [{ code: "CE01", name: "", description: "", source_url: "", effective_from: "", note: "" }])}>CSV template</button>
          <button type="button" className="btn" onClick={savePecCodes}>Save PEC codes</button>
        </div>
        <p className="mt-2 text-xs text-muted">CSV columns: <span className="mono">code,name,description,source_url,effective_from,note</span>. Import stages rows in this editor only — review, then Save. A row shows verified only with a name + official source link.</p>
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Award / result entry</h2>
          {awards.length > 0 && <button type="button" className="btn-ghost !py-1 text-xs"
            onClick={() => exportCsv("tenderpulse-award-results", awards.map((a) => ({
              TenderRef: a.tenderRef, Tender: a.tenderTitle, Department: a.department, Status: a.status, Winner: a.winner,
              Amount: a.amount, AwardedOn: a.awardedOn, Province: a.province, Source: a.sourceUrl, Note: a.note,
            })))}>Export CSV</button>}
        </div>
        <p className="mt-1 text-sm text-muted">Record an award only from the official notice. Leave winner/amount blank until verified; a source link marks the row verified.</p>
        <form onSubmit={addAward} className="mt-3 grid gap-2 sm:grid-cols-2">
          <input aria-label="Award tender ID" placeholder="Tender ID / NIT (links the drawer, e.g. TP-001)" value={award.tenderRef} onChange={(e) => setAward({ ...award, tenderRef: e.target.value })} />
          <input aria-label="Award tender title" required placeholder="Tender title" value={award.tenderTitle} onChange={(e) => setAward({ ...award, tenderTitle: e.target.value })} />
          <input aria-label="Award department" placeholder="Department" value={award.department} onChange={(e) => setAward({ ...award, department: e.target.value })} />
          <select aria-label="Award province" value={award.province} onChange={(e) => setAward({ ...award, province: e.target.value })}>
            <option value="">Province — as in notice (optional)</option>
            {["Punjab", "Sindh", "KPK", "Balochistan", "Islamabad", "Gilgit-Baltistan", "Azad Kashmir"].map((x) => <option key={x}>{x}</option>)}
          </select>
          <select aria-label="Award status" value={award.status} onChange={(e) => setAward({ ...award, status: e.target.value })}>
            {["Result awaited", "Under evaluation", "Awarded", "Cancelled", "Re-tendered"].map((x) => <option key={x}>{x}</option>)}
          </select>
          <input aria-label="Winner (only if verified)" placeholder="Winner — only if verified" value={award.winner} onChange={(e) => setAward({ ...award, winner: e.target.value })} />
          <input aria-label="Award amount PKR" type="number" min={0} placeholder="Award amount PKR (verified only)" value={award.amount} onChange={(e) => setAward({ ...award, amount: e.target.value })} />
          <input aria-label="Award date" type="date" value={award.awardedOn} onChange={(e) => setAward({ ...award, awardedOn: e.target.value })} />
          <input aria-label="Official source URL" type="url" placeholder="Official source URL (marks verified)" value={award.sourceUrl} onChange={(e) => setAward({ ...award, sourceUrl: e.target.value })} />
          <input aria-label="Award note" placeholder="Note" value={award.note} onChange={(e) => setAward({ ...award, note: e.target.value })} />
          <button className="btn sm:col-span-2">Record award / result</button>
        </form>
        <div className="mt-3 space-y-2">
          {!awards.length && <p className="text-sm text-muted">No award results recorded yet. Historical patterns appear only from verified entries.</p>}
          {awards.map((a) => (
            <article key={a.id} className="rounded-xl border border-line p-3">
              <b className="text-sm">{a.tenderTitle}</b>
              <span className="badge ml-2 bg-slate-100 text-muted">{a.status}</span>
              <span className={`badge ml-1 ${a.sourceUrl ? "bg-emerald-50 text-emerald2" : "bg-amber-50 text-amber-700"}`}>{a.sourceUrl ? "Source cited" : "Unverified"}</span>
              <p className="text-xs text-muted">{a.department}{a.winner ? ` · Winner: ${a.winner}` : ""}{a.amount ? ` · PKR ${Number(a.amount).toLocaleString("en-PK")}` : ""}{a.awardedOn ? ` · ${a.awardedOn}` : ""}{a.note ? ` · ${a.note}` : ""}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Takedown / correction requests</h2>
          {takedowns.length > 0 && <button type="button" className="btn-ghost !py-1 text-xs"
            onClick={() => exportCsv("tenderpulse-takedown-requests", takedowns.map((r) => ({
              Reference: r.reference, Requester: r.requesterName, Email: r.requesterEmail,
              Organization: r.organization, TenderRef: r.tenderRef, Tender: r.tenderTitle,
              Reason: r.reason, Status: r.status, Created: r.createdAt,
            })))}>Export CSV</button>}
        </div>
        {slaBreaches.length > 0 && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm" role="alert" aria-label="Takedown SLA breach notification">
            <b className="text-crimson">SLA breach — <span className="mono">{slaBreaches.length}</span> overdue target(s)</b>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {slaBreaches.map((b) => <li key={b.dedupeKey}><b>{b.title}</b> — {b.body}</li>)}
            </ul>
            <p className="mt-1 text-xs text-muted">
              In-app admin notification created{slaNotified ? ` (${slaNotified} new this visit)` : ""} — see Notifications. Deduped per reference, so reopening Admin does not duplicate it. Targets, not guarantees.
            </p>
          </div>)}
        <p className="mt-1 text-sm text-muted">Public requests from <span className="mono">/takedown</span>. Review against the official notice; “actioned” records that you corrected/removed the listing through the publishing path — this queue never edits live tenders itself.</p>
        <div className="mt-3 rounded-card border border-line bg-slate-50 p-4" aria-label="Takedown SLA ageing report">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">SLA ageing report</h3>
            {takedowns.length > 0 && <button type="button" className="btn-ghost !py-1 text-xs"
              onClick={() => exportCsv("tenderpulse-takedown-sla-ageing", takedowns.map((r, i) => ({
                Reference: r.reference, Status: r.status, Reason: r.reason, TenderRef: r.tenderRef,
                Created: r.createdAt, AgeBusinessDays: ageing.rows[i]?.ageBusinessDays ?? "",
                Bucket: ageing.rows[i]?.bucket ?? "",
                AckOverdue: ageing.rows[i]?.ackOverdue ? "yes" : "no",
                DecisionOverdue: ageing.rows[i]?.decisionOverdue ? "yes" : "no",
              })))}>Export ageing CSV</button>}
          </div>
          <p className="mt-1 text-xs text-muted">Targets: acknowledge within 2 business days, decision within 7 (targets, not guarantees; Mon–Fri, public holidays not modelled).</p>
          <dl className="mt-3 grid gap-2 sm:grid-cols-3">
            {[...ageing.buckets.map((b) => [b.bucket, b.count] as [string, number]),
              ["Ack overdue", ageing.ackOverdue], ["Decision overdue", ageing.decisionOverdue],
              ["Oldest open (business days)", ageing.oldestOpenBusinessDays]].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-line bg-white p-3">
                <dt className="text-xs font-bold uppercase tracking-wide text-muted">{k}</dt>
                <dd className={`mono mt-1 text-lg font-bold ${String(k).includes("overdue") && Number(v) > 0 ? "text-crimson" : ""}`}>{v}</dd>
              </div>))}
          </dl>
          {!takedowns.length && <p className="mt-2 text-sm text-muted">No requests yet — ageing appears here as requests arrive.</p>}
        </div>
        <div className="mt-3 space-y-2">
          {!takedowns.length && <p className="text-sm text-muted">No takedown or correction requests yet.</p>}
          {takedowns.map((r) => (
            <article key={r.id} className="rounded-xl border border-line p-3">
              <div className="flex flex-wrap items-center gap-2">
                <b className="text-sm">{r.tenderTitle}</b>
                <span className="mono text-xs text-muted">{r.reference}</span>
                <span className={`badge ${r.status === "actioned" ? "bg-emerald-50 text-emerald2" : r.status === "rejected" ? "bg-red-50 text-crimson" : "bg-amber-50 text-amber-700"}`}>{r.status.replace("_", " ")}</span>
                <span className="badge bg-slate-100 text-muted">{r.reason}</span>
                {(() => { const a = ageing.rows[takedowns.indexOf(r)]; return a ? (
                  <span className={`badge mono ${a.decisionOverdue || a.ackOverdue ? "bg-red-50 text-crimson" : "bg-slate-100 text-muted"}`}>
                    {a.ageBusinessDays} business day{a.ageBusinessDays === 1 ? "" : "s"} old{a.ackOverdue ? " · ack overdue" : ""}{a.decisionOverdue ? " · decision overdue" : ""}
                  </span>) : null; })()}
              </div>
              <p className="mt-1 text-xs text-muted">
                {r.requesterName} · {r.requesterEmail}{r.organization ? ` · ${r.organization}` : ""}
                {r.tenderRef ? ` · Tender ${r.tenderRef}` : ""} · {r.createdAt.slice(0, 10)}
              </p>
              <p className="mt-1 text-sm">{r.details}</p>
              <p className="mt-1 flex flex-wrap gap-3 text-xs font-semibold">
                {r.tenderUrl && <a className="text-[#2458D9] underline" href={r.tenderUrl} target="_blank" rel="noopener noreferrer">Listing link ↗</a>}
                {r.evidenceUrl && <a className="text-[#2458D9] underline" href={r.evidenceUrl} target="_blank" rel="noopener noreferrer">Evidence ↗</a>}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {r.status === "received" && <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => decideTakedown(r, "under_review")}>Start review</button>}
                {(r.status === "received" || r.status === "under_review") && <>
                  <button type="button" className="btn !py-1 text-xs" onClick={() => decideTakedown(r, "actioned")}>Mark actioned</button>
                  <button type="button" className="btn-ghost !py-1 text-xs !text-crimson" onClick={() => decideTakedown(r, "rejected")}>Reject</button>
                </>}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Coupons</h2>
        <form onSubmit={addCoupon} className="mt-3 flex flex-wrap gap-2">
          <input aria-label="Coupon code" required placeholder="CODE e.g. LAUNCH20" className="max-w-52 uppercase"
            value={coupon.code} onChange={(e) => setCoupon({ ...coupon, code: e.target.value })} />
          <input aria-label="Percent off" type="number" min={1} max={90} className="max-w-28"
            value={coupon.percentOff} onChange={(e) => setCoupon({ ...coupon, percentOff: Number(e.target.value) })} />
          <button className="btn">Create coupon</button>
        </form>
        <div className="mt-3 space-y-2">
          {!coupons.length && <p className="text-sm text-muted">No coupons yet.</p>}
          {coupons.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
              <b className="mono text-sm">{c.code}</b>
              <span className="badge bg-emerald-50 text-emerald2">{c.percentOff}% off</span>
              <span className={`badge ${c.active ? "bg-emerald-50 text-emerald2" : "bg-slate-100 text-muted"}`}>{c.active ? "Active" : "Inactive"}</span>
              <button type="button" className="btn-ghost ml-auto !py-1 text-xs"
                onClick={() => saveCoupons(coupons.map((x) => x.id === c.id ? { ...x, active: !x.active } : x))}>
                {c.active ? "Deactivate" : "Activate"}
              </button>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Coupon application at checkout activates with live payment verification; codes are never auto-applied to placeholder pricing.</p>
      </section>

      <section className="card p-5" aria-label="PEC verified-entry audit log">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">PEC verified-entry audit log</h2>
          {pecAudit.length > 0 && <button type="button" className="btn-ghost !py-1 text-xs"
            onClick={() => exportCsv("tenderpulse-pec-audit", pecAuditCsvRows(pecAudit))}>Export CSV</button>}
        </div>
        <p className="mt-1 text-sm text-muted">Every PEC limits/codes Save records each changed field (before → after) with the verified state after the change. Values are exactly what the admin entered from the cited official source — nothing is invented.</p>
        {pecAudit.length ? (
          <ul className="mt-3 space-y-1.5 text-sm">
            {pecAudit.slice(0, 20).map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line px-3 py-2">
                <span className="mono text-xs text-muted">{e.at.slice(0, 16).replace("T", " ")}</span>
                <b>{e.kind === "limit" ? "Limit" : "Code"} {e.key}</b>
                <span className="text-muted">{e.field}: {e.before} → <b className="text-ink">{e.after}</b></span>
                <span className={`badge ${e.verifiedAfter ? "bg-emerald-50 text-emerald2" : "bg-amber-50 text-amber-700"}`}>{e.verifiedAfter ? "Verified after" : "Unverified after"}</span>
              </li>))}
          </ul>
        ) : <p className="mt-2 text-sm text-muted">No PEC entry changes recorded yet — the first Save that changes a field starts the log.</p>}
        {pecAudit.length > 20 && <p className="mt-1 text-xs text-muted">Showing latest 20 of <span className="mono">{pecAudit.length}</span> entries — export CSV for all.</p>}
      </section>

      <section className="card p-5" aria-label="Duplicate-group history">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Duplicate-group history</h2>
          {groupHistory.length > 0 && <button type="button" className="btn-ghost !py-1 text-xs"
            onClick={() => exportCsv("tenderpulse-duplicate-group-history", groupHistoryCsvRows(groupHistory))}>Export CSV</button>}
        </div>
        <p className="mt-1 text-sm text-muted">Audit trail of assign / bulk assign / remove / rename / merge-groups actions. Grouping only — every tender stays published.</p>
        {groupHistory.length ? (
          <ul className="mt-3 space-y-1.5 text-sm">
            {groupHistory.slice(0, 20).map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line px-3 py-2">
                <span className="mono text-xs text-muted">{e.at.slice(0, 16).replace("T", " ")}</span>
                <b>{e.action.replace(/_/g, " ")}</b>
                <span className="text-muted">{e.previousGroup ? `${e.previousGroup} → ` : ""}{e.group || "(removed)"} · {e.tenderIds.length} tender(s): {e.tenderIds.join(", ")}</span>
              </li>))}
          </ul>
        ) : <p className="mt-2 text-sm text-muted">No duplicate-group actions recorded yet.</p>}
        {groupHistory.length > 20 && <p className="mt-1 text-xs text-muted">Showing latest 20 of <span className="mono">{groupHistory.length}</span> events — export CSV for all.</p>}
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Freshness &amp; accuracy</h2>
        <p className="mt-1 text-sm text-muted">Measured from the current tender set, moderation queue and agent logs. Targets (§13) are judged only on live data — preview numbers are labelled by their source.</p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-3">
          {freshness.map(([k, v]) => (
            <div key={k} className="rounded-xl border border-line p-3">
              <dt className="text-xs font-bold uppercase tracking-wide text-muted">{k}</dt>
              <dd className="mono mt-1 text-lg font-bold">{v}</dd>
            </div>
          ))}
        </dl>
        {agentLogs.length > 0 && (
          <ul className="mt-3 space-y-1 text-xs text-muted">
            {agentLogs.map((l, i) => <li key={i}><span className="mono">{l.created_at.slice(0, 16).replace("T", " ")}</span> · {l.agent} · {l.status} · {l.message}</li>)}
          </ul>
        )}
        {(() => { const digest = takedownSlaDigest(takedowns); return (
          <div className={`mt-3 rounded-xl border p-3 ${digest.breaches.length ? "border-red-200 bg-red-50" : "border-line bg-slate-50"}`}
            aria-label="Takedown SLA breach digest">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Takedown SLA breach digest</h3>
              <button type="button" className="btn-ghost !py-1 text-xs"
                onClick={async () => { try { await navigator.clipboard.writeText(digest.text); const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" }); const next = { ...slaCopy, lastCopiedPktDate: today }; setSlaCopy(next); demoSet("tp-sla-digest-copy", next); setMsg("SLA digest copied."); } catch { setMsg("Copy failed in this browser — select the digest text manually."); } }}>
                Copy digest</button>
            </div>
            <pre className="mt-2 whitespace-pre-wrap text-xs text-muted">{digest.text}</pre>
            <p className="mt-1 text-xs text-muted">Targets, not guarantees. Breaches also create deduped in-app admin notifications; nothing is emailed until Resend connects.</p>
            {(() => { const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
              const due = digest.breaches.length > 0 && slaCopy.lastCopiedPktDate !== today && slaCopy.snoozedPktDate !== today;
              return due ? (<p className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-red-700" role="status">
                SLA digest copy reminder: {digest.breaches.length} breach(es) today and the digest has not been copied yet.
                <button type="button" className="btn-ghost !py-0.5 text-xs" onClick={() => { const next = { ...slaCopy, snoozedPktDate: today }; setSlaCopy(next); demoSet("tp-sla-digest-copy", next); }}>Snooze today</button>
              </p>) : slaCopy.snoozedPktDate === today && digest.breaches.length > 0
                ? <p className="mt-2 text-xs text-muted">SLA digest reminder snoozed for today — returns tomorrow if breaches remain.</p> : null; })()}
          </div>); })()}
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Agent kill switches</h2>
        <p className="mt-1 text-sm text-muted">Stopping an agent makes its next scheduled run skip cleanly and log the stop. Env override: <span className="mono">AGENT_KILL_&lt;NAME&gt;=1</span>.</p>
        <div className="mt-3 space-y-2">
          {agents.map((a) => (
            <div key={a.agent} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
              <div className="min-w-0 flex-1">
                <b className="text-sm">{a.label}</b>
                <span className={`badge ml-2 ${a.enabled ? "bg-emerald-50 text-emerald2" : "bg-red-50 text-crimson"}`}>{a.enabled ? "Running" : "Stopped"}</span>
                <p className="text-xs text-muted">{a.note}</p>
              </div>
              <button type="button" className={a.enabled ? "btn-ghost !py-1 text-xs !text-crimson" : "btn !py-1 text-xs"}
                onClick={() => toggleAgent(a)}>{a.enabled ? "Stop agent" : "Enable agent"}</button>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Plan &amp; price configuration</h2>
        <p className="mt-1 text-sm text-muted">Launch placeholder prices until the owner confirms final pricing. Saved configuration is read by checkout on the Node deploy.</p>
        <div className="mt-3 space-y-2">
          {plans.map((pl) => (
            <div key={pl.plan} className="flex flex-wrap items-end gap-2 rounded-xl border border-line p-3">
              <b className="min-w-36 text-sm">{pl.name}</b>
              <label className="text-xs font-semibold">Monthly PKR
                <input aria-label={`${pl.name} monthly price`} type="number" min={0} className="mt-1 !w-32" value={pl.monthly}
                  onChange={(e) => savePlans(plans.map((x) => x.plan === pl.plan ? { ...x, monthly: Number(e.target.value) } : x))} /></label>
              <label className="text-xs font-semibold">Annual /mo PKR
                <input aria-label={`${pl.name} annual monthly price`} type="number" min={0} className="mt-1 !w-32" value={pl.annualMonthly}
                  onChange={(e) => savePlans(plans.map((x) => x.plan === pl.plan ? { ...x, annualMonthly: Number(e.target.value) } : x))} /></label>
              <label className="flex items-center gap-1.5 pb-2 text-xs font-semibold">
                <input type="checkbox" className="!w-auto" checked={pl.active}
                  onChange={() => savePlans(plans.map((x) => x.plan === pl.plan ? { ...x, active: !x.active } : x))} /> Active
              </label>
            </div>
          ))}
        </div>
        <button type="button" className="btn mt-3" onClick={savePlanConfig}>Save plan configuration</button>
      </section>
    </div>
  );
}
