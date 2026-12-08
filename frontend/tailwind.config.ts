import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: {
      ink: "#0C0E1F",
      panel: "rgb(var(--panel-rgb) / <alpha-value>)",
      surface: "rgb(var(--surface-rgb) / <alpha-value>)",
      edge: "rgb(var(--edge-rgb) / <alpha-value>)",
      iris: "rgb(var(--iris-rgb) / <alpha-value>)",
      coral: "rgb(var(--coral-rgb) / <alpha-value>)",
      amber: "rgb(var(--amber-rgb) / <alpha-value>)",
      mint: "rgb(var(--mint-rgb) / <alpha-value>)",
      mist: "rgb(var(--mist-rgb) / <alpha-value>)",
    },
    fontFamily: { display: ["'Bricolage Grotesque Variable'", "system-ui", "sans-serif"], sans: ["'DM Sans Variable'", "system-ui", "sans-serif"] },
  } },
  plugins: [],
} satisfies Config;
