import type {MetadataRoute} from "next";import {brand} from "@/config/brand";import {provinces,categories} from "@/lib/data";
export default function sitemap():MetadataRoute.Sitemap{const base=brand.domain;
return ["","/pricing","/about","/contact","/privacy-policy","/terms",...provinces.map(p=>`/tenders/${p.toLowerCase()}`),...categories.map(c=>`/tenders/category/${c.slug}`)].map(p=>({url:base+p,lastModified:new Date()}))}
