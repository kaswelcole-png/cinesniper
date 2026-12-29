const statusCache = new Map();
const pendingChecks = new Map();

const serverKey = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
};

export function getCachedPlayerServerStatus(url) {
  if (!url) return "working";
  return statusCache.get(serverKey(url)) || "checking";
}

export function checkPlayerServer(url) {
  if (!url) return Promise.resolve("online");

  const key = serverKey(url);
  if (statusCache.has(key)) return Promise.resolve(statusCache.get(key));
  if (pendingChecks.has(key)) return pendingChecks.get(key);

  const check = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      await fetch(url, { mode: "no-cors", cache: "no-store", signal: controller.signal });
      return "online";
    } catch {
      return "offline";
    } finally {
      clearTimeout(timer);
    }
  })()
    .then((status) => {
      statusCache.set(key, status);
      return status;
    })
    .finally(() => pendingChecks.delete(key));

  pendingChecks.set(key, check);
  return check;
}
