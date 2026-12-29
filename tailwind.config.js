/** @type {import('tailwindcss').Config} */
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Stone paper, charcoal ink and one cobalt accent, like pen on a pattern sheet.
        ink: { DEFAULT: "#181a20", 800: "#23262e", 700: "#353945", 300: "#b0b4c0" },
        paper: "#f3f2ee",
        sunk: "#e9e7e1",
        card: "#ffffff",
        rule: "#dbd9d2",
        muted: "#565b66",
        brand: { 50: "#eef1fb", 100: "#dce3f8", 500: "#3d5cc7", 600: "#2a46aa", 700: "#1f3584" },
        good: { 100: "#dbeee2", 500: "#2e8b5c", 700: "#1b6241" },
        chalk: { 100: "#fbedcd", 400: "#efb443", 500: "#e0a02b", 800: "#754b07" },
        brick: { 100: "#f8e0da", 600: "#b03c28", 800: "#8a2b1b" },
      },
      fontFamily: {
        sans: ["'Instrument Sans Variable'", "system-ui", "Segoe UI", "sans-serif"],
        display: ["'Newsreader Variable'", "Georgia", "serif"],
      },
      boxShadow: {
        sheet: "0 1px 2px rgba(24,26,32,.06), 0 6px 18px -12px rgba(24,26,32,.18)",
        lift: "0 2px 4px rgba(24,26,32,.06), 0 24px 44px -24px rgba(24,26,32,.42)",
      },
    },
  },
  plugins: [],
};
