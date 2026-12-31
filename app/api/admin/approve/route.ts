import { NextResponse } from "next/server";
import { z } from "zod";
import { demoMode, userFromRequest } from "@/lib/supabase/server";
const schema = z.object({id:z.string().min(1),action:z.enum(["approve","reject"])});
/** Admin approve/reject. Real: role=admin or ADMIN_EMAIL. Approve = 30-day active subscription. */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({error:"invalid"},{status:400});
  if (demoMode) return NextResponse.json({ok:true,demo:true,...parsed.data,note:"DEMO: sirf browser record update hoga."});
  const {svc,user} = await userFromRequest(req);
  if (!svc) return NextResponse.json({error:"Supabase service key not configured"},{status:503});
  if (!user) return NextResponse.json({error:"unauthorized"},{status:401});
  const {data:profile} = await svc.from("profiles").select("role").eq("id",user.id).maybeSingle();
  const isAdmin = profile?.role === "admin" || Boolean(process.env.ADMIN_EMAIL && user.email === process.env.ADMIN_EMAIL);
  if (!isAdmin) return NextResponse.json({error:"admin only"},{status:403});
  const {data:proof,error:pErr} = await svc.from("payment_proofs").select("id,user_id,plan,status").eq("id",parsed.data.id).maybeSingle();
  if (pErr || !proof) return NextResponse.json({error:"payment proof not found"},{status:404});
  const status = parsed.data.action === "approve" ? "approved" : "rejected";
  const {error} = await svc.from("payment_proofs").update({status,reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",proof.id);
  if (error) return NextResponse.json({error:error.message},{status:500});
  if (status === "approved") {
    const end = new Date(Date.now()+30*864e5).toISOString();
    await svc.from("profiles").update({role:"subscriber"}).eq("id",proof.user_id);
    await svc.from("subscriptions").insert({user_id:proof.user_id,plan:proof.plan,status:"active",current_period_end:end});
  }
  return NextResponse.json({ok:true,id:proof.id,status});
}
