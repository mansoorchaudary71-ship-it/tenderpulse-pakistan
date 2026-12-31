import {z} from "zod";
const hits=new Map<string,{n:number;t:number}>();
export function rateLimit(ip:string,limit=30,windowMs=60000){const now=Date.now();const h=hits.get(ip);if(!h||now-h.t>windowMs){hits.set(ip,{n:1,t:now});return true}h.n++;return h.n<=limit}
export const paymentSchema=z.object({plan:z.enum(["starter","pro","enterprise"]),method:z.enum(["raast","jazzcash","easypaisa","bank"]),reference:z.string().min(4).max(80),amount:z.number().positive()});
export const alertSchema=z.object({whatsapp:z.string().regex(/^\+?92[0-9]{10}$/),digestTime:z.string().default("12:00"),districts:z.array(z.string()).max(30),minValue:z.number().nonnegative(),maxValue:z.number().nonnegative(),pecCodes:z.array(z.string()).max(20),pecCategory:z.string().max(8).optional()});
