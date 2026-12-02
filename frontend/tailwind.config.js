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
          primary: '#641C19',        // Deep rich maroon
          'primary-dark': '#481210',
          'primary-light': '#842622',
          secondary: '#351B14',      // Dark spiced brown
          'secondary-dark': '#24110C',
          gold: '#C49A48',           // Elegant warm gold accent
          'gold-light': '#DFBC72',
          'gold-dark': '#9A7428',
          cream: '#FAF5EB',          // Warm ivory background
          card: '#FFFDF8',           // Card background
          text: '#29221D',           // Primary dark text
          muted: '#5E544B',          // High-contrast warm muted text
          border: '#E8DEC8',         // Warm subtle border
          success: '#357A52',        // Fresh green success
          surface: '#F4ECE0',        // Soft tinted container
        }
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Inter', '"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        price: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'card': '0 2px 8px -2px rgba(53, 27, 20, 0.05), 0 1px 2px rgba(53, 27, 20, 0.03)',
        'card-hover': '0 6px 16px -6px rgba(53, 27, 20, 0.10), 0 2px 6px -2px rgba(53, 27, 20, 0.04)',
        'button': '0 2px 6px -1px rgba(100, 28, 25, 0.18)',
        'dropdown': '0 10px 25px -5px rgba(53, 27, 20, 0.10), 0 4px 10px -4px rgba(53, 27, 20, 0.05)',
        'header': '0 4px 16px -4px rgba(53, 27, 20, 0.08)',
        'modal': '0 22px 48px -12px rgba(36, 17, 12, 0.25)',
        'premium': '0 20px 40px -15px rgba(100, 28, 25, 0.16)',
      }
    },
  },
  plugins: [],
}
