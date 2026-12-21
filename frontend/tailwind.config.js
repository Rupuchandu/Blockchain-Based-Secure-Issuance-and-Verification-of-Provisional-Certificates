/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#0D3B3D',
        secondary: '#145457',
        accent: '#7FD8C4',
        coral: '#FF6B4A',
        background: '#EEF5F2',
        card: '#FFFFFF',
        ink: '#0D2B2C',
        muted: '#5F7A78',
        border: '#D6E5E0',
        'sidebar-text': '#CFE9E2',
        'sidebar-muted': '#7FA9A3',
        'success-text': '#0B7A60',
        'success-bg': '#DCF5EE',
        'pending-text': '#C2401F',
        'pending-bg': '#FFE6DF',
      },
      fontFamily: {
        sans: ['Manrope', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Sora', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        card: '22px',
        btn: '12px',
      },
      boxShadow: {
        card: '0 4px 20px rgba(13, 59, 61, 0.05), 0 1px 3px rgba(13, 59, 61, 0.04)',
        elevated: '0 14px 34px -8px rgba(13, 59, 61, 0.14), 0 6px 14px -6px rgba(13, 59, 61, 0.06)',
        coral: '0 8px 20px -6px rgba(255, 107, 74, 0.45)',
      },
      transitionTimingFunction: {
        pulse: 'cubic-bezier(.22, .8, .24, 1)',
      },
    },
  },
  plugins: [],
};
