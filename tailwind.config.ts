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
        canvas: "#FAF8F3",
        surface: "#FFFFFF",
        "surface-muted": "#F2EFE7",
        forest: {
          50: "#EEF6F1",
          100: "#D6EAD9",
          200: "#B1D5B9",
          500: "#2D6A4F",
          600: "#245740",
          700: "#1B4332",
          800: "#143326",
          900: "#0D221A",
        },
        harvest: {
          50: "#FDF6E7",
          100: "#F9E7C2",
          200: "#F2D18B",
          500: "#C87D20",
          600: "#A96517",
          700: "#854F11",
        },
        terracotta: {
          50: "#FDF1EE",
          100: "#F8DAD3",
          500: "#B44C32",
          600: "#943C26",
          700: "#752E1D",
        },
        ink: {
          DEFAULT: "#1C241E",
          secondary: "#4A594E",
          muted: "#6B7A6F",
        },
        line: {
          DEFAULT: "#DED9CC",
          strong: "#C7C0B0",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "Segoe UI",
          "Noto Sans Telugu",
          "Noto Sans Devanagari",
          "Noto Sans Tamil",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        display: [
          "Georgia",
          "Cambria",
          "Times New Roman",
          "serif",
        ],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(28, 36, 30, 0.04), 0 4px 16px -4px rgba(28, 36, 30, 0.06)",
        elevated: "0 8px 28px -6px rgba(20, 51, 38, 0.14)",
      },
    },
  },
  plugins: [],
};

export default config;
