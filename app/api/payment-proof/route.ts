import {NextResponse} from "next/server";import {paymentSchema,rateLimit} from "@/lib/security";
export async function POST(req:Request){if(!rateLimit(req.headers.get("x-forwarded-for")||"local",10))return NextResponse.json({error:"rate limited"},{status:429});
const parsed=paymentSchema.safeParse(await req.json().catch(()=>null));
if(!parsed.success)return NextResponse.json({error:"invalid",issues:parsed.error.issues},{status:400});
// TODO: insert into Supabase payment_proofs with service role after env setup.
return NextResponse.json({ok:true,status:"pending_verification",data:parsed.data})}
