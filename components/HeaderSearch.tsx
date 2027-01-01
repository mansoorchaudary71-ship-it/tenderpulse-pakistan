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
  const [open, setOpen] = useState(false);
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
    <div ref={wrapRef} className="relative h-11 w-11 shrink-0" onMouseEnter={hoverOpen} onMouseLeave={hoverClose}>
      <form
        role="search"
        aria-label="Search tenders"
        onSubmit={(e) => {
          e.preventDefault();
          router.push("/dashboard?q=" + encodeURIComponent(q.trim()));
          setOpen(false);
        }}
        className={`absolute right-0 top-0 z-50 flex h-11 items-center overflow-hidden rounded-full border bg-white transition-all duration-500 [transition-timing-function:cubic-bezier(.16,1.2,.3,1)] ${
          open
            ? "w-[min(440px,calc(100vw-24px))] max-sm:fixed max-sm:left-3 max-sm:right-3 max-sm:top-2.5 max-sm:w-auto border-[#087F65] shadow-[0_18px_40px_-18px_rgba(8,127,101,.55)] ring-[3px] ring-emerald-100"
            : "w-11 border-[#DCE5EC] shadow-sm hover:border-[#087F65] hover:bg-[#ECFDF5]"
        }`}
      >
        <button
          type="button"
          aria-label={open ? "Search tenders" : "Open tender search"}
          aria-expanded={open}
          onClick={() => (open ? inputRef.current?.focus() : setOpen(true))}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#087F65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F65]/60"
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
          </svg>
        </button>
        <input
          ref={inputRef}
          id="tp-header-search"
          aria-label="Search tenders across Pakistan"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder="Search tenders across Pakistan…"
          tabIndex={open ? 0 : -1}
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
            className="m-1 min-h-9 shrink-0 rounded-full bg-[#087F65] px-4 text-[13.5px] font-semibold text-white transition hover:brightness-110 active:scale-[.98]"
          >
            Search
          </button>
        )}
      </form>
    </div>
  );
}
