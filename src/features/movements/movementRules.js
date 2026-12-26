// Quanto fica no estoque depois da movimentação, ou por que ela não pode ser feita.
// O firestore.rules confere as mesmas contas no servidor.
export function applyMovement(type, before, amount) {
  if (type === 'ajuste') {
    if (amount === before) return { problem: 'A contagem é igual ao estoque atual. Nada a ajustar.' };
    return { after: amount };
  }
  const after = type === 'entrada' ? before + amount : before - amount;
  if (after < 0) return { problem: `Não dá para tirar ${amount}: só há ${before} em estoque.` };
  return { after };
}
