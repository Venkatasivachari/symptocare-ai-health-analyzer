/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      keyframes: {
        gradientBG: {
          '0%, 100%': { 'background-position': '0% 50%' },
          '50%': { 'background-position': '100% 50%' },
        },
        gradientText: {
          '0%, 100%': { 'background-position': '0% 50%' },
          '50%': { 'background-position': '100% 50%' },
        },
        fadeIn: {
          '0%': { opacity: 0, transform: 'translateY(-16px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        slideUp: {
          '0%': { opacity: 0, transform: 'translateY(40px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
        slideIn: {
          '0%': { opacity: 0, transform: 'translateX(-30px)' },
          '100%': { opacity: 1, transform: 'translateX(0)' },
        },
        glow: {
          '0%, 100%': { 'box-shadow': '0 0 32px 0 rgba(37,99,235,0.4), 0 0 64px 0 rgba(16,185,129,0.4)' },
          '50%': { 'box-shadow': '0 0 48px 0 rgba(37,99,235,0.6), 0 0 96px 0 rgba(16,185,129,0.6)' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%, 60%': { transform: 'translateX(-6px)' },
          '40%, 80%': { transform: 'translateX(6px)' },
        },
        chipBounce: {
          '0%': { transform: 'scale(0.8)', opacity: 0 },
          '60%': { transform: 'scale(1.08)' },
          '100%': { transform: 'scale(1)', opacity: 1 },
        },
        pulseSlow: {
          '0%, 100%': { opacity: 1, 'box-shadow': '0 0 0 0 rgba(37,99,235,0.3)' },
          '50%': { opacity: 0.92, 'box-shadow': '0 0 16px 4px rgba(37,99,235,0.2)' },
        },
      },
      animation: {
        'gradient-bg': 'gradientBG 8s ease-in-out infinite',
        'gradient-text': 'gradientText 6s ease-in-out infinite',
        fadeIn: 'fadeIn 0.7s cubic-bezier(0.4,0,0.2,1) 0.1s both',
        float: 'float 6s ease-in-out infinite',
        slideUp: 'slideUp 1s both',
        slideIn: 'slideIn 0.7s cubic-bezier(0.4,0,0.2,1) both',
        glow: 'glow 3s ease-in-out infinite',
        shake: 'shake 0.5s ease-in-out',
        chipBounce: 'chipBounce 0.35s ease-out both',
        'pulse-slow': 'pulseSlow 2.5s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}

