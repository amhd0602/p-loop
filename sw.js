// sw-version: 2026-12-23-push-ping
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "GET_SW_VERSION" && event.source) {
    event.source.postMessage({ type: "SW_VERSION", version: "2026-12-23-push-ping" });
  }
});

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (_) {
    data = { title: event.data ? event.data.text() : "リマインダー" };
  }

  const partner = data.partner || "相手未設定";
  const title = data.title || "約束の内容";
  const when = data.when || "";
  const id = data.id || "";

  event.waitUntil((async () => {
    try {
      const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      try { await fetch("https://p-loop-push.amhd0602-ploop.workers.dev/ping?e=push&n=" + list.length + "&v=" + encodeURIComponent(list.map(c => c.visibilityState).join(",")) + "&t=" + Date.now(), { mode: "no-cors" }); } catch (_) {}
      for (const c of list) {
        if (c.visibilityState === "visible") {
          c.postMessage({
            type: "OPEN_REMINDER_FULLSCREEN",
            payload: { id, partner, title, when, fullscreen: true }
          });
        }
      }
    } catch (_) {}
    await self.registration.showNotification(`⏰ ${partner}との約束`, {
      body: when ? `${title}（${when}）` : title,
      tag: `ploop-${id || Date.now()}`,
      renotify: true,
      data: { id, partner, title, when }
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const d = event.notification.data || {};
  const scope = (self.registration && self.registration.scope) || self.location.origin + "/p-loop/";
  const url = new URL(scope);
  if (d.id) url.searchParams.set("id", d.id);
  url.searchParams.set("fullscreen", "1");
  if (d.partner) url.searchParams.set("partner", d.partner);
  if (d.title) url.searchParams.set("title", d.title);
  if (d.when) url.searchParams.set("when", d.when);

  event.waitUntil((async () => {
    const windowClients = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true
    });

    try {
      await fetch("https://p-loop-push.amhd0602-ploop.workers.dev/ping?e=click&n=" + windowClients.length + "&v=" + encodeURIComponent(windowClients.map(c => c.visibilityState).join(",")) + "&t=" + Date.now(), { mode: "no-cors" });
    } catch (_) {}

    try {
      await self.registration.showNotification("診断: タップ受信", {
        body: "scope=" + scope + " / windows=" + windowClients.length + " / " + windowClients.map(c => c.url + "(" + c.visibilityState + ")").join(" | "),
        tag: "ploop-diag"
      });
    } catch (_) {}

    for (const client of windowClients) {
      if (client.url.startsWith(scope)) {
        try {
          client.postMessage({
            type: "OPEN_REMINDER_FULLSCREEN",
            payload: { id: d.id || "", partner: d.partner || "", title: d.title || "", when: d.when || "", fullscreen: true }
          });
        } catch (_) {}
        if ("navigate" in client) {
          try {
            await client.navigate(url.toString());
          } catch (_) {}
        }
        if ("focus" in client) {
          await client.focus();
          return;
        }
      }
    }

    if (self.clients.openWindow) {
      await self.clients.openWindow(url.toString());
    }
  })());
});


self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.mode === "navigate" || (req.url && req.url.endsWith("/p-loop/"))) {
    event.respondWith(
      fetch(new Request(req.url, { cache: "no-store" })).catch(() => caches.match(req))
    );
  }
});
