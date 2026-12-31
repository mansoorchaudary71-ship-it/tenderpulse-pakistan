import {NextResponse} from "next/server";import {alertSchema,rateLimit} from "@/lib/security";
export async function POST(req:Request){if(!rateLimit(req.headers.get("x-forwarded-for")||"local",10))return NextResponse.json({error:"rate limited"},{status:429});
const parsed=alertSchema.safeParse(await req.json().catch(()=>null));
if(!parsed.success)return NextResponse.json({error:"invalid"},{status:400});
return NextResponse.json({ok:true,data:parsed.data})}
