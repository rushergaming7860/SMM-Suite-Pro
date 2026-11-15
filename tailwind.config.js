/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Enterprise Zinc/Indigo Palette
        // 1. Backgrounds
        app: "#09090b",       // Zinc 950 (Main App Background)
        surface: "#18181b",   // Zinc 900 (Cards, Panels)
        "surface-hover": "#27272a", // Zinc 800 (Hover states)

        // 2. Borders
        border: "#27272a",    // Zinc 800 (Subtle)
        "border-highlight": "#3f3f46", // Zinc 700 (Focus/Active)

        // 3. Brand
        primary: "#4f46e5",    // Indigo 600
        "primary-hover": "#4338ca", // Indigo 700

        // 4. Legacy (Mapped to new values for safety)
        background: "#09090b",
        sidebar: "#09090b",
      },
      fontFamily: {
        sans: ['Outfit', 'sans-serif'],
        mono: ['Geist Mono', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.4s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      }
    },
  },
  plugins: [],
}
