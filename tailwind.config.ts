import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
      },
      colors: {
        ink: {
          950: "#07080c",
          900: "#0c0e14",
          850: "#11141c",
          800: "#161a24",
          700: "#1e2433",
          600: "#2a3142",
          500: "#3d4659",
        },
        accent: {
          DEFAULT: "#5eead4",
          dim: "#2dd4bf33",
          glow: "#5eead426",
        },
        muted: {
          DEFAULT: "#8b95ab",
          soft: "#5c667a",
        },
      },
      boxShadow: {
        card: "0 0 0 1px rgba(255,255,255,0.06), 0 24px 48px -12px rgba(0,0,0,0.65)",
        "card-hover":
          "0 0 0 1px rgba(94,234,212,0.15), 0 28px 56px -12px rgba(0,0,0,0.75)",
      },
    },
  },
  plugins: [],
};

export default config;
