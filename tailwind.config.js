/** @type {import('tailwindcss').Config} */
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Pale lilac-grey stock, plum-black type and one raspberry accent, like a printed magazine page.
      colors: {
        ink: { DEFAULT: "#231a2e", 800: "#2f2440", 700: "#453756", 300: "#bfb5cc" },
        paper: "#f1eff6",
        sunk: "#e6e2ee",
        card: "#ffffff",
        rule: "#d8d2e3",
        muted: "#5d546a",
        brand: { 50: "#fbeaf1", 100: "#f7d8e4", 500: "#d93b74", 600: "#c8235f", 700: "#9b1747" },
        good: { 100: "#d9efe4", 500: "#23855c", 700: "#17623f" },
        chalk: { 100: "#fbedc9", 400: "#efb443", 500: "#d99a1f", 800: "#704700" },
        brick: { 100: "#fbe4d6", 600: "#b2480f", 800: "#86360a" },
      },
      fontFamily: {
        sans: ["'Schibsted Grotesk Variable'", "system-ui", "Segoe UI", "sans-serif"],
        display: ["'Schibsted Grotesk Variable'", "system-ui", "Segoe UI", "sans-serif"],
      },
      borderRadius: { DEFAULT: "2px", md: "2px", lg: "3px", xl: "4px", "2xl": "6px" },
      boxShadow: {
        sheet: "0 1px 2px rgba(35,26,46,.06), 0 6px 18px -12px rgba(35,26,46,.18)",
        lift: "0 2px 4px rgba(35,26,46,.06), 0 24px 44px -24px rgba(35,26,46,.42)",
      },
    },
  },
  plugins: [],
};
