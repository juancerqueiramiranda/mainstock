// Guarda os arquivos do próprio site para abrir rápido e funcionar como aplicativo.
// Os dados do inventário NÃO ficam guardados aqui: vêm sempre do Firebase.
const CACHE = 'mainstock-v68';
const SHELL = [
  './',
  './index.html',
  './css/app.css',
  './src/app/banners.js',
  './src/app/boot.js',
  './src/app/events.js',
  './src/app/highlights.js',
  './src/app/install.js',
  './src/app/listeners.js',
  './src/app/navigation.js',
  './src/app/navigationEvents.js',
  './src/app/preferences.js',
  './src/app/sectionEvents.js',
  './src/app/shell.js',
  './src/app/views.js',
  './src/components/busy.js',
  './src/components/calendar.js',
  './src/components/customSelect.js',
  './src/components/dateInput.js',
  './src/components/dom.js',
  './src/components/field.js',
  './src/components/goo.js',
  './src/components/haptic.js',
  './src/components/modal.js',
  './src/components/moreMenu.js',
  './src/components/toast.js',
  './src/components/typedConfirm.js',
  './src/config.js',
  './src/features/account/accountEvents.js',
  './src/features/account/emailChange.js',
  './src/features/account/password.js',
  './src/features/account/profile.js',
  './src/features/audit/auditEntry.js',
  './src/features/audit/auditList.js',
  './src/features/audit/dayFilter.js',
  './src/features/auth/accounts.js',
  './src/features/auth/authErrors.js',
  './src/features/auth/authEvents.js',
  './src/features/auth/authPanels.js',
  './src/features/auth/googleLogin.js',
  './src/features/auth/idleTimer.js',
  './src/features/auth/login.js',
  './src/features/auth/onboarding.js',
  './src/features/auth/pendingSignup.js',
  './src/features/auth/session.js',
  './src/features/auth/verification.js',
  './src/features/dashboard/dashboard.js',
  './src/features/dev/backup.js',
  './src/features/dev/dataPanel.js',
  './src/features/dev/devLayout.js',
  './src/features/dev/devMode.js',
  './src/features/dev/devPanel.js',
  './src/features/dev/devState.js',
  './src/features/dev/diagnostics.js',
  './src/features/dev/errorRecords.js',
  './src/features/dev/importPreview.js',
  './src/features/dev/importRunner.js',
  './src/features/dev/notices.js',
  './src/features/dev/productImport.js',
  './src/features/dev/systemReset.js',
  './src/features/loans/loanForm.js',
  './src/features/loans/loanList.js',
  './src/features/loans/loanStatus.js',
  './src/features/movements/movementForm.js',
  './src/features/movements/movementList.js',
  './src/features/movements/movementRules.js',
  './src/features/movements/movementTypes.js',
  './src/features/products/expiry.js',
  './src/features/products/expiryField.js',
  './src/features/products/expiryPanel.js',
  './src/features/products/productForm.js',
  './src/features/products/productList.js',
  './src/features/products/quickMovement.js',
  './src/features/products/stockStatus.js',
  './src/features/products/units.js',
  './src/features/reports/monthlyReport.js',
  './src/features/reports/reportData.js',
  './src/features/taxonomy/taxonomy.js',
  './src/features/tickets/ticketForm.js',
  './src/features/tickets/ticketList.js',
  './src/features/tickets/ticketRules.js',
  './src/features/tickets/ticketThread.js',
  './src/features/users/userList.js',
  './src/features/users/userRemoval.js',
  './src/lib/color.js',
  './src/lib/dates.js',
  './src/lib/device.js',
  './src/lib/errorLog.js',
  './src/lib/firebase.js',
  './src/lib/format.js',
  './src/lib/lookups.js',
  './src/lib/roles.js',
  './src/lib/state.js',
  './src/lib/text.js',
  './src/lib/version.js',
  './src/main.js',
  './src/theme.js',
  './manifest.webmanifest',
  './assets/logo.svg',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Rede primeiro (pega sempre a versão nova); usa o cache só se estiver sem internet.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((hit) => hit || caches.match('./index.html')))
  );
});
