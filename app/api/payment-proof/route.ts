import { NextResponse } from "next/server";
import { paymentSchema, rateLimit, clientIp, sameOrigin} from "@/lib/security";
import { demoMode, userFromRequest } from "@/lib/supabase/server";
const MAX_RECEIPT = 5 * 1024 * 1024;
const OK_TYPES = ["image/jpeg","image/png","image/webp","application/pdf"];
/** Multipart payment proof. Real: private storage bucket + payment_proofs row. Demo: nothing stored. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "cross-origin request blocked" }, { status: 403 });
  if (!rateLimit(clientIp(req), 10)) return NextResponse.json({error:"rate limited"},{status:429});
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({error:"multipart form required"},{status:400});
  const parsed = paymentSchema.safeParse({plan:form.get("plan"),method:form.get("method"),reference:form.get("reference"),amount:Number(form.get("amount"))});
  if (!parsed.success) return NextResponse.json({error:"invalid",issues:parsed.error.issues},{status:400});
  const receipt = form.get("receipt");
  if (receipt instanceof File && receipt.size > 0) {
    if (receipt.size > MAX_RECEIPT) return NextResponse.json({error:"Receipt must be 5MB or smaller"},{status:400});
    if (!OK_TYPES.includes(receipt.type)) return NextResponse.json({error:"Receipt must be JPG, PNG, WebP or PDF"},{status:400});
  }
  if (demoMode) return NextResponse.json({ok:true,demo:true,status:"pending_verification",stored:false,note:"Receipt was not saved on the server. Uploads will work once Supabase keys are connected."});
  const {svc,user} = await userFromRequest(req);
  if (!svc) return NextResponse.json({error:"Supabase service key not configured"},{status:503});
  if (!user) return NextResponse.json({error:"login required"},{status:401});
  /* Amount must match Admin plan_config (SRS §6/§9) — a tampered client
     amount is rejected. Placeholder defaults only if the table is absent. */
  const cycle = String(form.get("billing_cycle") || "monthly");
  const defaults: Record<string,{monthly:number;annual:number;active:boolean}> = {
    starter:{monthly:2999,annual:2399,active:true},
    pro:{monthly:5999,annual:4799,active:true},
    enterprise:{monthly:14999,annual:11999,active:true},
  };
  let cfg = defaults[parsed.data.plan];
  const { data: row } = await svc.from("plan_config")
    .select("monthly,annual_monthly,active").eq("plan", parsed.data.plan).maybeSingle();
  if (row) cfg = { monthly:Number(row.monthly), annual:Number(row.annual_monthly), active: row.active !== false };
  if (!cfg || !cfg.active) return NextResponse.json({error:"plan is not active"},{status:400});
  const expected = cycle === "annual" ? cfg.annual * 12 : cfg.monthly;
  if (parsed.data.amount !== expected)
    return NextResponse.json({error:`amount does not match the ${parsed.data.plan} ${cycle} price (PKR ${expected.toLocaleString("en-PK")})`},{status:400});
  let receiptPath: string|null = null;
  if (receipt instanceof File && receipt.size > 0) {
    const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" } as Record<string,string>)[receipt.type] || "bin";
    receiptPath = `${user.id}/${Date.now()}.${ext}`;
    const up = await svc.storage.from("payment-receipts").upload(receiptPath, receipt, {contentType: receipt.type});
    if (up.error) return NextResponse.json({error:"receipt upload failed: "+up.error.message},{status:500});
  }
  const {data,error} = await svc.from("payment_proofs").insert({user_id:user.id,plan:parsed.data.plan,method:parsed.data.method,reference:parsed.data.reference,amount:parsed.data.amount,receipt_url:receiptPath,status:"pending"}).select("id,status").single();
  if (error) return NextResponse.json({error:error.message},{status:500});
  return NextResponse.json({ok:true,status:"pending_verification",id:data.id,stored:Boolean(receiptPath)});
}
