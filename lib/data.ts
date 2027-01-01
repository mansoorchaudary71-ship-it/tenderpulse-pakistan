export type Tender={id:string;source:string;province:string;district:string;department:string;title:string;titleUrdu:string;category:string;pecCategory:string;pecCodes:string[];estimatedCost:number;cdrPercent:number;tenderFee:number;closing:string;opening:string;status:string;scope:string;corrigendum?:string;matchScore:number;matchReasons:string[];corrigendums:{date:string;note:string}[];nitNumber?:string;preBidAt?:string;publishedAt?:string;sourceUrl?:string;newspaperName?:string;newspaperEdition?:string;newspaperPage?:string;confidenceScore?:number;verificationStatus?:"verified"|"pending_review"|"preview";duplicateGroupId?:string;submissionMethod?:string;contactName?:string};
export const sampleNote="Structured tender listings with PEC category, district and closing date. Verify details from the official notice before bidding.";
export const tenders:Tender[]=[
{id:"TP-001",source:"Punjab PPRA",province:"Punjab",district:"Okara",department:"District Council",title:"Rehabilitation of rural road",titleUrdu:"دیہی سڑک کی بحالی",category:"Roads & Bridges",pecCategory:"C-5",pecCodes:["CE01","CE02"],estimatedCost:48500000,cdrPercent:2,tenderFee:5000,closing:"2027-01-15T11:00:00+05:00",opening:"2027-01-15T11:30:00+05:00",status:"New",scope:"Scope summary. Verify from official notice before bidding.",matchScore:92,matchReasons:["PEC CE01/CE02 match","Okara district preference","Budget in C-5 range"],corrigendums:[]},
{id:"TP-002",source:"EPADS",province:"Sindh",district:"Karachi",department:"Water Board",title:"Water supply pipeline replacement",titleUrdu:"پانی کی پائپ لائن تبدیلی",category:"Water Supply & Sewerage",pecCategory:"C-4",pecCodes:["CE09","CE10"],estimatedCost:92000000,cdrPercent:2,tenderFee:10000,closing:"2027-01-18T11:00:00+05:00",opening:"2027-01-18T12:00:00+05:00",status:"Closing Soon",scope:"Scope summary. Verify from official notice before bidding.",matchScore:84,matchReasons:["CE09/CE10 match","Water sector preference"],corrigendums:[]},
{id:"TP-003",source:"Dawn",province:"Islamabad",district:"Islamabad",department:"Federal Department",title:"Solar system for public building",titleUrdu:"سرکاری عمارت کے لیے سولر سسٹم",category:"Solar & Electrical",pecCategory:"C-6",pecCodes:["EE04"],estimatedCost:18000000,cdrPercent:5,tenderFee:3000,closing:"2027-01-20T11:00:00+05:00",opening:"2027-01-20T11:30:00+05:00",status:"Corrigendum Updated",scope:"Scope summary.",corrigendum:"Corrigendum: closing date extended — verify official notice.",matchScore:67,matchReasons:["EE04 match","Budget below preferred range"],corrigendums:[{"date":"2026-12-30","note":"Corrigendum: closing date extended — verify official notice."}]},
{id:"TP-004",source:"Jang",province:"KPK",district:"Peshawar",department:"C&W Department",title:"Construction of school building",titleUrdu:"اسکول عمارت کی تعمیر",category:"Buildings",pecCategory:"C-5",pecCodes:["CE01"],estimatedCost:64000000,cdrPercent:2,tenderFee:5000,closing:"2027-01-22T11:00:00+05:00",opening:"2027-01-22T12:00:00+05:00",status:"New",scope:"Scope summary.",matchScore:88,matchReasons:["CE01 match","Buildings preference","C-5 range"],corrigendums:[]},
{id:"TP-005",source:"Federal PPRA",province:"Balochistan",district:"Quetta",department:"Consultancy Wing",title:"Design consultancy for bridge",titleUrdu:"پل کے ڈیزائن کی کنسلٹنسی",category:"Consultancy",pecCategory:"C-3",pecCodes:["CE02"],estimatedCost:25000000,cdrPercent:2,tenderFee:5000,closing:"2027-01-25T11:00:00+05:00",opening:"2027-01-25T12:00:00+05:00",status:"New",scope:"Scope summary.",matchScore:74,matchReasons:["CE02 match","Consultancy — verify PEC consultancy rules"],corrigendums:[]}];
export const provinces=["Punjab","Sindh","KPK","Balochistan","Islamabad"];
export const categories=[{slug:"roads-bridges",name:"Roads & Bridges"},{slug:"buildings",name:"Buildings"},{slug:"water-supply-sewerage",name:"Water Supply & Sewerage"},{slug:"solar-electrical",name:"Solar & Electrical"},{slug:"consultancy",name:"Consultancy"}];
export const pecLimits=[{cat:"C-A",limit:"No limit (verify current PEC rules)"},{cat:"C-B",limit:"Verify current PEC financial limit"},{cat:"C-1",limit:"Verify current PEC financial limit"},{cat:"C-2",limit:"Verify current PEC financial limit"},{cat:"C-3",limit:"Verify current PEC financial limit"},{cat:"C-4",limit:"Verify current PEC financial limit"},{cat:"C-5",limit:"Verify current PEC financial limit"},{cat:"C-6",limit:"Verify current PEC financial limit"}];
export const pecCodes=[{code:"CE01",name:"Building construction (verify PEC list)"},{code:"CE02",name:"Roads / highways (verify PEC list)"},{code:"CE09",name:"Water supply (verify PEC list)"},{code:"CE10",name:"Sewerage / drainage (verify PEC list)"},{code:"EE04",name:"Electrical works (verify PEC list)"},{code:"ME06",name:"Mechanical works (verify PEC list)"}];
export const fmtPKR=(n:number)=>"PKR "+n.toLocaleString("en-PK");

// Competitor-matrix upgrade: intelligence derived ONLY from the labelled sample set above.
// Live counters replace these after verified PPRA/EPADS/newspaper ingestion is connected.
export const totalSampleVolume=tenders.reduce((a,t)=>a+t.estimatedCost,0);
export const departmentIntelligence=Object.values(tenders.reduce<Record<string,{department:string;count:number;volume:number;provinces:string[]}>>((acc,t)=>{
  const d=acc[t.department]??={department:t.department,count:0,volume:0,provinces:[]};
  d.count++;d.volume+=t.estimatedCost;if(!d.provinces.includes(t.province))d.provinces.push(t.province);acc[t.department]=d;return acc;
},{})).sort((a,b)=>b.volume-a.volume);
export const regionalAnalytics=provinces.map(province=>{
  const rows=tenders.filter(t=>t.province===province);
  return {province,count:rows.length,volume:rows.reduce((a,t)=>a+t.estimatedCost,0),
    closingSoon:rows.filter(t=>t.status==="Closing Soon").length,
    corrigendums:rows.reduce((a,t)=>a+t.corrigendums.length,0),
    topCategory:rows[0]?.category??"—"};
});
export type AwardRecord={id:string;tender:string;department:string;status:string;note:string};
export const awardTracking: AwardRecord[]=[
 {id:"AWARD-TP-001",tender:"Rehabilitation of rural road",department:"District Council",status:"Result awaited",note:"Award/result tracking activates after official award notices are ingested and verified. No winner is claimed here."},
 {id:"AWARD-TP-002",tender:"Water supply pipeline replacement",department:"Water Board",status:"Under evaluation",note:"Verify from the procuring agency before acting."}];
export const matchTier=(score:number)=>score>=80?"High match":score>=65?"Possible match":"Low match";
