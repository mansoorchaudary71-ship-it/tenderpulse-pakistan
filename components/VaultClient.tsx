"use client";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { demoGet, demoSet } from "@/lib/demo-store";
import { DemoBanner, EmptyState } from "@/components/States";
import { exportCsv, exportExcel } from "@/lib/exports";
import OrgPicker, { loadActiveOrganizationId } from "@/components/OrgPicker";
import { isOrgUuid } from "@/lib/saved-searches";

/* Compliance Vault (SRS §7): NTN/STRN/PEC licence etc. with expiry tracking.
   Demo: metadata in this browser only (file itself is NOT uploaded).
   Live: file goes to private `compliance-vault` bucket under uid/… and is
   opened through a short-lived signed URL; metadata in compliance_documents. */
export const VAULT_DOC_TYPES = [
  "PEC Licence", "NTN Certificate", "STRN / Sales Tax", "FBR Active Taxpayer",
  "PRA Registration", "SRB Registration", "Company Registration (SECP)",
  "Partnership Deed", "Bank Statement", "Financial Statement", "Affidavit",
  "CNIC (Proprietor/Directors)", "Other",
] as const;

type Doc = {
  id: string; docType: string; title: string; reference: string;
  issueDate: string; expiryDate: string; fileName: string; fileSize: number;
  storagePath: string; note: string;
};

const empty: Doc = { id: "", docType: "PEC Licence", title: "", reference: "", issueDate: "", expiryDate: "", fileName: "", fileSize: 0, storagePath: "", note: "" };

export function expiryState(expiryDate: string, now = Date.now()) {
  if (!expiryDate) return { key: "none", label: "No expiry date", days: null as number | null };
  const days = Math.ceil((new Date(`${expiryDate}T23:59:59`).getTime() - now) / 864e5);
  if (days < 0) return { key: "expired", label: `Expired ${Math.abs(days)}d ago`, days };
  if (days <= 30) return { key: "soon", label: `Expires in ${days}d`, days };
  if (days <= 90) return { key: "watch", label: `Expires in ${days}d`, days };
  return { key: "ok", label: `Valid · ${days}d left`, days };
}
const badgeCls: Record<string, string> = {
  expired: "bg-red-50 text-crimson", soon: "bg-amber-50 text-amber-700",
  watch: "bg-yellow-50 text-yellow-700", ok: "bg-emerald-50 text-emerald2", none: "bg-slate-100 text-muted",
};

export default function VaultClient() {
  const { user, demo } = useAuth();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [form, setForm] = useState<Doc>(empty);
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [orgScope, setOrgScope] = useState("personal");
  const vaultKey = (scope: string) => scope && scope !== "personal" ? `tp-vault:${scope}` : "tp-vault";

  useEffect(() => {
    const scope = loadActiveOrganizationId(); setOrgScope(scope);
    setDocs(demoGet<Doc[]>(vaultKey(scope), []));
    if (!demo && user) {
      const sb = getSupabase(); if (!sb) return;
      const q = sb.from("compliance_documents")
        .select("id,doc_type,title,reference,issue_date,expiry_date,file_name,file_size,storage_path,note")
        .order("expiry_date", { ascending: true });
      (isOrgUuid(scope) ? q.eq("organization_id", scope) : q.is("organization_id", null))
        .then(({ data }) => {
          if (data?.length) setDocs(data.map((r: any) => ({
            id: r.id, docType: r.doc_type, title: r.title || "", reference: r.reference || "",
            issueDate: r.issue_date || "", expiryDate: r.expiry_date || "",
            fileName: r.file_name || "", fileSize: r.file_size || 0,
            storagePath: r.storage_path || "", note: r.note || "",
          })));
        });
    }
  }, [demo, user]);

  const sorted = useMemo(() => [...docs].sort((a, b) =>
    (a.expiryDate || "9999").localeCompare(b.expiryDate || "9999")), [docs]);
  const alerts = sorted.filter((d) => ["expired", "soon"].includes(expiryState(d.expiryDate).key));
  const presentTypes = new Set(docs.map((d) => d.docType));
  const missingCore = ["PEC Licence", "NTN Certificate", "FBR Active Taxpayer"].filter((t) => !presentTypes.has(t));

  function persist(next: Doc[]) { setDocs(next); demoSet(vaultKey(orgScope), next); }
  function switchScope(id: string) { setOrgScope(id); setDocs(demoGet<Doc[]>(vaultKey(id), [])); setForm(empty); setFile(null); }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (file && file.size > 10 * 1024 * 1024) { setMsg("File is over 10MB — choose a smaller scan/PDF."); return; }
    setBusy(true);
    const doc: Doc = {
      ...form, id: form.id || `vault-${Date.now()}`,
      title: form.title.trim() || form.docType,
      fileName: file?.name || form.fileName, fileSize: file?.size || form.fileSize,
    };
    let note = demo
      ? "Saved in this browser. The file itself uploads to your private vault once Supabase keys are connected."
      : "Saved to your compliance vault.";
    if (!demo && user) {
      const sb = getSupabase()!;
      if (file) {
        const path = `${user.id}/${doc.id}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
        const { error } = await sb.storage.from("compliance-vault").upload(path, file, { upsert: true });
        if (error) { setMsg("Upload failed: " + error.message); setBusy(false); return; }
        doc.storagePath = path;
      }
      const { error } = await sb.from("compliance_documents").upsert({
        id: doc.id.startsWith("vault-") ? undefined : doc.id, user_id: user.id,
        doc_type: doc.docType, title: doc.title, reference: doc.reference || null,
        issue_date: doc.issueDate || null, expiry_date: doc.expiryDate || null,
        file_name: doc.fileName || null, file_size: doc.fileSize || null,
        storage_path: doc.storagePath || null, note: doc.note || null,
        organization_id: isOrgUuid(orgScope) ? orgScope : null,
      });
      if (error) note = "Saved in this browser; database sync failed: " + error.message;
    }
    persist(form.id ? docs.map((d) => (d.id === doc.id ? doc : d)) : [doc, ...docs]);
    setForm(empty); setFile(null); setMsg(note); setBusy(false);
  }

  async function remove(doc: Doc) {
    persist(docs.filter((d) => d.id !== doc.id));
    if (!demo && user) {
      const sb = getSupabase()!;
      if (doc.storagePath) await sb.storage.from("compliance-vault").remove([doc.storagePath]);
      await sb.from("compliance_documents").delete().eq("id", doc.id);
    }
    setMsg(`${doc.title} removed from the vault.`);
  }

  async function openFile(doc: Doc) {
    if (demo || !doc.storagePath) { setMsg("File opening activates with the private vault bucket once Supabase keys are connected."); return; }
    const { data, error } = await getSupabase()!.storage.from("compliance-vault").createSignedUrl(doc.storagePath, 300);
    if (error || !data?.signedUrl) setMsg("Could not open file: " + (error?.message || "no signed URL"));
    else window.open(data.signedUrl, "_blank");
  }

  const rows = () => sorted.map((d) => ({
    "Document type": d.docType, Title: d.title, Reference: d.reference,
    "Issue date": d.issueDate, "Expiry date": d.expiryDate,
    Status: expiryState(d.expiryDate).label, File: d.fileName, Note: d.note,
  }));

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-3 p-4"><OrgPicker value={orgScope} onChange={switchScope} /><span className="text-xs text-muted">Vault documents are kept per workspace — personal and each firm separately.</span></div>
      {demo && <DemoBanner text="Vault records are stored in this browser only. Files upload to your private, signed-URL vault once Supabase keys are connected." />}
      {alerts.length > 0 && (
        <section className="card border-l-4 !border-l-amber-500 p-4" role="alert">
          <h2 className="font-bold text-sm">Expiry reminders — {alerts.length} need attention</h2>
          <ul className="mt-1 text-sm text-muted">
            {alerts.map((d) => <li key={d.id}>{d.title} ({d.docType}) — <b>{expiryState(d.expiryDate).label}</b>{d.expiryDate ? ` · ${d.expiryDate}` : ""}</li>)}
          </ul>
          <p className="mt-1 text-xs text-muted">In-app reminders are live here; email/WhatsApp reminders activate with Resend/WhatsApp setup.</p>
        </section>
      )}
      {missingCore.length > 0 && (
        <p className="text-sm text-muted">Core bid documents still missing from the vault: <b>{missingCore.join(", ")}</b>.</p>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[380px_1fr]">
        <form onSubmit={save} className="card space-y-3 p-5">
          <h2 className="font-bold">{form.id ? "Edit document" : "Add document"}</h2>
          <div><label htmlFor="v-type">Document type</label>
            <select id="v-type" value={form.docType} onChange={(e) => setForm({ ...form, docType: e.target.value })}>
              {VAULT_DOC_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select></div>
          <div><label htmlFor="v-title">Title</label>
            <input id="v-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. PEC Licence 2027" /></div>
          <div><label htmlFor="v-ref">Reference / number</label>
            <input id="v-ref" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Licence / NTN / registration no." /></div>
          <div className="grid grid-cols-2 gap-2">
            <div><label htmlFor="v-issue">Issue date</label>
              <input id="v-issue" type="date" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} /></div>
            <div><label htmlFor="v-expiry">Expiry date</label>
              <input id="v-expiry" type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></div>
          </div>
          <div><label htmlFor="v-file">Scan / PDF (max 10MB)</label>
            <input id="v-file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            {form.fileName && !file && <p className="mt-1 text-xs text-muted">Current file: {form.fileName}</p>}</div>
          <div><label htmlFor="v-note">Note</label>
            <textarea id="v-note" rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
          {msg && <p className="text-sm font-semibold text-emerald2" role="status">{msg}</p>}
          <div className="flex gap-2">
            <button className="btn" disabled={busy}>{busy ? "Saving…" : form.id ? "Save changes" : "Add to vault"}</button>
            {form.id && <button type="button" className="btn-ghost" onClick={() => { setForm(empty); setFile(null); }}>Cancel</button>}
          </div>
        </form>
        <section className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Vault documents <span className="mono text-muted">({docs.length})</span></h2>
            {docs.length > 0 && <div className="flex gap-1.5">
              <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => exportCsv("tenderpulse-vault", rows())}>CSV</button>
              <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => exportExcel("tenderpulse-vault", "Compliance Vault", rows())}>Excel</button>
            </div>}
          </div>
          {!docs.length
            ? <EmptyState title="Vault is empty" text="Add your PEC licence, NTN and FBR active-taxpayer proof once — expiry reminders and Bid Room readiness will use them." />
            : <div className="mt-3 space-y-2">{sorted.map((d) => {
                const st = expiryState(d.expiryDate);
                return (
                  <article key={d.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
                    <div className="min-w-0 flex-1">
                      <b className="text-sm">{d.title}</b>
                      <span className={`badge ml-2 ${badgeCls[st.key]}`}>{st.label}</span>
                      <p className="mt-0.5 text-xs text-muted">
                        {d.docType}{d.reference ? <> · <span className="mono">{d.reference}</span></> : ""}
                        {d.expiryDate ? <> · expires <span className="mono">{d.expiryDate}</span></> : ""}
                        {d.fileName ? <> · {d.fileName}</> : ""}
                      </p>
                      {d.note && <p className="text-xs text-muted">{d.note}</p>}
                    </div>
                    {d.fileName && <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => openFile(d)}>Open file</button>}
                    <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => { setForm(d); setFile(null); }}>Edit</button>
                    <button type="button" className="btn-ghost !py-1 text-xs !text-crimson" onClick={() => remove(d)}>Remove</button>
                  </article>
                );
              })}</div>}
        </section>
      </div>
    </div>
  );
}
