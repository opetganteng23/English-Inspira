import type { Config } from "tailwindcss";

// Token diambil dari desain "English Inspira — Redesign Website".
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: "#0A2257", 700: "#13357A", 800: "#083B7D" },
        brand: { DEFAULT: "#0B4FA6", dark: "#083B7D", tint: "#E6EEFA" },
        accent: { DEFAULT: "#D9A02F", dark: "#8A5A00", tint: "#FBF1DB" },
        success: { DEFAULT: "#1D6B3F", tint: "#E6F4EC" },
        ink: { DEFAULT: "#1C2B44", soft: "#4B5A70" },
        line: { DEFAULT: "#DCE3ED", strong: "#C5D2E4" },
        canvas: "#F5F7FA",
        cloud: "#F8FAFD", // cloud white: latar sidebar dan bilah atas
        mist: "#D3DEEE",
        // Token sisi peserta (buku handoff, Tabel 4.1). Nilainya ditulis sekali di app/globals.css :root.
        ei: {
          navy: "var(--color-navy)", blue: "var(--color-blue)", gold: "var(--color-gold)", "gold-light": "var(--color-gold-light)",
          cream: "var(--color-cream)", pale: "var(--color-pale)", track: "var(--color-track)", muted: "var(--color-muted)",
          "on-navy": "var(--color-on-navy)", border: "var(--color-border)", input: "var(--color-input)", danger: "var(--color-danger)",
          "danger-tint": "var(--color-danger-tint)", accent: "var(--color-accent)", sky: "var(--color-sky)", "blue-soft": "var(--color-blue-soft)",
        },
      },
      fontFamily: {
        sans: ["var(--font-poppins)", "system-ui", "sans-serif"],
        display: ["var(--font-poppins)", "system-ui", "sans-serif"], // judul juga Poppins
      },
    },
  },
  plugins: [],
};
export default config;
