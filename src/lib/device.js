// Celular ou tablet (Android, iPhone, iPad): no celular o sistema é só para consulta rápida, sem baixar o app.
export const isMobileDevice = () =>
  /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle|BlackBerry|Opera Mini|IEMobile/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
  navigator.userAgentData?.mobile === true;
