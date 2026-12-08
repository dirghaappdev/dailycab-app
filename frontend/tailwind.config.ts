import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: '#2563eb',
          blueDark: '#1d4ed8',
          blueDeep: '#1e40af',
          blueLight: '#dbeafe',
          green: '#22c55e',
          greenDark: '#16a34a',
          greenLight: '#dcfce7',
        },
      },
    },
  },
  plugins: [],
};

export default config;
