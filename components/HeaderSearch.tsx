"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/*
  Search Expand — header icon only. Hover (pointer devices), click/tap or
  keyboard focus expands it into a functional tender search; submitting
  routes to /dashboard?q=… which DashboardClient applies as its filter.
  No search bar lives below the header.
*/
export default function HeaderSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("tp-open-search", onOpen);
    return () => window.removeEventListener("tp-open-search", onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node) && !q) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); setQ(""); }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, q]);

  const hoverOpen = () => {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) setOpen(true);
  };
  const hoverClose = () => {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches && !q && document.activeElement !== inputRef.current) setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative h-11 min-w-[150px] flex-1 sm:max-w-[520px]">
      <form
        role="search"
        aria-label="Search tenders"
        onSubmit={(e) => {
          e.preventDefault();
          router.push("/dashboard?q=" + encodeURIComponent(q.trim()));
          setOpen(false);
        }}
className="tp-g1a-search flex h-11 w-full items-center overflow-hidden rounded-full border border-[#E7E7E9] bg-white shadow-[0_10px_28px_-20px_rgba(23,29,61,.45)] transition focus-within:border-[#BFDBFE] focus-within:ring-[3px] focus-within:ring-blue-100"
      >
        <button
          type="button"
          aria-label={open ? "Search tenders" : "Open tender search"}
          aria-expanded={open}
          onClick={() => (open ? inputRef.current?.focus() : setOpen(true))}
          className="hidden h-11 w-11 shrink-0 place-items-center rounded-full text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/60"
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
          </svg>
        </button>
        <span className="hidden shrink-0 items-center gap-1 border-r border-[#E7E7E9] pl-4 pr-3 text-[13px] font-semibold text-[#0d0c22] md:flex">All Tenders <span aria-hidden>⌄</span></span>
        <input
          ref={inputRef}
          id="tp-header-search"
          aria-label="Search tenders across Pakistan"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder="Search tenders, departments, PEC codes…"
          tabIndex={0}
          className={`min-w-0 flex-1 !border-0 !bg-transparent !p-0 !text-[16px] !shadow-none transition-opacity duration-300 focus:!outline-none focus:!ring-0 sm:!text-[14px] ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        />
        {open && q && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => { setQ(""); inputRef.current?.focus(); }}
            className="mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-slate-400 transition hover:bg-[#F1F5F9] hover:text-[#102B3F]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        )}
        {open && (
          <button
            type="submit"
            aria-label="Search" className="m-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#2563EB] text-white transition hover:brightness-110 active:scale-[.98]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
          </button>
        )}
      </form>
    </div>
  );
}
