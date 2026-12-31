import {NextResponse} from "next/server";import {z} from "zod";
const schema=z.object({id:z.string().min(1),action:z.enum(["approve","reject"])});
export async function POST(req:Request){
 if(process.env.NEXT_PUBLIC_DEMO_MODE==="false"&&req.headers.get("x-admin-key")!==process.env.ADMIN_API_KEY)
  return NextResponse.json({error:"unauthorized"},{status:401});
 const parsed=schema.safeParse(await req.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"invalid"},{status:400});
 return NextResponse.json({ok:true,...parsed.data})}
