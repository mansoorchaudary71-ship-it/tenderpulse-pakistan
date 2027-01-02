import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Phase 1 premium SaaS shell tokens
        deepnavy: "#14243A",
        emeraldbrand: "#2F6FED",
        cloudwhite: "#F8FAFC",
        slategrey: "#64748B",
        amberbrand: "#B96F85",
        violetbrand: "#6B4BC3",
        // Government Procurement SaaS design tokens (exact palette)
        govnavy: "#14243A",
        procblue: "#2F6FED",
        procbluehover: "#36425E",
        softblue: "#D6E6F5",
        canvas: "#F4F7FB",
        canvas2: "#F1F5F9",
        ink: "#172033",
        muted: "#526176",
        line: "#E3E9F2",
        linestrong: "#CBD5E1",
        success: "#0D9488",
        successbg: "#EEF0F5",
        warning: "#D97706",
        warningbg: "#FFF4E5",
        danger: "#DC2626",
        dangerbg: "#FEE2E2",
        // Legacy token names remapped onto the procurement palette so every
        // existing page/component inherits the system without layout changes.
        emerald2: "#2F6FED",
        deepgreen: "#14243A",
        navy: "#14243A",
        topbar: "#FFFFFF",
        amber2: "#D97706",
        crimson: "#DC2626",
        indigo2: "#6B4BC3",
        concrete: "#64748B",
        // Shade overrides for utility classes already in use
        emerald: { 50: "#EFF6FF", 400: "#3B82F6" },
        indigo: { 50: "#F5F3FF" },
        amber: { 50: "#FFF4E5", 200: "#FDE68A" },
        red: { 50: "#FEE2E2", 200: "#FECACA" },
      },
      fontFamily: {
        heading: ["var(--font-heading)", "Inter", "Inter", "sans-serif"],
        head: ["var(--font-heading)", "Inter", "Inter", "sans-serif"],
        sans: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
        body: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
        urdu: ["Noto Nastaliq Urdu", "serif"],
      },
      borderRadius: { card: "16px", mi: "12px" },
    },
  },
  plugins: [],
} satisfies Config;
