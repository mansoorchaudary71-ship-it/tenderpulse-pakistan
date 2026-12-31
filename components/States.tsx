import Link from "next/link";
export function EmptyState({ title, text, href, cta }: { title: string; text: string; href?: string; cta?: string }) {
  return <div className="card p-8 text-center" role="status">
    <p className="text-3xl" aria-hidden="true">○</p>
    <h2 className="font-bold mt-2">{title}</h2>
    <p className="text-sm text-muted mt-1 max-w-md mx-auto">{text}</p>
    {href && cta && <Link className="btn mt-4" href={href}>{cta}</Link>}
  </div>;
}
export function LoadingState({ label = "Load ho raha hai…" }: { label?: string }) {
  return <div className="card p-8 text-center" role="status" aria-live="polite">
    <div className="animate-pulse space-y-3" aria-hidden="true">
      <div className="h-4 bg-slate-200 rounded w-1/3 mx-auto" /><div className="h-4 bg-slate-200 rounded w-2/3 mx-auto" /><div className="h-4 bg-slate-200 rounded w-1/2 mx-auto" />
    </div><p className="text-sm text-muted mt-4">{label}</p></div>;
}
export function ErrorState({ text, retry }: { text: string; retry?: () => void }) {
  return <div className="card p-8 text-center border-red-200" role="alert">
    <h2 className="font-bold text-crimson">Kuch ghalat ho gaya</h2>
    <p className="text-sm text-muted mt-1">{text}</p>
    {retry && <button className="btn mt-4" onClick={retry}>Dobara try karein</button>}
  </div>;
}
export function DemoBanner({ text }: { text: string }) {
  return <p className="card p-4 text-sm mb-4 bg-amber-50"><b className="text-amber2">DEMO MODE:</b> {text}</p>;
}
