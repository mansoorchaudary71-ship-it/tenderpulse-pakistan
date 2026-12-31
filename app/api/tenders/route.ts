import {NextResponse} from "next/server";import {tenders,sampleNote} from "@/lib/data";import {rateLimit} from "@/lib/security";
export async function GET(req:Request){if(!rateLimit(req.headers.get("x-forwarded-for")||"local"))return NextResponse.json({error:"rate limited"},{status:429});
return NextResponse.json({sample:true,note:sampleNote,tenders:tenders.map(({estimatedCost,cdrPercent,...t})=>t)})}
