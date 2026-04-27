/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Google Sans"', '"Roboto"', "system-ui", "sans-serif"],
      },
      colors: {
        // Material You inspired surface tokens.
        surface: {
          DEFAULT: "#ffffff",
          dim: "#f8f9fa",
          variant: "#f1f3f4",
        },
        ink: {
          DEFAULT: "#202124",
          muted: "#5f6368",
          subtle: "#80868b",
        },
        accent: {
          DEFAULT: "#1a73e8", // Google Blue 600
          hover: "#1967d2",
          soft: "#e8f0fe",
        },
        good: "#137333",
        warn: "#b06000",
        bad: "#c5221f",
      },
      boxShadow: {
        elev1: "0 1px 2px 0 rgba(60,64,67,0.08), 0 1px 3px 1px rgba(60,64,67,0.06)",
        elev2: "0 1px 3px 0 rgba(60,64,67,0.12), 0 4px 8px 3px rgba(60,64,67,0.08)",
      },
      borderRadius: {
        xl2: "20px",
      },
    },
  },
  plugins: [],
};
