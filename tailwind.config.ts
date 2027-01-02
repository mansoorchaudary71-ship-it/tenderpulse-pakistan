import type { Config } from "tailwindcss";

/* Unified Premium Enterprise SaaS design tokens (bhai master prompt 2027-01-02).
   Every legacy colour name and every Tailwind hue scale resolves onto these
   tokens only — no random or new accent colours anywhere in the app. */
const navy = "#101B2D", navy2 = "#1C2B43", blue = "#356DF3", blueHover = "#2458D9";
const bg = "#F5F7FB", surface = "#FFFFFF", border = "#E7ECF3";
const text = "#172338", text2 = "#526176", muted = "#8995A7";
const success = "#159D91", warning = "#E5A23B", danger = "#DC626B", info = "#4B91D8";
/* Derived tints/shades of the tokens above (badge fills, rings, chart series). */
const blueScale = { 50: "#EEF3FE", 100: "#DCE7FD", 200: "#B9CFFB", 300: info, 400: info, 500: blue, 600: blue, 700: blueHover, 800: navy2, 900: navy, 950: navy };
const greyScale = { 50: bg, 100: border, 200: border, 300: "#C9D2DE", 400: muted, 500: text2, 600: text2, 700: navy2, 800: navy2, 900: text, 950: navy };
const successScale = { 50: "#E6F5F3", 100: "#E6F5F3", 200: "#7FCFC5", 300: "#7FCFC5", 400: success, 500: success, 600: "#0F7A70", 700: "#0F7A70", 800: "#0F7A70", 900: navy2, 950: navy };
const warningScale = { 50: "#FCF3E2", 100: "#FCF3E2", 200: "#F2CD8F", 300: "#F2CD8F", 400: warning, 500: warning, 600: "#B97A1E", 700: "#B97A1E", 800: "#B97A1E", 900: navy2, 950: navy };
const dangerScale = { 50: "#FBEAEA", 100: "#FBEAEA", 200: "#F0B3B8", 300: "#F0B3B8", 400: danger, 500: danger, 600: "#C04A52", 700: "#C04A52", 800: "#C04A52", 900: navy2, 950: navy };

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy, navy2, primary: blue, primaryhover: blueHover, canvas: bg, surface, line: border,
        ink: text, secondary: text2, muted, success, warning, danger, info,
        /* Legacy names kept so existing markup inherits the system. */
        deepnavy: navy, emeraldbrand: blue, cloudwhite: bg, slategrey: text2,
        amberbrand: warning, violetbrand: blue, govnavy: navy, procblue: blue,
        procbluehover: blueHover, softblue: "#DCE7FD", canvas2: bg, linestrong: "#C9D2DE",
        successbg: "#E6F5F3", warningbg: "#FCF3E2", dangerbg: "#FBEAEA",
        emerald2: blue, deepgreen: navy, topbar: surface, amber2: warning,
        crimson: danger, indigo2: blue, concrete: text2,
        /* All Tailwind hue scales collapse onto the token families. */
        slate: greyScale, gray: greyScale, zinc: greyScale, neutral: greyScale, stone: greyScale,
        blue: blueScale, sky: blueScale, cyan: blueScale, indigo: blueScale,
        violet: blueScale, purple: blueScale, fuchsia: blueScale, pink: blueScale, rose: blueScale,
        emerald: successScale, teal: successScale, green: successScale, lime: successScale,
        amber: warningScale, yellow: warningScale, orange: warningScale,
        red: dangerScale,
      },
      fontFamily: {
        heading: ["var(--font-heading)", "Plus Jakarta Sans", "sans-serif"],
        head: ["var(--font-heading)", "Plus Jakarta Sans", "sans-serif"],
        sans: ["var(--font-sans)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        body: ["var(--font-sans)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
        urdu: ["Jameel Noori Nastaleeq", "Noto Nastaliq Urdu", "serif"],
      },
      borderRadius: { card: "14px", control: "9px" },
      boxShadow: {
        card: "0 1px 2px rgba(16,27,45,.05)",
        pop: "0 12px 32px -12px rgba(16,27,45,.22)",
      },
    },
  },
  plugins: [],
} satisfies Config;
