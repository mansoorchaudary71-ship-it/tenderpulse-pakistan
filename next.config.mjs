/** @type {import('next').NextConfig} */
const headers=[{key:"X-Frame-Options",value:"DENY"},{key:"Strict-Transport-Security",value:"max-age=31536000; includeSubDomains"},{key:"X-DNS-Prefetch-Control",value:"on"},{key:"Cross-Origin-Opener-Policy",value:"same-origin"},{key:"X-Content-Type-Options",value:"nosniff"},{key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},{key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"}];
const exp=process.env.STATIC_EXPORT==="1";
export default {...(exp?{output:"export",basePath:"/tenderpulse-pakistan",trailingSlash:true,images:{unoptimized:true}}:{}),async headers(){return [{source:"/:path*",headers}]}};
