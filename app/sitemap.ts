import type {MetadataRoute} from "next";import {brand} from "@/config/brand";import {provinces,categories} from "@/lib/data";
export default function sitemap():MetadataRoute.Sitemap{const base=brand.domain;
return ["","/pricing","/submit-tender","/takedown","/about","/contact","/privacy-policy","/terms","/cookie-policy","/disclaimer","/methodology","/sources","/faq","/help","/sitemap",...provinces.map(p=>`/tenders/${p.toLowerCase()}`),...categories.map(c=>`/tenders/category/${c.slug}`)].map(p=>({url:base+p,lastModified:new Date()}))}

export const dynamic="force-static";
