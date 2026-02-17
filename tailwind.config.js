/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx,css}",
  ],
  theme: {
    extend: {
      colors: {
        deep: {
          bg: '#0c1222',
          surface: '#151d2e',
          input: '#0f1729',
          border: '#1e2a3d',
          muted: '#94a3b8',
        },
        accent: {
          DEFAULT: '#7dd3fc',
          hover: '#bae6fd',
          muted: '#38bdf8',
        },
      },
    },
  },
  plugins: [],
}
