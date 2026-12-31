import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F8FAFC",
        ink: "#0F172A",
        muted: "#475569",
        line: "#E2E8F0",
        emerald2: "#059669",
        deepgreen: "#064E3B",
        navy: "#0B1F3A",
        topbar: "#E8EEF5",
        amber2: "#D97706",
        crimson: "#DC2626",
        indigo2: "#4F46E5",
        concrete: "#64748B",
      },
      fontFamily: {
        heading: ["var(--font-heading)", "Plus Jakarta Sans", "Inter", "sans-serif"],
        head: ["var(--font-heading)", "Plus Jakarta Sans", "Inter", "sans-serif"],
        sans: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
        body: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
        urdu: ["Jameel Noori Nastaleeq", "var(--font-urdu-loaded)", "Noto Nastaliq Urdu", "serif"],
      },
      borderRadius: { card: "8px" },
    },
  },
  plugins: [],
} satisfies Config;
