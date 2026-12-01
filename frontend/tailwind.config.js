/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#123C2D',        // Rich Forest Green
          'primary-dark': '#0C291E',
          'primary-light': '#1B533F',
          secondary: '#162B22',      // Deep Botanical Forest
          'secondary-dark': '#0E1C16',
          gold: '#C6A45C',           // Muted Artisan Gold
          'gold-light': '#DEC385',
          'gold-dark': '#9E7D3B',
          cream: '#F8F5EC',          // Warm Ivory background
          card: '#FFFDF8',           // Crisp Warm Ivory Card
          text: '#252B26',           // Primary Dark Text
          muted: '#626B64',          // Accessible Muted Charcoal-Green
          border: '#E4DEC8',         // Soft Warm Ivory Border
          success: '#2F7A52',        // Fresh Green Success
          surface: '#EFEBE0',        // Soft Tinted Ivory Container
        }
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Inter', '"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        price: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'card': '0 2px 10px -2px rgba(37, 43, 38, 0.05), 0 1px 3px rgba(37, 43, 38, 0.04)',
        'card-hover': '0 12px 26px -8px rgba(18, 60, 45, 0.11), 0 4px 10px -4px rgba(37, 43, 38, 0.05)',
        'button': '0 2px 6px -1px rgba(18, 60, 45, 0.14)',
        'dropdown': '0 10px 25px -5px rgba(37, 43, 38, 0.09), 0 4px 10px -4px rgba(37, 43, 38, 0.04)',
        'header': '0 4px 16px -4px rgba(37, 43, 38, 0.08)',
        'modal': '0 22px 48px -12px rgba(14, 28, 22, 0.22)',
        'premium': '0 14px 32px -10px rgba(18, 60, 45, 0.14), 0 4px 10px -4px rgba(37, 43, 38, 0.05)',
      }
    },
  },
  plugins: [],
}
