// 讓記帳本沒有網路也能打開。
// 有網路時拿最新版（改了程式重新打開就看得到）；
// 沒網路或網路太慢（超過 3 秒）就先用存在手機裡的版本，不讓你一直等。
const CACHE = "jizhang-v30";
const FILES = ["./", "./index.html", "./manifest.json", "./icon.svg", "./icon-180.png", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;

  const fromNetwork = fetch(req).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  });
  const fromCache = () => caches.match(req, { ignoreSearch: true })
    .then((r) => r || (req.mode === "navigate" ? caches.match("./index.html") : undefined));

  e.respondWith(new Promise((resolve) => {
    let done = false;
    const finish = (r) => { if (!done && r) { done = true; resolve(r); } };
    // 網路太慢：3 秒後改用手機裡的版本（網路那邊下載完還是會更新快取）
    const timer = setTimeout(() => fromCache().then(finish), 3000);
    fromNetwork
      .then((res) => { clearTimeout(timer); finish(res); })
      .catch(() => { clearTimeout(timer); fromCache().then((r) => finish(r || Response.error())); });
  }));
  e.waitUntil(fromNetwork.catch(() => {}));
});
