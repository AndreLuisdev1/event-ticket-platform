const digitsOf = (text: string) => text.replace(/\D/g, '').replace(/^0+/, '').slice(0, 8);

/** Os dígitos entram pela direita, como nos apps de banco: "2050" vira "R$ 20,50". Vazio e zero ficam vazios. */
export function maskPrice(text: string): string {
  const digits = digitsOf(text);
  if (!digits) return '';
  return `R$ ${(Number(digits) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
}

export const maskFromPrice = (price: number) => maskPrice(String(Math.round(price * 100)));
export const priceFromMask = (text: string) => Number(digitsOf(text)) / 100;
