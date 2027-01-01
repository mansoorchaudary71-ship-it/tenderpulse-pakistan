"use client";
/*
  Transition system — 9 visible patterns from the reference list:
  Search Expand (CSS .tp-search-expand), Skeleton Handoff, Tab Pill Glide,
  Toggle Squash (CSS .tp-toggle-squash), Origin-Aware Menu (CSS
  .tp-origin-menu), Magnetic Button, Button to Progress, Velocity Tilt,
  Hold to Confirm. The reference title says "10" but only 9 are visible in
  the list, so no 10th pattern is invented. All motion respects
  prefers-reduced-motion.
*/
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/* 6. Magnetic Button — drifts toward the cursor, springs back on leave. */
export function Magnetic({ children, strength = 6, className = "" }: { children: React.ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  return (
    <span
      ref={ref}
      className={`inline-block will-change-transform ${className}`}
      style={{ transition: "transform .45s cubic-bezier(.16,1.4,.3,1)" }}
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== "mouse" || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - 0.5) * strength * 2;
        const y = ((e.clientY - r.top) / r.height - 0.5) * strength * 2;
        ref.current.style.transition = "transform .18s ease-out";
        ref.current.style.transform = `translate(${x}px, ${y}px)`;
      }}
      onPointerLeave={() => {
        if (!ref.current) return;
        ref.current.style.transition = "transform .55s cubic-bezier(.16,1.6,.3,1)";
        ref.current.style.transform = "translate(0,0)";
      }}
    >
      {children}
    </span>
  );
}

/* 8. Velocity Tilt — tilt follows pointer speed, settles flat. */
export function VelocityTilt({ children, className = "", style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<{ x: number; y: number; t: number } | null>(null);
  const reduced = useReducedMotion();
  return (
    <div
      ref={ref}
      className={className}
      style={{ ...style, transformStyle: "preserve-3d", willChange: "transform" }}
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== "mouse" || !ref.current) return;
        const now = performance.now();
        const prev = last.current;
        last.current = { x: e.clientX, y: e.clientY, t: now };
        const r = ref.current.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        let boost = 1;
        if (prev && now > prev.t) {
          const speed = Math.hypot(e.clientX - prev.x, e.clientY - prev.y) / (now - prev.t);
          boost = Math.min(2.2, 1 + speed * 0.9);
        }
        ref.current.style.transition = "transform .16s ease-out";
        ref.current.style.transform = `perspective(700px) rotateX(${(-py * 5 * boost).toFixed(2)}deg) rotateY(${(px * 6 * boost).toFixed(2)}deg) translateY(-3px)`;
      }}
      onPointerLeave={() => {
        last.current = null;
        if (!ref.current) return;
        ref.current.style.transition = "transform .6s cubic-bezier(.16,1.4,.3,1)";
        ref.current.style.transform = "perspective(700px) rotateX(0deg) rotateY(0deg)";
      }}
    >
      {children}
    </div>
  );
}

/* 3. Tab Pill Glide — measured indicator glides between tabs. */
export function GlideTabs<T extends string>({
  options, value, onChange, label, dark = false,
}: {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  dark?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState({ left: 0, top: 4, width: 0, height: 0, ready: false });
  useEffect(() => {
    const measure = () => {
      const el = wrap.current?.querySelector<HTMLElement>(`[data-glide="${CSS.escape(value)}"]`);
      if (el) setPill({ left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight, ready: true });
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" && wrap.current ? new ResizeObserver(measure) : null;
    if (ro && wrap.current) ro.observe(wrap.current);
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => { ro?.disconnect(); window.removeEventListener("resize", measure); };
  }, [value]);
  return (
    <div ref={wrap} role="tablist" aria-label={label} className="relative grid w-full gap-1 rounded-full bg-[#F4F6F9] p-1 sm:w-auto" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden
        className="absolute rounded-full border border-[#E3E9EF] shadow-[0_2px_10px_-4px_rgba(22,40,58,.18)]"
        style={{
          left: pill.left, top: pill.top, width: pill.width, height: pill.height, opacity: pill.ready ? 1 : 0,
          background: dark ? "#FFFFFF" : "#FFFFFF",
          transition: "left .45s cubic-bezier(.16,1.3,.3,1), top .45s cubic-bezier(.16,1.3,.3,1), width .45s cubic-bezier(.16,1.3,.3,1), height .45s cubic-bezier(.16,1.3,.3,1), opacity .2s",
        }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          data-glide={o.value}
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`tp-toggle-squash relative z-10 flex min-h-11 min-w-0 items-center justify-center rounded-full px-4 py-2 text-center text-[12.5px] font-bold leading-tight transition-colors min-[430px]:px-5 min-[430px]:text-[13px] sm:px-5 ${value === o.value ? "text-[#16283A]" : "text-[#7A8699] hover:text-[#16283A]"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* 7. Button to Progress — morphs into a progress pill, then a check. */
export function ProgressButton({
  busy, done, children, busyLabel = "Working…", doneLabel = "Done ✓", className = "", ...rest
}: {
  busy: boolean; done?: boolean; children: React.ReactNode; busyLabel?: string; doneLabel?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    if (!busy) { setPct(0); return; }
    setPct(12);
    const id = setInterval(() => setPct((p) => Math.min(92, p + Math.random() * 16)), 180);
    return () => clearInterval(id);
  }, [busy]);
  const state = done ? "done" : busy ? "busy" : "idle";
  return (
    <button
      {...rest}
      disabled={busy || rest.disabled}
      aria-busy={busy}
      className={`relative overflow-hidden transition-all duration-500 ${state !== "idle" ? "!rounded-full" : ""} ${className}`}
      style={state === "busy" ? { minWidth: 168 } : undefined}
    >
      {state === "busy" && (
        <span aria-hidden className="absolute inset-y-0 left-0 bg-white/25 transition-all duration-300" style={{ width: `${pct}%` }} />
      )}
      <span className="relative inline-flex items-center gap-2">
        {state === "busy" && <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {state === "done" ? doneLabel : state === "busy" ? `${busyLabel} ${Math.round(pct)}%` : children}
      </span>
    </button>
  );
}

/* 9. Hold to Confirm — press and hold to arm a destructive action. */
export function HoldToConfirm({
  label, holdLabel = "Hold to confirm…", onConfirm, className = "", holdMs = 1200,
}: {
  label: string; holdLabel?: string; onConfirm: () => void; className?: string; holdMs?: number;
}) {
  const [pct, setPct] = useState(0);
  const raf = useRef<number>(0);
  const start = useRef(0);
  const reduced = useReducedMotion();
  const stop = () => { cancelAnimationFrame(raf.current); setPct(0); };
  const begin = () => {
    if (reduced) { onConfirm(); return; }
    start.current = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start.current) / holdMs);
      setPct(p);
      if (p >= 1) { setPct(0); onConfirm(); return; }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return (
    <button
      type="button"
      aria-label={`${label}. Press and hold to confirm.`}
      className={`relative overflow-hidden ${className}`}
      onPointerDown={begin}
      onPointerUp={stop}
      onPointerLeave={stop}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) begin(); }}
      onKeyUp={stop}
      onClick={(e) => e.preventDefault()}
    >
      <span aria-hidden className="absolute inset-y-0 left-0 bg-[#DC2626]/20" style={{ width: `${pct * 100}%` }} />
      <span className="relative">{pct > 0 ? holdLabel : label}</span>
    </button>
  );
}

/* 2. Skeleton Handoff — skeleton crossfades into real content on route change. */
export function SkeletonHandoff({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<"skeleton" | "content">("content");
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduced) { setPhase("content"); return; }
    setPhase("skeleton");
    const id = setTimeout(() => setPhase("content"), 320);
    return () => clearTimeout(id);
  }, [pathname, reduced]);
  return (
    <div className="relative">
      <div
        aria-hidden={phase === "skeleton"}
        className="transition-all duration-500 ease-out"
        style={phase === "skeleton" ? { opacity: 0, transform: "translateY(10px) scale(.995)" } : { opacity: 1, transform: "none" }}
      >
        {children}
      </div>
      {phase === "skeleton" && (
        <div aria-hidden className="tp-skeleton-handoff pointer-events-none absolute inset-0 z-10 space-y-3 rounded-[18px] bg-[#F8FAFC]/80 p-2 backdrop-blur-[1px]">
          <div className="tp-shimmer h-24 rounded-[16px]" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <div key={i} className="tp-shimmer h-24 rounded-[16px]" />)}
          </div>
          <div className="tp-shimmer h-40 rounded-[16px]" />
        </div>
      )}
    </div>
  );
}
