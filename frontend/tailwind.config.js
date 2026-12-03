/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#10131a",
        panel: "#161a23",
        panel2: "#1d2230",
        border: "#2a3040",
        accent: "#2f6fed",
        danger: "#d94f4f",
        warn: "#d98f2f",
        safe: "#2fa86a",
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
