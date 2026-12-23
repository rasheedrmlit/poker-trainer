/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        felt: 'var(--felt, #1a5c2e)',
        'felt-dark': 'var(--felt-dark, #0f3d1e)',
        'felt-light': 'var(--felt-light, #2a7a42)',
        gold: '#e2bd6b',
        'gold-dark': '#a97d33',
        ivory: '#f3ecdc',
        ink: '#0c0e14',
        gray: {
          300: '#cbcfd9', 400: '#a0a7b6', 500: '#7e8595', 600: '#474e60',
          700: '#2b3142', 800: '#1b1f2b', 900: '#12151d', 950: '#0b0d13'
        },
        chip: {
          red: '#dc2626',
          blue: '#2563eb',
          green: '#16a34a',
          black: '#1f2937',
          white: '#f9fafb'
        }
      },
      fontFamily: {
        poker: ['"Inter Variable"', 'system-ui', 'sans-serif'],
        display: ['"Bodoni Moda Variable"', 'Georgia', 'serif'],
        card: ['"Barlow Condensed"', '"Arial Narrow"', 'sans-serif']
      },
      animation: {
        'slide-up': 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        'fade-in': 'fadeIn 0.25s ease-out',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
        'deal': 'dealCard 0.35s cubic-bezier(0.16, 1, 0.3, 1) backwards',
        'chip-toss': 'chipToss 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        'glow': 'glowPulse 2s ease-in-out infinite',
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
        },
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 0 2px #e2bd6b, 0 0 12px rgba(226,189,107,0.35)' },
          '50%': { boxShadow: '0 0 0 2px #ffe3a1, 0 0 26px 3px rgba(226,189,107,0.8)' }
        }
      }
    }
  },
  plugins: []
};
