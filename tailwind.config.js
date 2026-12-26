/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        canvas: '#F5F7F6',
        surface: '#FFFFFF',
        brand: {
          50: '#EDF8F3',
          100: '#D2EFE2',
          200: '#A5DFC6',
          300: '#6EC8A3',
          400: '#39AC7E',
          500: '#168E61',
          600: '#0D6E52',
          700: '#0A5640',
          800: '#084534',
          900: '#063729',
        },
        streak: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309',
        },
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 1px 3px 0 rgba(15, 23, 42, 0.03)',
        soft: '0 8px 24px -6px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};
