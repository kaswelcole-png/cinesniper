export const PLAYER_SERVER_EVENT = "cinider:player-servers:changed";
const STORAGE_KEY = "cinider:player-servers";

const path = (base, suffix = "") => (type, id, season, episode) =>
  type === "movie" ? `${base}/movie/${id}${suffix}` : `${base}/tv/${id}/${season}/${episode}${suffix}`;

// Players that expect /embed/movie/{id} and /embed/tv/{id}/{season}/{episode}.
const embedPath = (base) => (type, id, season, episode) =>
  type === "movie" ? `${base}/embed/movie/${id}` : `${base}/embed/tv/${id}/${season}/${episode}`;

// AutoEmbed expects /movie/tmdb/{id} and /tv/tmdb/{id}-{season}-{episode}.
const autoEmbed = (type, id, season, episode) =>
  type === "movie"
    ? `https://autoembed.co/movie/tmdb/${id}`
    : `https://autoembed.co/tv/tmdb/${id}-${season}-${episode}`;

// Mirror hosts of the same embed provider, tried in order — pressing Retry in
// the player moves down the list.
export const MIRROR_HOSTS = [
  "https://cinesrc.st/embed",
  "https://vidy.st",
  "https://vidlink.pro",
  "https://embedmaster.link",
];

// Order here is the order shown in the player. First entry is the default.
// Every server carries a generic name so no provider brand is shown.
export const PLAYER_SERVERS = {
  // The original servers, in their original order.
  vidzen: { name: "Server 1", url: path("https://vidzen.fun") },
  cinesrc: { name: "Server 2", url: path("https://cinesrc.st/embed") },
  vidy: { name: "Server 3", url: path("https://vidy.st") },
  vidlink: { name: "Server 4", url: path("https://vidlink.pro") },
  embedmaster: { name: "Server 5", url: path("https://embedmaster.link") },
  cinanime: { name: "Server 6", url: path("https://anigato.lol/embed"), anime: true },
  // Additional servers.
  vidfast: { name: "Server 7", url: path("https://vidfast.vc") },
  vidrock: { name: "Server 8", url: path("https://vidrock.ru") },
  multiembed: {
    name: "Server 9",
    url: (type, id, season, episode) =>
      type === "movie"
        ? `https://multiembed.mov/?video_id=${id}&tmdb=1`
        : `https://multiembed.mov/?video_id=${id}&tmdb=1&s=${season}&e=${episode}`,
  },
  videasy: { name: "Server 10", url: path("https://player.videasy.to") },
  movies111: { name: "Server 11", url: path("https://111movies.com") },
  autoembed: { name: "Server 12", url: autoEmbed },
  vidsrcTo: { name: "Server 13", url: embedPath("https://vidsrc.to") },
  vidsrcNet: { name: "Server 14", url: embedPath("https://vidsrc.net") },
  // Only reachable from Settings → Player servers; never listed in the player.
  custom: { name: "My server", custom: true, url: () => "" },
};

export const DEFAULT_PLAYER_SOURCE = "vidzen";

/** Falls back to the default server when a saved choice no longer exists. */
export function resolveSource(source) {
  return PLAYER_SERVERS[source] ? source : DEFAULT_PLAYER_SOURCE;
}

/** Anime plays on Cinanime (anigato.lol) by default. */
export const ANIME_SOURCE = "cinanime";

export const isAnimeTitle = (data) =>
  Boolean(data) &&
  (data.genres || []).some((genre) => genre.id === 16) &&
  (data.original_language === "ja" || (data.origin_country || []).includes("JP"));

export const PLAYER_SOURCE_OPTIONS = Object.keys(PLAYER_SERVERS)
  .filter((id) => !PLAYER_SERVERS[id].custom)
  .map((id) => ({
    id,
    label: PLAYER_SERVERS[id].name,
  }));

export function getPlayerSourceOptions() {
  const options = [...PLAYER_SOURCE_OPTIONS];
  if (loadServerOverrides().custom) options.push({ id: "custom", label: "My server" });
  return options;
}

export function loadServerOverrides() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value ? JSON.parse(value) : {};
  } catch {
    return {};
  }
}

export function saveServerOverride(source, template) {
  const overrides = loadServerOverrides();
  const cleaned = template.trim();
  if (cleaned) overrides[source] = cleaned;
  else delete overrides[source];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
  window.dispatchEvent(new CustomEvent(PLAYER_SERVER_EVENT));
}

export function getEmbedUrl(source, type, id, season, episode, attempt = 0) {
  const server = PLAYER_SERVERS[source] || PLAYER_SERVERS[DEFAULT_PLAYER_SOURCE];
  if (!server) return "";

  const custom = loadServerOverrides()[source]?.trim();
  if (!custom) return server.custom ? "" : server.url(type, id, season, episode, attempt);

  // Keep older saved templates working, while new settings only require a
  // plain server link. This also lets existing users migrate without resets.
  const hasIdToken = custom.includes("{id}");
  if (hasIdToken) {
    return custom
      .split("{type}").join(type)
      .split("{id}").join(encodeURIComponent(id))
      .split("{season}").join(String(season))
      .split("{episode}").join(String(episode));
  }

  const encodedId = encodeURIComponent(id);
  const clean = custom.replace(/\/$/, "");

  // Query-style players commonly use links such as `...?tmdb=`. Add the
  // title ID and TV episode details without making users write templates.
  if (/[?&](tmdb|id)=$/i.test(clean) || clean.endsWith("=")) {
    const withId = `${clean}${encodedId}`;
    return type === "tv" ? `${withId}&season=${season}&episode=${episode}` : withId;
  }

  // If the pasted address already ends in movie/tv, keep that server's path
  // shape and switch the media segment when necessary.
  if (/\/(movie|tv)$/i.test(clean)) {
    const mediaBase = clean.replace(/\/(movie|tv)$/i, `/${type}`);
    return type === "tv"
      ? `${mediaBase}/${encodedId}/${season}/${episode}`
      : `${mediaBase}/${encodedId}`;
  }

  return type === "tv"
    ? `${clean}/tv/${encodedId}/${season}/${episode}`
    : `${clean}/movie/${encodedId}`;
}