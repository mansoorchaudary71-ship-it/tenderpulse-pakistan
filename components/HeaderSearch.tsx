"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/*
  Dribbble website search, replicated as an icon-only header button:
  a grey circular magnifier that expands on press into Dribbble's grey
  search pill (segment label, input, circular search button — brand
  slate instead of Dribbble pink). Esc, the close button or an outside
  press collapses it back to the icon. Submitting routes to
  /dashboard?q=… which DashboardClient applies as its filter.
*/
export default function HeaderSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [open]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("tp-open-search", onOpen);
    return () => window.removeEventListener("tp-open-search", onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); iconRef.current?.focus(); }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} data-open={open} className="tp-drib-headsearch relative h-11 shrink-0">
      <form
        role="search"
        aria-label="Search tenders"
        onSubmit={(e) => {
          e.preventDefault();
          router.push("/dashboard?q=" + encodeURIComponent(q.trim()));
          setOpen(false);
        }}
        className="tp-drib-headsearch-form flex h-11 w-full items-center overflow-hidden rounded-full"
      >
        <button
          ref={iconRef}
          type="button"
          aria-label={open ? "Search tenders" : "Open tender search"}
          aria-expanded={open}
          onClick={() => (open ? inputRef.current?.focus() : setOpen(true))}
          className="tp-drib-headsearch-icon grid h-11 w-11 shrink-0 place-items-center rounded-full focus-visible:outline-none"
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
          </svg>
        </button>
        {open && (
          <>
            <span className="tp-drib-headsearch-seg hidden shrink-0 items-center gap-1 md:flex" aria-hidden="true">
              All Tenders <span>⌄</span>
            </span>
            <input
              ref={inputRef}
              id="tp-header-search"
              aria-label="Search tenders across Pakistan"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search tenders…"
              className="tp-drib-headsearch-input min-w-0 flex-1"
            />
            <button
              type="button"
              aria-label={q ? "Clear search" : "Close search"}
              onClick={() => {
                if (q) { setQ(""); inputRef.current?.focus(); }
                else { setOpen(false); iconRef.current?.focus(); }
              }}
              className="tp-drib-headsearch-close grid h-8 w-8 shrink-0 place-items-center rounded-full"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
            <button
              type="submit"
              aria-label="Search"
              className="tp-drib-headsearch-submit m-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-white"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
            </button>
          </>
        )}
      </form>
    </div>
  );
}
