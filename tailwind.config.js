/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Nueva imagen: todo lo que era morado ahora es verde inglés
        purple: { 50: '#EEF3EF', 100: '#DCE7E0', 200: '#BBD0C3', 300: '#93B3A0', 400: '#5F8A73', 500: '#3D6B55', 600: '#2A5443', 700: '#1F3B32', 800: '#17302A', 900: '#102420' },
        chester: {
          purple: '#1F3B32',
          'purple-dark': '#16302A',
          'purple-light': '#E6EEE9',
          verde: '#1F3B32',
          crema: '#F2EEE5',
          lima: '#C9EE3A',
          'lima-oscuro': '#7E9C12',
        }
      },
      fontFamily: {
        sans: ['Schibsted Grotesk', 'system-ui', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
