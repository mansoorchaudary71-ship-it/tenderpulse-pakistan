import PublicShell from "@/components/PublicShell";import {tenders,categories,sampleNote} from "@/lib/data";import {notFound} from "next/navigation";
export function generateStaticParams(){return categories.map(c=>({slug:c.slug}))}
export default async function Page({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const cat=categories.find(c=>c.slug===slug);if(!cat)notFound();
const list=tenders.filter(t=>t.category===cat.name);
return <PublicShell><section className="max-w-6xl mx-auto px-4 py-12"><h1 className="text-4xl font-extrabold">{cat.name} tenders in Pakistan</h1><p className="text-muted mt-3">{sampleNote}</p>
<div className="grid gap-3 mt-6">{list.length?list.map(t=><article key={t.id} className="card p-5"><h2 className="font-bold">{t.title}</h2><p className="text-muted text-sm">{t.province} · {t.district} · {t.source}</p></article>):<p className="card p-5 text-muted">No sample listings in this category yet.</p>}</div></section></PublicShell>}
