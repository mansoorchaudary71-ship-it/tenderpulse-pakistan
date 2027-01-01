import {NextResponse} from "next/server";
// Reports only whether each integration is configured (booleans, never values).
export async function GET(){
  const has=(k:string)=>Boolean(process.env[k]?.trim());
  const supabase=has("NEXT_PUBLIC_SUPABASE_URL")&&has("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const service=has("SUPABASE_SERVICE_ROLE_KEY");
  const demo=!supabase||process.env.NEXT_PUBLIC_DEMO_MODE!=="false";
  return NextResponse.json({ok:true,service:"tenderpulse-pakistan",demoMode:demo,
    configured:{supabase,serviceRole:service,adminEmail:has("ADMIN_EMAIL"),
      payments:{raast:has("NEXT_PUBLIC_PAY_RAAST"),jazzcash:has("NEXT_PUBLIC_PAY_JAZZCASH"),
        easypaisa:has("NEXT_PUBLIC_PAY_EASYPAISA"),bank:has("NEXT_PUBLIC_PAY_BANK")},
      gemini:has("GEMINI_API_KEY"),resend:has("RESEND_API_KEY"),digestFrom:has("DIGEST_FROM_EMAIL"),
      whatsapp:has("WHATSAPP_ACCESS_TOKEN")&&has("WHATSAPP_PHONE_NUMBER_ID")&&has("WHATSAPP_TEMPLATE_NAME"),
      paymentGatewayWebhook:has("PAYMENT_GATEWAY_WEBHOOK_SECRET"),
      epaperTermsConfirmed:process.env.EPAPER_TERMS_CONFIRMED==="1",
      analytics:has("NEXT_PUBLIC_GA_ID")||has("NEXT_PUBLIC_PLAUSIBLE_DOMAIN"),siteUrl:has("NEXT_PUBLIC_SITE_URL")},
    liveReady:supabase&&service&&!demo},{headers:{"Cache-Control":"no-store"}});
}
