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

event.waitUntil(
self.registration.showNotification(`⏰ ${partner}との約束`, {
  body: when ? `${title}（${when}）` : title,
  tag: `ploop-${id || Date.now()}`,
  renotify: true,
  data: { id, partner, title, when }
})
);
});

self.addEventListener("notificationclick", (event) => {
event.notification.close();
const d = event.notification.data || {};
const url = new URL("./", self.location.origin + "/p-loop/");
url.searchParams.set("fullscreen", "1");
if (d.id) url.searchParams.set("id", d.id);
if (d.partner) url.searchParams.set("partner", d.partner);
if (d.title) url.searchParams.set("title", d.title);
if (d.when) url.searchParams.set("when", d.when);

event.waitUntil(
self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
  for (const client of clients) {
    if ("focus" in client) {
      client.postMessage({ type: "OPEN_REMINDER_FULLSCREEN", payload: d });
      return client.focus();
    }
  }
  if (self.clients.openWindow) {
    return self.clients.openWindow(url.toString());
  }
})
);
});
