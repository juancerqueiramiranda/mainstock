export function friendlyError(error) {
  const map = {
    'auth/invalid-credential': 'Usuário ou senha incorretos.',
    'auth/wrong-password': 'Usuário ou senha incorretos.',
    'auth/user-not-found': 'Usuário ou senha incorretos.',
    'auth/invalid-email': 'Digite um e-mail válido.',
    'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Tente entrar ou redefinir a senha.',
    'auth/weak-password': 'Senha fraca. Use pelo menos 8 caracteres, com letras e números.',
    'auth/password-does-not-meet-requirements':
      'A senha não atende às exigências. Use pelo menos 8 caracteres, com letras e números.',
    'auth/too-many-requests': 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
    'auth/network-request-failed': 'Sem conexão com a internet.',
    'auth/user-disabled': 'Esta conta foi bloqueada.',
    'auth/requires-recent-login': 'Por segurança, saia e entre de novo antes de fazer isso.',
    'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente de novo.',
    'auth/account-exists-with-different-credential': 'Já existe uma conta com esse e-mail. Entre com usuário e senha.',

    'permission-denied': 'Você não tem permissão para fazer isso.',
    unavailable: 'Sem conexão com o servidor. Tente de novo em instantes.'
  };
  if (error && map[error.code]) return map[error.code];
  if (error && error.userMessage) return error.userMessage;
  // Erros de configuração não vão para a tela (o site é público): só para o console.
  if (error && error.code) console.warn('[inventário]', error.code, error.message);
  return 'Não foi possível concluir agora. Tente de novo em instantes ou fale com o administrador do sistema.';
}
