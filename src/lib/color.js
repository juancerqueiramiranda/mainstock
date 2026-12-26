// ---------- Cores livres (aviso geral) ----------
export const isHexColor = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

// Escolhe texto branco ou escuro, o que der mais contraste com a cor de fundo
export function readableText(hex) {
  const lin = (c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const dark = '#17222e';
  const Ldark = 0.0157;
  return 1.05 / (L + 0.05) >= (L + 0.05) / (Ldark + 0.05) ? '#ffffff' : dark;
}
