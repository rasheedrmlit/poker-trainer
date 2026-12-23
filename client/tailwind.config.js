/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        felt: 'var(--felt, #1a5c2e)',
        'felt-dark': 'var(--felt-dark, #0f3d1e)',
        'felt-light': 'var(--felt-light, #2a7a42)',
        gold: '#c9a75f',
        'gold-dark': '#a97d33',
        ivory: '#f3ecdc',
        ink: '#100f0e',
        gray: {
          300: '#d3cec5', 400: '#aaa49a', 500: '#888277', 600: '#544f48',
          700: '#37332e', 800: '#24211e', 900: '#181614', 950: '#100f0e'
        },
        chip: {
          red: '#dc2626',
          blue: '#2563eb',
          green: '#16a34a',
          black: '#1f2937',
          white: '#f9fafb'
        }
      },
      // Square-cut, like brass plates rather than app buttons
      borderRadius: { DEFAULT: '4px', md: '4px', lg: '4px', xl: '6px', '2xl': '6px' },
      fontFamily: {
        poker: ['"Inter Variable"', 'system-ui', 'sans-serif'],
        display: ['"Bodoni Moda Variable"', 'Georgia', 'serif']
      },
      animation: {
        'slide-up': 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        'fade-in': 'fadeIn 0.25s ease-out',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
        'deal': 'dealCard 0.35s cubic-bezier(0.16, 1, 0.3, 1) backwards',
        'chip-toss': 'chipToss 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        slideUp: {
          '0%': { transform: 'translateY(16px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' }
        },
        fadeIn: {
          // `scale`, not `transform`, so centred labels keep their translate.
          '0%': { opacity: '0', scale: '0.95' },
          '100%': { opacity: '1', scale: '1' }
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' }
        },
        dealCard: {
          '0%': { transform: 'translateY(-30px) scale(0.8)', opacity: '0' },
          '100%': { transform: 'translateY(0) scale(1)', opacity: '1' }
        },
        chipToss: {
          '0%': { transform: 'scale(0.6) translateY(-12px)', opacity: '0' },
          '100%': { transform: 'scale(1) translateY(0)', opacity: '1' }
        }
      }
    }
  },
  plugins: []
};
