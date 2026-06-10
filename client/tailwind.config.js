/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // TradingView-ish light palette
        tv: {
          bg: "#ffffff",
          panel: "#ffffff",
          border: "#e0e3eb",
          hover: "#f0f3fa",
          text: "#131722",
          subtle: "#787b86",
          blue: "#2962ff",
          up: "#089981",
          down: "#f23645",
        },
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "'Trebuchet MS'",
          "Roboto",
          "Ubuntu",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
