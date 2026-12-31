import type {MetadataRoute} from "next";import {brand} from "@/config/brand";
export default function robots():MetadataRoute.Robots{return {rules:{userAgent:"*",allow:"/",disallow:["/dashboard","/admin","/api"]},sitemap:brand.domain+"/sitemap.xml"}}

export const dynamic="force-static";
