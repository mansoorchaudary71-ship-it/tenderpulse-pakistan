"use client";
import { createContext, useContext, useEffect, useState } from "react";

export type Lang = "en" | "ur";

export const dict = {
  en: {
    navTenders: "Tenders", navPricing: "Pricing", navFaq: "FAQ", navAbout: "About", navContact: "Contact", navDashboard: "Dashboard",
    heroBadge: "🇵🇰 For PEC contractors C-A to C-6",
    heroTitle: "Never miss a Pakistan construction tender again.",
    heroSub: "PPRA, EPADS and newspaper tenders — Dawn, Jang, Nawaiwaqt, Express — structured with estimated cost, CDR, PEC codes and closing countdowns, matched to your firm.",
    heroTrial: "Start 7-Day Free Trial", heroViewDashboard: "View Dashboard",
    heroLegend: "Emerald = matched & active · Amber = closing soon · Crimson = deadline risk",
    heroCdr: "Auto 2% / 5% CDR calculation in JetBrains Mono tabular figures",
    heroUrdu: "Urdu newspaper headline + original cutout proof",
    feat1t: "Portal Scout", feat1d: "Federal/provincial PPRA + EPADS listings, deduplicated by tender ID.",
    feat2t: "E-Paper Vision", feat2d: "Newspaper tender ads detected, cropped and stored as proof.",
    feat3t: "Bid Room", feat3d: "Kanban from Interested to Submitted, with CDR-ready tracking.",
    feat1b: "View Tenders", feat2b: "E-Paper Sources", feat3b: "Open Bid Room",
    deadlineTimeline: "Deadline Timeline", todayToClosing: "Today → Closing", groupWeek: "Closing This Week", groupNextWeek: "Closing Next Week", groupLater: "Closing Later", groupClosed: "Closed / Past Deadline", tendersWord: "tenders", daysLeft: "days left", dayLeft: "day left", tomorrowWord: "Tomorrow", pickDates: "Pick closing dates", applyDates: "Apply Dates", clearWord: "Clear", viewFull: "View Full Tender", setAlert: "Set Closing Alert", tenderDetails: "Tender Details", estValue: "Est. Value", matchWord: "Match", searchTenders: "Search tenders", dateFilter: "Closing date", anyDate: "Any date", closingToday: "Closing today", next7: "Next 7 days", next14: "Next 14 days", allProvinces: "All Provinces", next30: "Next 30 days", thisMonth: "This month", thisYear: "This year", year: "Year", month: "Month", allYears: "All years", allMonths: "All months", fromDate: "From", toDate: "To", results: "results", showing: "showing", clearSearchDate: "Clear search & date", perPage: "Per page", previous: "Previous", next: "Next", page: "Page", sideCommand: "Command Center", sideAllTenders: "All Tenders", tabLatest: "Latest Tenders", tabAll: "All Tenders", sideBidRoom: "Bid Room", sideTools: "Estimation Tools", sideAlerts: "Alerts", sideVault: "Compliance Vault", sideTeam: "Team & Seats", sideTracking: "Organization Tracking", savedSearches: "Saved searches", saveSearch: "Save search", exportWord: "Export",
    sideOnboarding: "Onboarding", sideNotifications: "Notifications", sideSubscription: "Subscription",
    sideInvoices: "Invoices", sideSettings: "Settings", sideSupport: "Support", sideAdmin: "Admin", sidePublic: "Public Site",
    sideTagline: "Pakistan · PEC Tenders", newBid: "＋ New Bid", searchPlaceholder: "Search tenders, districts, PEC codes…",
    sampleNote: "Pakistan · PEC Tenders",
    trialBanner: "7-Day Free Trial", trialBannerText: "unlock estimated cost, exact CDR, contacts and newspaper cutouts.", upgrade: "Upgrade",
    kpiActive: "Active Tenders Today", kpiClosing: "Closing Within 48 Hours", kpiMatch: "Matching My PEC Profile (80%+)", kpiBidRoom: "Shortlisted in Bid Room",
    all: "All", aiAny: "AI match: any", ai65: "AI match 65%+", ai80: "AI match 80%+ (high)",
    closing: "Closing", estimated: "Est.", noMatch: "No tenders match these filters.",
    activity: "Activity", deadlineRisk: "Deadline risk", sources: "Sources", close: "Close",
    structured: "Structured data", department: "Department", district: "District",
    estimatedFull: "Estimated", tenderFee: "Tender fee", corrigendumHistory: "Corrigendum history",
    originalProof: "Original proof", addBidRoom: "Add to Bid Room", shareWhatsApp: "Share via WhatsApp",
    toolsCdr: "CDR / Earnest Money Calculator", toolsCost: "Estimated cost (PKR)",
    toolsVerify: "Verify CDR % and PEC eligibility from official notice / current PEC rules.",
    toolsBoq: "Quick BOQ Estimator — PCC/RCC slab", length: "Length m", width: "Width m", thickness: "Thickness m",
    wetConcrete: "Wet concrete", dryVolume: "Dry volume ×1.54", steel: "Steel @80 kg/m³ (assumption)", brickwork: "Brickwork guide: 500 bricks/m³ (verify)",
    toolsPrelim: "Preliminary only — not a substitute for detailed BOQ / MRS rates.",
    toolsPec: "PEC Category & Specialization Lookup", toolsSearch: "Search CE01, EE04…",
    category: "Category", financialLimit: "Financial limit", code: "Code", work: "Work",
    bidIntro: "Pipeline with document checklists, team tasks and vendor quotes. Persists to Supabase bid_pipeline after setup.",
    kanban: "Kanban", list: "List", docReadiness: "Document readiness", teamTasks: "Team tasks", addTask: "+ Add task",
    vendorQuotes: "Vendor / subcontractor quotes", noQuotes: "No quotes requested yet.", requestQuote: "+ Request quote",
    internalNote: "Internal note", stage: "Stage", docs: "docs",
    filtersWord: "Filters", amountWord: "Amount", estimatedCostWord: "Estimated cost", minimumWord: "Minimum", maximumWord: "Maximum", provinceWord: "Province", workCategory: "Work Category", sourceWord: "Source", pecCatCode: "PEC Category & Code", statusWord: "Status", corrigendumOnly: "Corrigendum only", duplicateGroupWord: "Duplicate group", inDuplicateGroup: "In a duplicate group", noDuplicateGroup: "No duplicate group assigned yet", ai80Only: "AI match 80%+ only", showTenders: "Show tenders", clearAllFilters: "Clear all filters", sortWord: "Sort", sortClosing: "Closing date", sortAmount: "Amount", sortMatch: "Match", sortNewest: "Newest", searchDistrict: "Search district…", searchDepartment: "Search department…", showAllDepartments: "Show all departments", showLessWord: "Show less", underWord: "Under", anyAmount: "Any amount", closingWord: "Closing", searchWord: "Search", relatedWord: "Related", applyWord: "Apply", selectDepartments: "Select departments…", selectDistricts: "Select districts…", stageInterested: "Interested", stagePreparing: "Preparing Docs", stageCdrReady: "CDR Ready", stageSubmitted: "Submitted", stageAwarded: "Awarded/Closed",
  },
  ur: {
    navTenders: "ٹینڈرز", navPricing: "قیمتیں", navFaq: "سوالات", navAbout: "تعارف", navContact: "رابطہ", navDashboard: "ڈیش بورڈ",
    heroBadge: "🇵🇰 PEC ٹھیکیداروں C-A تا C-6 کے لیے",
    heroTitle: "پاکستان کا کوئی تعمیراتی ٹینڈر دوبارہ نہ چھوٹے۔",
    heroSub: "PPRA، EPADS اور اخبارات کے ٹینڈرز — ڈان، جنگ، نوائے وقت، ایکسپریس — تخمینی لاگت، CDR، PEC کوڈز اور آخری تاریخ کے ساتھ، آپ کی فرم کے مطابق ترتیب دیے گئے۔",
    heroTrial: "7 دن کا مفت ٹرائل شروع کریں", heroViewDashboard: "ڈیش بورڈ دیکھیں",
    heroLegend: "سبز = مطابق اور فعال · عنبری = جلد بند ہونے والا · سرخ = آخری تاریخ کا خطرہ",
    heroCdr: "2% / 5% CDR کی خودکار گنتی واضح اعداد میں",
    heroUrdu: "اردو اخبار کی سرخی + اصل تراشے کا ثبوت",
    feat1t: "پورٹل اسکاؤٹ", feat1d: "وفاقی و صوبائی PPRA اور EPADS کی فہرستیں، ٹینڈر نمبر کے مطابق نقل ختم کر کے۔",
    feat2t: "ای پیپر وژن", feat2d: "اخباری ٹینڈر اشتہارات تلاش، تراش اور ثبوت کے طور پر محفوظ۔",
    feat3t: "بڈ روم", feat3d: "دلچسپی سے جمع کرانے تک کانبان، CDR تیاری کی نگرانی کے ساتھ۔",
    feat1b: "ٹینڈرز دیکھیں", feat2b: "ای پیپر ذرائع", feat3b: "بڈ روم کھولیں",
    deadlineTimeline: "آخری تاریخ کی ٹائم لائن", todayToClosing: "آج ← آخری تاریخ", groupWeek: "اس ہفتے بند ہونے والے", groupNextWeek: "اگلے ہفتے بند ہونے والے", groupLater: "بعد میں بند ہونے والے", groupClosed: "بند / تاریخ گزر گئی", tendersWord: "ٹینڈرز", daysLeft: "دن باقی", dayLeft: "دن باقی", tomorrowWord: "کل", pickDates: "بند ہونے کی تاریخیں منتخب کریں", applyDates: "تاریخیں لاگو کریں", clearWord: "صاف کریں", viewFull: "مکمل ٹینڈر دیکھیں", setAlert: "آخری تاریخ کا الرٹ لگائیں", tenderDetails: "ٹینڈر کی تفصیل", estValue: "تخمینی قیمت", matchWord: "مطابقت", searchTenders: "ٹینڈر تلاش کریں", dateFilter: "آخری تاریخ", anyDate: "کوئی بھی تاریخ", closingToday: "آج بند ہونے والے", next7: "اگلے 7 دن", next14: "اگلے 14 دن", allProvinces: "تمام صوبے", next30: "اگلے 30 دن", thisMonth: "اس مہینے", thisYear: "اس سال", year: "سال", month: "مہینہ", allYears: "تمام سال", allMonths: "تمام مہینے", fromDate: "سے", toDate: "تک", results: "نتائج", showing: "دکھا رہے ہیں", clearSearchDate: "تلاش اور تاریخ صاف کریں", perPage: "فی صفحہ", previous: "پچھلا", next: "اگلا", page: "صفحہ", sideCommand: "کمانڈ سینٹر", sideAllTenders: "تمام ٹینڈرز", tabLatest: "تازہ ٹینڈرز", tabAll: "تمام ٹینڈرز", sideBidRoom: "بڈ روم", sideTools: "تخمینہ اوزار", sideAlerts: "الرٹس", sideVault: "کمپلائنس والٹ", sideTeam: "ٹیم اور سیٹس", sideTracking: "تنظیم ٹریکنگ", savedSearches: "محفوظ تلاشیں", saveSearch: "تلاش محفوظ کریں", exportWord: "برآمد کریں",
    sideOnboarding: "آغاز", sideNotifications: "اطلاعات", sideSubscription: "رکنیت",
    sideInvoices: "رسیدیں", sideSettings: "ترتیبات", sideSupport: "معاونت", sideAdmin: "ایڈمن", sidePublic: "عوامی سائٹ",
    sideTagline: "پاکستان · PEC ٹینڈرز", newBid: "＋ نئی بولی", searchPlaceholder: "ٹینڈر، ضلع یا PEC کوڈ تلاش کریں…",
    sampleNote: "پاکستان · پی ای سی ٹینڈرز",
    trialBanner: "7 دن کا مفت ٹرائل", trialBannerText: "تخمینی لاگت، درست CDR، رابطے اور اخباری تراشے دیکھیں۔", upgrade: "اپ گریڈ کریں",
    kpiActive: "آج کے فعال ٹینڈرز", kpiClosing: "48 گھنٹوں میں بند ہونے والے", kpiMatch: "میری PEC پروفائل سے مطابق (80%+)", kpiBidRoom: "بڈ روم میں منتخب",
    all: "تمام", aiAny: "AI مطابقت: کوئی بھی", ai65: "AI مطابقت 65%+", ai80: "AI مطابقت 80%+ (زیادہ)",
    closing: "آخری تاریخ", estimated: "تخمینی", noMatch: "ان فلٹرز سے کوئی نمونہ ٹینڈر مطابق نہیں۔",
    activity: "سرگرمی", deadlineRisk: "آخری تاریخ کا خطرہ", sources: "ذرائع", close: "بند کریں",
    structured: "ترتیب شدہ معلومات (نمونہ)", department: "محکمہ", district: "ضلع",
    estimatedFull: "تخمینی لاگت", tenderFee: "ٹینڈر فیس", corrigendumHistory: "تصحیح ناموں کی تاریخ",
    originalProof: "اصل ثبوت", addBidRoom: "بڈ روم میں شامل کریں", shareWhatsApp: "واٹس ایپ پر بھیجیں",
    toolsCdr: "CDR / زرِ ضمانت کیلکولیٹر", toolsCost: "تخمینی لاگت (PKR)",
    toolsVerify: "CDR فیصد اور PEC اہلیت سرکاری نوٹس / موجودہ PEC قواعد سے تصدیق کریں۔",
    toolsBoq: "فوری BOQ تخمینہ — PCC/RCC سلیب", length: "لمبائی میٹر", width: "چوڑائی میٹر", thickness: "موٹائی میٹر",
    wetConcrete: "گیلی کنکریٹ", dryVolume: "خشک حجم ×1.54", steel: "اسٹیل @80 کلوگرام/مکعب میٹر (فرضی)", brickwork: "اینٹوں کا کام: 500 اینٹیں/مکعب میٹر (تصدیق کریں)",
    toolsPrelim: "صرف ابتدائی تخمینہ — تفصیلی BOQ / MRS نرخوں کا متبادل نہیں۔",
    toolsPec: "PEC زمرہ اور تخصص تلاش", toolsSearch: "CE01، EE04 تلاش کریں…",
    category: "زمرہ", financialLimit: "مالی حد", code: "کوڈ", work: "کام",
    bidIntro: "دستاویزات کی فہرست، ٹیم کے کام اور وینڈر نرخوں کے ساتھ نمونہ پائپ لائن۔ ترتیب کے بعد Supabase میں محفوظ ہوگی۔",
    kanban: "کانبان", list: "فہرست", docReadiness: "دستاویزات کی تیاری", teamTasks: "ٹیم کے کام", addTask: "+ کام شامل کریں",
    vendorQuotes: "وینڈر / ذیلی ٹھیکیدار کے نرخ", noQuotes: "ابھی کوئی نرخ نہیں مانگا گیا۔", requestQuote: "+ نرخ مانگیں",
    internalNote: "اندرونی نوٹ", stage: "مرحلہ", docs: "دستاویزات",
    filtersWord: "فلٹرز", amountWord: "رقم", estimatedCostWord: "تخمینی لاگت", minimumWord: "کم از کم", maximumWord: "زیادہ سے زیادہ", provinceWord: "صوبہ", workCategory: "کام کا زمرہ", sourceWord: "ذریعہ", pecCatCode: "PEC زمرہ اور کوڈ", statusWord: "حیثیت", corrigendumOnly: "صرف تصحیح نامے والے", duplicateGroupWord: "ڈپلیکیٹ گروپ", inDuplicateGroup: "ڈپلیکیٹ گروپ میں شامل", noDuplicateGroup: "ابھی کوئی ڈپلیکیٹ گروپ نہیں", ai80Only: "صرف AI مطابقت 80%+", showTenders: "ٹینڈرز دکھائیں", clearAllFilters: "تمام فلٹرز صاف کریں", sortWord: "ترتیب", sortClosing: "آخری تاریخ", sortAmount: "رقم", sortMatch: "مطابقت", sortNewest: "تازہ ترین", searchDistrict: "ضلع تلاش کریں…", searchDepartment: "محکمہ تلاش کریں…", showAllDepartments: "تمام محکمے دکھائیں", showLessWord: "کم دکھائیں", underWord: "سے کم", anyAmount: "کوئی بھی رقم", closingWord: "بند ہونے والے", searchWord: "تلاش", relatedWord: "متعلقہ", applyWord: "لاگو کریں", selectDepartments: "محکمے منتخب کریں…", selectDistricts: "اضلاع منتخب کریں…", stageInterested: "دلچسپی", stagePreparing: "دستاویزات کی تیاری", stageCdrReady: "CDR تیار", stageSubmitted: "جمع کرا دیا", stageAwarded: "مل گیا / بند",
  },
} as const;

export type DictKey = keyof typeof dict.en;

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: DictKey) => string }>({
  lang: "en", setLang: () => {}, t: (k) => dict.en[k],
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    const saved = window.localStorage.getItem("tenderpulse-lang");
    if (saved === "ur" || saved === "en") setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang === "ur" ? "ur" : "en";
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
    window.localStorage.setItem("tenderpulse-lang", lang);
  }, [lang]);
  return (
    <Ctx.Provider value={{ lang, setLang: setLangState, t: (k) => dict[lang][k] ?? dict.en[k] }}>
      {children}
    </Ctx.Provider>
  );
}

export function useLanguage() { return useContext(Ctx); }

export function LanguageToggle() {
  const { lang, setLang } = useLanguage();
  const base = "tp-toggle-squash px-2.5 py-1 text-xs font-bold rounded-full";
  return (
    <div className="inline-flex items-center border border-line rounded-full bg-white p-0.5" role="group" aria-label="Language / زبان" dir="ltr">
      <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}
        className={`${base} ${lang === "en" ? "bg-emerald2 text-white" : "text-muted hover:text-ink"}`}>EN</button>
      <button type="button" aria-pressed={lang === "ur"} onClick={() => setLang("ur")} lang="ur"
        className={`${base} font-urdu ${lang === "ur" ? "bg-emerald2 text-white" : "text-muted hover:text-ink"}`}>اردو</button>
    </div>
  );
}
