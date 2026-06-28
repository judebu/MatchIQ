import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        pitch: {
          950: "#08090c",
          900: "#101217",
          800: "#191d25",
          700: "#262b36",
        },
        signal: {
          green: "#4f8cff",
          cyan: "#38bdf8",
          amber: "#f6c85f",
          red: "#ff6b6b",
        },
      },
    },
  },
  plugins: [],
};

export default config;
