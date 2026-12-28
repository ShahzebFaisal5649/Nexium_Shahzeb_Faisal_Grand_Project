/** @type {import('tailwindcss').Config} */
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#18211d",
        paper: "#f4f4ef",
        rule: "#d5d8d0",
        brand: { 50: "#e9f1ec", 100: "#d6e6dc", 500: "#2f7a5b", 600: "#1f5c43", 700: "#184a36" },
      },
      fontFamily: {
        sans: ["'Libre Franklin'", "system-ui", "Segoe UI", "sans-serif"],
        display: ["'Libre Caslon Text'", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};
