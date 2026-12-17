/** Tokens de design do Cora (escala de 8pt, tipografia e raios consistentes). */
module.exports = {
  content: ['./App.tsx', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter_400Regular'],
        medium: ['Inter_500Medium'],
        semibold: ['Inter_600SemiBold'],
        bold: ['Inter_700Bold'],
      },
      fontSize: {
        caption: ['12px', '16px'],
        footnote: ['13px', '18px'],
        body: ['15px', '22px'],
        headline: ['17px', '24px'],
        title: ['28px', '34px'],
        display: ['34px', '40px'],
      },
      borderRadius: { card: '22px', sheet: '32px', pill: '999px' },
      colors: { danger: '#FF453A', success: '#34C759' },
    },
  },
  plugins: [],
};
