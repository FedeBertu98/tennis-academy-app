// Service worker: riceve le notifiche push e apre l'orario quando le tocchi
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Tennis Academy";
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body: data.body || "",
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        data: { url: data.url || "/orario" },
      }),
      showBadge(data.badge),
    ]),
  );
});

// Numero rosso sull'icona dell'app. Se manca (o il telefono non lo prevede) resta com'era.
async function showBadge(n) {
  if (!Number.isInteger(n) || !("setAppBadge" in self.navigator)) return;
  try {
    await self.navigator.setAppBadge(n); // 0 lo toglie
  } catch {
    // la notifica è comunque arrivata
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/orario";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
