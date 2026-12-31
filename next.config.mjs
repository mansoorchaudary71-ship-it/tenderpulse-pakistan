/** @type {import('next').NextConfig} */
const headers=[{key:"X-Frame-Options",value:"DENY"},{key:"X-Content-Type-Options",value:"nosniff"},{key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},{key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"},{key:"Content-Security-Policy",value:"default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self' 'unsafe-inline'; connect-src 'self' https://*.supabase.co"}];
const exp=process.env.STATIC_EXPORT==="1";
export default {...(exp?{output:"export",basePath:"/tenderpulse-pakistan",trailingSlash:true,images:{unoptimized:true}}:{}),async headers(){return [{source:"/:path*",headers}]}};
