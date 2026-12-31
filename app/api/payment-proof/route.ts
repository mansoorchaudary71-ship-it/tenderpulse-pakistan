import { NextResponse } from "next/server";
import { paymentSchema, rateLimit } from "@/lib/security";
import { demoMode, userFromRequest } from "@/lib/supabase/server";
const MAX_RECEIPT = 5 * 1024 * 1024;
const OK_TYPES = ["image/jpeg","image/png","image/webp","application/pdf"];
/** Multipart payment proof. Real: private storage bucket + payment_proofs row. Demo: nothing stored. */
export async function POST(req: Request) {
  if (!rateLimit(req.headers.get("x-forwarded-for") || "local", 10)) return NextResponse.json({error:"rate limited"},{status:429});
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({error:"multipart form required"},{status:400});
  const parsed = paymentSchema.safeParse({plan:form.get("plan"),method:form.get("method"),reference:form.get("reference"),amount:Number(form.get("amount"))});
  if (!parsed.success) return NextResponse.json({error:"invalid",issues:parsed.error.issues},{status:400});
  const receipt = form.get("receipt");
  if (receipt instanceof File && receipt.size > 0) {
    if (receipt.size > MAX_RECEIPT) return NextResponse.json({error:"receipt 5MB se bari hai"},{status:400});
    if (!OK_TYPES.includes(receipt.type)) return NextResponse.json({error:"receipt sirf JPG/PNG/WebP/PDF ho"},{status:400});
  }
  if (demoMode) return NextResponse.json({ok:true,demo:true,status:"pending_verification",stored:false,note:"DEMO: receipt server par save nahi hua. Supabase keys lagne par asal upload hoga."});
  const {svc,user} = await userFromRequest(req);
  if (!svc) return NextResponse.json({error:"Supabase service key not configured"},{status:503});
  if (!user) return NextResponse.json({error:"login required"},{status:401});
  let receiptPath: string|null = null;
  if (receipt instanceof File && receipt.size > 0) {
    const ext = receipt.name.split(".").pop()?.toLowerCase() || "bin";
    receiptPath = `${user.id}/${Date.now()}.${ext}`;
    const up = await svc.storage.from("payment-receipts").upload(receiptPath, receipt, {contentType: receipt.type});
    if (up.error) return NextResponse.json({error:"receipt upload failed: "+up.error.message},{status:500});
  }
  const {data,error} = await svc.from("payment_proofs").insert({user_id:user.id,plan:parsed.data.plan,method:parsed.data.method,reference:parsed.data.reference,amount:parsed.data.amount,receipt_url:receiptPath,status:"pending"}).select("id,status").single();
  if (error) return NextResponse.json({error:error.message},{status:500});
  return NextResponse.json({ok:true,status:"pending_verification",id:data.id,stored:Boolean(receiptPath)});
}
