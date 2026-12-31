import {NextResponse,type NextRequest} from "next/server";
export function middleware(req:NextRequest){
 const demo=process.env.NEXT_PUBLIC_DEMO_MODE!=="false";
 if(!demo&&(req.nextUrl.pathname.startsWith("/dashboard")||req.nextUrl.pathname.startsWith("/admin"))){
   const token=req.cookies.get("sb-access-token")?.value;
   if(!token)return NextResponse.redirect(new URL("/pricing",req.url));
 }
 const res=NextResponse.next();res.headers.set("X-Content-Type-Options","nosniff");return res;}
export const config={matcher:["/dashboard/:path*","/admin/:path*"]};
