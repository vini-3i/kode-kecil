/** Primeira letra maiúscula só no começo (pt-BR: "quinta-feira, 17 de dezembro" → "Quinta-feira, 17 de dezembro"). */
export const capFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
