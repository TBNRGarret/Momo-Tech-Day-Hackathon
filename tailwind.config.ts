import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        momo: {
          DEFAULT: "#a50064",
          dark: "#80004e",
          light: "#d82d8b",
          tint: "#fdf2f8",
        },
        obsidian: {
          950: "#090d16",
          900: "#0f172a",
          850: "#131c31",
          800: "#1e293b",
          700: "#334155",
          600: "#475569",
          500: "#64748b",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
    },
  },
  plugins: [],
};

export default config;
