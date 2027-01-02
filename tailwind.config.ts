import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Phase 1 premium SaaS shell tokens
        deepnavy: "#102B3F",
        emeraldbrand: "#2563EB",
        cloudwhite: "#F8FAFC",
        slategrey: "#64748B",
        amberbrand: "#B96F85",
        violetbrand: "#8B5CF6",
        // Government Procurement SaaS design tokens (exact palette)
        govnavy: "#102B3F",
        procblue: "#2563EB",
        procbluehover: "#36425E",
        softblue: "#D6E6F5",
        canvas: "#F8FAFC",
        canvas2: "#F1F5F9",
        ink: "#0F172A",
        muted: "#64748B",
        line: "#E2E8F0",
        linestrong: "#CBD5E1",
        success: "#36425E",
        successbg: "#EEF0F5",
        warning: "#D97706",
        warningbg: "#FFF4E5",
        danger: "#DC2626",
        dangerbg: "#FEE2E2",
        // Legacy token names remapped onto the procurement palette so every
        // existing page/component inherits the system without layout changes.
        emerald2: "#2563EB",
        deepgreen: "#102B3F",
        navy: "#102B3F",
        topbar: "#FFFFFF",
        amber2: "#D97706",
        crimson: "#DC2626",
        indigo2: "#8B5CF6",
        concrete: "#64748B",
        // Shade overrides for utility classes already in use
        emerald: { 50: "#EFF6FF", 400: "#3B82F6" },
        indigo: { 50: "#F5F3FF" },
        amber: { 50: "#FFF4E5", 200: "#FDE68A" },
        red: { 50: "#FEE2E2", 200: "#FECACA" },
      },
      fontFamily: {
        heading: ["var(--font-heading)", "Plus Jakarta Sans", "Plus Jakarta Sans", "sans-serif"],
        head: ["var(--font-heading)", "Plus Jakarta Sans", "Plus Jakarta Sans", "sans-serif"],
        sans: ["var(--font-sans)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        body: ["var(--font-sans)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
        urdu: ["Jameel Noori Nastaleeq", "Noto Nastaliq Urdu", "serif"],
      },
      borderRadius: { card: "14px" },
    },
  },
  plugins: [],
} satisfies Config;
