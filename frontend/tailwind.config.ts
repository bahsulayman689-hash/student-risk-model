import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: { ink: "#0C0E1F", panel: "#151833", edge: "#262A52", iris: "#7C6CFF", coral: "#FF6B7A", amber: "#FFB547", mint: "#3DDBB0", mist: "#A7ABD0" },
    fontFamily: { display: ["'Bricolage Grotesque Variable'", "system-ui", "sans-serif"], sans: ["'DM Sans Variable'", "system-ui", "sans-serif"] },
  } },
  plugins: [],
} satisfies Config;
