"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { tenders } from "@/lib/data";
import { loadProfile, matchScore, type FirmProfile } from "@/lib/match";
import robotImg from "@/public/ai-robot.svg";

/** AI sparkle mark, the way other AI products badge their assistant. */
function SparkleGlyph({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2c.6 4.8 2.4 6.6 7.2 7.2-4.8.6-6.6 2.4-7.2 7.2-.6-4.8-2.4-6.6-7.2-7.2C9.6 8.6 11.4 6.8 12 2Z" />
      <path d="M19 14.5c.3 2.3 1.2 3.2 3.5 3.5-2.3.3-3.2 1.2-3.5 3.5-.3-2.3-1.2-3.2-3.5-3.5 2.3-.3 3.2-1.2 3.5-3.5Z" opacity=".75" />
      <path d="M5 15.5c.2 1.7.9 2.4 2.6 2.6-1.7.2-2.4.9-2.6 2.6-.2-1.7-.9-2.4-2.6-2.6 1.7-.2 2.4-.9 2.6-2.6Z" opacity=".55" />
    </svg>
  );
}

/**
 * Floating AI Assistant, bottom-right on every page.
 * Same answer logic the dashboard AI section had: replies are built from the
 * tender data on the site (closing / best match / corrigendum / CDR) —
 * no live AI model is claimed until a key is connected.
 */
export function FloatingAI() {
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
  const [profile, setProfile] = useState<FirmProfile>({});
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setProfile(loadProfile()); }, []);
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const scored = useMemo(() => tenders.map((t) => {
    const m = matchScore(t, profile);
    const hasProfile = !!(profile.pecCodes?.length || profile.pecCategory || profile.districts?.length || profile.maxValue);
    return { t, score: hasProfile ? m.score : t.matchScore, reasons: hasProfile ? m.reasons : t.matchReasons };
  }), [profile]);

  function askAssistant(q: string) {
    const question = q.trim();
    if (!question) return;
    const reply = (text: string) => setMessages((m) => [...m.slice(-5), { role: "user", text: question }, { role: "assistant", text }]);
    const s = question.toLowerCase();
    const closing = tenders.filter((t) => t.status === "Closing Soon");
    const best = [...scored].sort((a, b) => b.score - a.score)[0];
    const provinceRows = Array.from(new Set(tenders.map((t) => t.province)))
      .map((pr) => [pr, tenders.filter((t) => t.province === pr).length] as [string, number]);
    if (s.includes("closing") || s.includes("deadline")) reply(closing.length ? `${closing.length} tender(s) closing soon: ${closing.map((t) => `${t.title} (${t.district})`).join("; ")}` : "There are no closing-soon tenders in the data.");
    else if (s.includes("match") || s.includes("best")) reply(best ? `The highest match is ${best.score}%: ${best.t.title} — ${best.reasons.join(", ")}.` : "Match data is not available.");
    else if (s.includes("corrigendum")) reply(`${tenders.filter((t) => t.corrigendums.length).length} tender(s) have a linked corrigendum. See the details card.`);
    else if (s.includes("cdr")) reply("CDR is typically 2% or 5% of the estimated cost — verify the exact percentage from the official notice. There is a calculator on the Tools page.");
    else reply(`There are ${tenders.length} tenders in the data (${provinceRows.map(([p, v]) => `${p} ${v}`).join(", ")}). Ask about closing dates, matches or corrigendums.`);
    setAsk("");
  }

  return (
    <>
      {open && <button type="button" aria-label="Close AI Assistant" onClick={() => setOpen(false)} className="fixed inset-0 z-[54] cursor-default bg-transparent" />}
      <div className="pointer-events-none fixed bottom-24 right-4 z-[55] flex flex-col items-end gap-3 md:bottom-6 md:right-6" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <section
          role="dialog"
          aria-label="AI Assistant"
          aria-hidden={!open}
          className={`w-[min(360px,calc(100vw-32px))] origin-bottom-right overflow-hidden rounded-[22px] bg-white shadow-[0_32px_64px_-20px_rgba(16,43,63,.55)] ring-1 ring-[#E2E8F0] transition-all duration-300 [transition-timing-function:cubic-bezier(.16,1,.3,1)] ${open ? "pointer-events-auto translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-3 scale-90 opacity-0"}`}
        >
          <div className="flex items-center gap-3 bg-gradient-to-r from-[#102B3F] via-[#1B3A5C] to-[#4C1D95] px-4 py-3 text-white">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-white/25"><SparkleGlyph size={20} /></span>
            <span className="min-w-0">
              <span className="flex items-center gap-2 text-[14.5px] font-bold leading-tight">AI Assistant
                <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">Beta</span>
              </span>
              <span className="block truncate text-[11.5px] text-white/70">Find tenders matching your preferences?</span>
            </span>
            <button type="button" aria-label="Close AI Assistant" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}
              className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="p-4">
            {messages.length === 0 && (
              <div className="mb-3 flex items-end gap-3">
                <img src={robotImg.src} alt="" aria-hidden className="h-[74px] w-[60px] shrink-0 object-cover object-top [mask-image:linear-gradient(to_bottom,black_88%,transparent)]" />
                <p className="rounded-[14px] rounded-bl-[4px] border border-[#E6E2F5] bg-[#F8F7FF] p-3 text-[12.5px] leading-snug text-[#102B3F]">
                  السلام علیکم! Ask me about closing soon, best match or corrigendums.
                </p>
              </div>
            )}
            {messages.length > 0 && (
              <div className="tp-chat mb-3 space-y-2" role="log" aria-live="polite">
                {messages.map((m, i) => <p key={i} className={m.role === "user" ? "tp-bubble-user" : "tp-bubble-ai"}>{m.text}</p>)}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {["Closing soon?", "Best match?", "Corrigendum?"].map((q) => (
                <button key={q} type="button" tabIndex={open ? 0 : -1} onClick={() => askAssistant(q)}
                  className="rounded-full border border-[#DCE8E2] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#475569] transition hover:border-[#087F65] hover:text-[#087F65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60">
                  {q}
                </button>
              ))}
            </div>
            <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); askAssistant(ask); }}>
              <input ref={inputRef} tabIndex={open ? 0 : -1} className="!min-h-[42px] !rounded-full !py-2" value={ask}
                onChange={(e) => setAsk(e.target.value)} placeholder="Type your question…" aria-label="Ask AI Assistant" />
              <button type="submit" tabIndex={open ? 0 : -1}
                className="shrink-0 rounded-full bg-gradient-to-r from-[#087F65] to-[#6D28D9] px-4 text-[13px] font-bold text-white shadow-[0_8px_18px_rgba(109,40,217,.30)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60">
                Ask AI →
              </button>
            </form>
            <p className="mt-2.5 text-[10px] text-[#64748B]">Answers are built from the tender data on this site.</p>
          </div>
        </section>
        <button
          type="button"
          aria-label={open ? "Close AI Assistant" : "Open AI Assistant"}
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={() => setOpen((v) => !v)}
          className="pointer-events-auto group relative grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-[#8B5CF6] via-[#6D28D9] to-[#087F65] text-white shadow-[0_18px_36px_-12px_rgba(109,40,217,.75)] ring-1 ring-white/25 transition hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-400/50 active:scale-95"
        >
          <span className={`absolute inset-0 rounded-full bg-violet-400/40 ${open ? "" : "animate-ping [animation-duration:2.4s]"}`} aria-hidden />
          <span className={`relative transition-transform duration-300 ${open ? "rotate-90" : ""}`} aria-hidden>
            {open ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            ) : <SparkleGlyph size={27} />}
          </span>
          {!open && <span className="absolute -right-1 -top-1 rounded-full bg-white px-1.5 py-px text-[9px] font-extrabold tracking-wide text-[#6D28D9] shadow ring-1 ring-violet-200" aria-hidden>AI</span>}
        </button>
      </div>
    </>
  );
}
