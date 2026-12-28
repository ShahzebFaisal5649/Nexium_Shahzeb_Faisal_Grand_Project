/** @type {import('tailwindcss').Config} */
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#141c19", 800: "#1d2723", 700: "#2a3732", 300: "#aab6b0" },
        paper: "#f3f1ea",
        card: "#fffefa",
        rule: "#dad6c9",
        muted: "#59645e",
        brand: { 50: "#e8f0eb", 100: "#d3e4d9", 500: "#2f7a5b", 600: "#1f5c43", 700: "#174632" },
        chalk: { 100: "#fbeccb", 400: "#efb443", 500: "#e3a02a", 800: "#7a4f08" },
        brick: { 100: "#f6dfd9", 600: "#a93a26", 800: "#86291a" },
      },
      fontFamily: {
        sans: ["'Libre Franklin'", "system-ui", "Segoe UI", "sans-serif"],
        display: ["'Libre Caslon Text'", "Georgia", "serif"],
      },
      boxShadow: { lift: "0 18px 40px -22px rgba(20, 28, 25, 0.45)" },
    },
  },
  plugins: [],
};
