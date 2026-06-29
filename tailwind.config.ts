import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#f9f9f9",
        surface: "#f9f9f9",
        "surface-container-lowest": "#ffffff",
        "surface-container-low": "#f3f3f3",
        "surface-container": "#eeeeee",
        "surface-container-high": "#e8e8e8",
        "on-surface": "#1a1c1c",
        "on-surface-variant": "#434656",
        outline: "#737688",
        "outline-variant": "#c3c5d9",
        primary: "#0041c8",
        "primary-container": "#0055ff",
        "primary-fixed": "#dce1ff",
        "on-primary": "#ffffff",
        "on-primary-fixed": "#001551",
        secondary: "#a33800",
        tertiary: "#972500",
        "tertiary-container": "#c13301",
        "on-tertiary-container": "#ffe1d9",
        error: "#ba1a1a"
      },
      boxShadow: {
        ambient: "0 4px 24px rgba(26, 28, 28, 0.06)",
        focus: "0 18px 50px -20px rgba(0, 65, 200, 0.42)"
      },
      fontFamily: {
        sans: ["Geist", "system-ui", "sans-serif"],
        mono: ["Geist Mono", "ui-monospace", "monospace"]
      },
      borderRadius: {
        bento: "24px"
      },
      spacing: {
        "container-padding": "40px",
        "focus-gap": "64px"
      }
    }
  },
  plugins: []
} satisfies Config;
