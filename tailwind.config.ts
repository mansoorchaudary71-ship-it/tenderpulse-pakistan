import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Phase 1 premium SaaS shell tokens
        deepnavy: "#102B3F",
        emeraldbrand: "#087F65",
        cloudwhite: "#F8FAFC",
        slategrey: "#64748B",
        amberbrand: "#F59E0B",
        violetbrand: "#8B5CF6",
        // Government Procurement SaaS design tokens (exact palette)
        govnavy: "#163A63",
        procblue: "#2563A6",
        procbluehover: "#1D4F87",
        softblue: "#EAF2FA",
        canvas: "#F8FAFC",
        canvas2: "#F1F5F9",
        ink: "#1E293B",
        muted: "#64748B",
        line: "#E2E8F0",
        linestrong: "#CBD5E1",
        success: "#0F766E",
        successbg: "#CCFBF1",
        warning: "#D97706",
        warningbg: "#FFF4E5",
        danger: "#DC2626",
        dangerbg: "#FEE2E2",
        // Legacy token names remapped onto the procurement palette so every
        // existing page/component inherits the system without layout changes.
        emerald2: "#2563A6",
        deepgreen: "#163A63",
        navy: "#163A63",
        topbar: "#FFFFFF",
        amber2: "#D97706",
        crimson: "#DC2626",
        indigo2: "#163A63",
        concrete: "#64748B",
        // Shade overrides for utility classes already in use
        emerald: { 50: "#EAF2FA", 400: "#7FB3E0" },
        indigo: { 50: "#EAF2FA" },
        amber: { 50: "#FFF4E5", 200: "#FDE68A" },
        red: { 50: "#FEE2E2", 200: "#FECACA" },
      },
      fontFamily: {
        heading: ["var(--font-heading)", "Plus Jakarta Sans", "Inter", "sans-serif"],
        head: ["var(--font-heading)", "Plus Jakarta Sans", "Inter", "sans-serif"],
        sans: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
        body: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
        urdu: ["Jameel Noori Nastaleeq", "Noto Nastaliq Urdu", "serif"],
      },
      borderRadius: { card: "12px" },
    },
  },
  plugins: [],
} satisfies Config;
