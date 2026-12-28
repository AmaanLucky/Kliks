const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      // Values live in src/index.css and switch with the .dark class.
      colors: {
        bg: token('bg'),
        surface: token('surface'),
        ink: token('ink'),
        muted: token('muted'),
        line: token('line'),
        primary: token('primary'),
        'on-primary': token('on-primary'),
        danger: token('danger'),
        success: token('success'),
        navy: { DEFAULT: '#0A2540', light: '#1A3A5C', deep: '#061829' },
        accent: '#F9C642',
      },
      keyframes: {
        lightbox: { from: { opacity: 0 } },
        photo: { from: { opacity: 0, transform: "scale(0.985)" } },
      },
      animation: {
        lightbox: "lightbox 200ms ease-out",
        photo: "photo 350ms ease-out",
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
        display: ['"Fraunces Variable"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
