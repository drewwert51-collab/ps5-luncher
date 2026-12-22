export const schema = "CREATE TABLE IF NOT EXISTS shared_games (id INTEGER PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, icon_url TEXT NOT NULL, logo_url TEXT NOT NULL, background_url TEXT NOT NULL, game_url TEXT NOT NULL, created_at INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS shared_games_user_id ON shared_games(user_id); CREATE TABLE IF NOT EXISTS websim_friends (id INTEGER PRIMARY KEY, user_id TEXT NOT NULL, username TEXT NOT NULL, friend_id TEXT NOT NULL, friend_username TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS websim_friends_user_status ON websim_friends(user_id, status); CREATE INDEX IF NOT EXISTS websim_friends_friend_status ON websim_friends(friend_id, status); CREATE UNIQUE INDEX IF NOT EXISTS websim_friends_active_pair ON websim_friends(user_id, friend_id) WHERE status IN ('pending', 'accepted');";

function signedInUserId(request) {
  const userId = request.headers.get("x-websim-user-id");
  if (!userId || request.headers.get("x-websim-user-is-anonymous") === "true") return null;
  return userId;
}

function isProjectOwner(request) {
  const userId = signedInUserId(request);
  const ownerId = request.headers.get("x-websim-project-owner-id");
  return !!userId && !!ownerId && userId === ownerId;
}

function httpsUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || !host || url.username || url.password) return null;
    if (!host.includes(".") || host === "localhost" || host.endsWith(".local") || host.endsWith(".localhost") || host.includes(":")) return null;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return null;
    return url.href;
  } catch {
    return null;
  }
}

function fullResolutionIcon(value) {
  try {
    const url = new URL(value);
    if (url.hostname.endsWith("gstatic.com") && url.hostname.startsWith("encrypted-tbn")) {
      const size = Number(url.searchParams.get("s") || 0);
      if (size && size < 512) url.searchParams.set("s", "512");
    }
    return url.href;
  } catch { return value; }
}

function publicGame(row) {
  const id = "browser-shared-" + row.id;
  return {
    id,
    name: row.name,
    source: "manual",
    category: row.category === "media" ? "media" : "game",
    installed: true,
    favorite: false,
    hidden: Number(row.show_home) === 0,
    launcherOrder: 10000 + Number(row.sort_order ?? row.id),
    art: {
      icon: fullResolutionIcon(row.icon_url),
      grid: fullResolutionIcon(row.icon_url),
      capsule: fullResolutionIcon(row.icon_url),
      banner: fullResolutionIcon(row.icon_url),
      logo: row.logo_url || null,
      hero: row.background_url || null,
    },
    meta: { title: row.name },
    launchUrl: row.game_url || null,
  };
}

let columnsReady = false;
async function ensureColumns(env) {
  if (columnsReady) return;
  let addedOrder = false;
  try { await env.DB.prepare("ALTER TABLE shared_games ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0").run(); addedOrder = true; } catch {}
  try { await env.DB.prepare("ALTER TABLE shared_games ADD COLUMN show_home INTEGER NOT NULL DEFAULT 1").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE shared_games ADD COLUMN category TEXT NOT NULL DEFAULT 'game'").run(); } catch {}
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS shared_games_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)").run();
  const { results: migrationRows } = await env.DB.prepare("SELECT value FROM shared_games_meta WHERE key = ? LIMIT 1").bind("positions-v1").all();
  if (!migrationRows?.length) {
    const { results: orderRows } = await env.DB.prepare("SELECT COUNT(*) AS count, COALESCE(MAX(sort_order), 0) AS max_order FROM shared_games").all();
    if (addedOrder || (Number(orderRows?.[0]?.count) > 1 && Number(orderRows?.[0]?.max_order) === 0)) await env.DB.prepare("UPDATE shared_games SET sort_order = id - 1").run();
    await env.DB.prepare("INSERT OR IGNORE INTO shared_games_meta (key, value) VALUES (?, ?)").bind("positions-v1", "done").run();
  }
  columnsReady = true;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    await ensureColumns(env);
    const isOwner = isProjectOwner(request);
    if (url.pathname === "/api/games" && request.method === "GET") {
      const { results } = await env.DB.prepare("SELECT id, name, icon_url, logo_url, background_url, game_url, sort_order, show_home, category FROM shared_games ORDER BY category ASC, sort_order ASC, id ASC LIMIT 500").all();
      return Response.json({ games: (results || []).map(publicGame), isOwner });
    }
    if (url.pathname === "/api/games" && request.method === "POST") {
      const userId = signedInUserId(request);
      if (!userId) return Response.json({ error: "Sign in as the project owner to add games." }, { status: 401 });
      if (!isOwner) return Response.json({ error: "Only the project creator can manage games." }, { status: 403 });
      const body = await readBody(request); if (body instanceof Response) return body;
      const fields = gameFields(body); if (fields instanceof Response) return fields;
      const { results } = await env.DB.prepare("SELECT COALESCE(MAX(sort_order), -1) AS last_order FROM shared_games WHERE category = ?").bind(fields.category).all();
      const sortOrder = Number(results?.[0]?.last_order ?? -1) + 1;
      const result = await env.DB.prepare("INSERT INTO shared_games (user_id, name, icon_url, logo_url, background_url, game_url, created_at, sort_order, show_home, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)")
        .bind(userId, fields.name, fields.icon, fields.logo, fields.background, fields.url, Date.now(), sortOrder, fields.category).run();
      return Response.json({ game: publicGame({ id: result.meta.last_row_id, name: fields.name, icon_url: fields.icon, logo_url: fields.logo, background_url: fields.background, game_url: fields.url, sort_order: sortOrder, show_home: 1, category: fields.category }) }, { status: 201 });
    }
    const match = url.pathname.match(/^\/api\/games\/(\d+)$/);
    if (match && request.method === "PATCH") {
      if (!signedInUserId(request)) return Response.json({ error: "Sign in as the project owner." }, { status: 401 });
      if (!isOwner) return Response.json({ error: "Only the project creator can manage games." }, { status: 403 });
      const body = await readBody(request); if (body instanceof Response) return body;
      const id = Number(match[1]);
      const { results } = await env.DB.prepare("SELECT id, name, icon_url, logo_url, background_url, game_url, sort_order, show_home, category FROM shared_games WHERE id = ? LIMIT 1").bind(id).all();
      if (!results?.length) return Response.json({ error: "Game not found." }, { status: 404 });
      const current = results[0], patch = {};
      for (const [key, column] of [["name", "name"], ["icon", "icon_url"], ["logo", "logo_url"], ["background", "background_url"], ["url", "game_url"]]) {
        if (!Object.hasOwn(body, key)) continue;
        if (key === "name") { const value = typeof body[key] === "string" ? body[key].trim() : ""; if (!value || value.length > 120) return Response.json({ error: "Enter a game name (up to 120 characters)." }, { status: 400 }); patch[column] = value; }
        else {
          if (["logo", "background", "url"].includes(key) && typeof body[key] === "string" && !body[key].trim()) { patch[column] = ""; continue; }
          const value = httpsUrl(body[key]); if (!value) return Response.json({ error: "Icon must be HTTPS; Logo, Background, and URL may be left blank." }, { status: 400 });
          patch[column] = key === "icon" ? fullResolutionIcon(value) : value;
        }
      }
      if (Object.hasOwn(body, "category")) {
        if (!["game", "media"].includes(body.category)) return Response.json({ error: "Choose Games or Media." }, { status: 400 });
        patch.category = body.category;
        if (body.category !== current.category) {
          const { results: targetRows } = await env.DB.prepare("SELECT COALESCE(MAX(sort_order), -1) AS last_order FROM shared_games WHERE category = ?").bind(body.category).all();
          patch.sort_order = Number(targetRows?.[0]?.last_order ?? -1) + 1;
        }
      }
      if (Object.hasOwn(body, "showHome")) patch.show_home = body.showHome ? 1 : 0;
      if (Object.hasOwn(body, "position")) { const n = Number(body.position); if (!Number.isInteger(n) || n < 0 || n > 500) return Response.json({ error: "Invalid game position." }, { status: 400 }); patch.sort_order = n; }
      const keys = Object.keys(patch); if (!keys.length) return Response.json({ error: "No editable fields were provided." }, { status: 400 });
      const sql = keys.map(key => key + " = ?").join(", ");
      await env.DB.prepare("UPDATE shared_games SET " + sql + " WHERE id = ?").bind(...keys.map(key => patch[key]), id).run();
      return Response.json({ game: publicGame({ ...current, ...patch }) });
    }
    if (url.pathname === "/api/games/order" && request.method === "PUT") {
      if (!signedInUserId(request)) return Response.json({ error: "Sign in as the project owner." }, { status: 401 });
      if (!isOwner) return Response.json({ error: "Only the project creator can manage games." }, { status: 403 });
      const body = await readBody(request); if (body instanceof Response) return body;
      if (!Array.isArray(body.ids) || body.ids.length > 500) return Response.json({ error: "Send an ordered list of game IDs." }, { status: 400 });
      for (let i = 0; i < body.ids.length; i++) { const id = Number(body.ids[i]); if (Number.isInteger(id)) await env.DB.prepare("UPDATE shared_games SET sort_order = ? WHERE id = ?").bind(i, id).run(); }
      return Response.json({ ok: true });
    }
    if (match && request.method === "DELETE") {
      if (!signedInUserId(request)) return Response.json({ error: "Sign in as the project owner." }, { status: 401 });
      if (!isOwner) return Response.json({ error: "Only the project creator can manage games." }, { status: 403 });
      await env.DB.prepare("DELETE FROM shared_games WHERE id = ?").bind(Number(match[1])).run();
      return Response.json({ ok: true });
    }
    if (url.pathname === "/api/social/friends" && request.method === "GET") {
      const userId = signedInUserId(request);
      if (!userId) return Response.json({ signedIn: false, friends: [], incoming: [], outgoing: [] });
      const [sent, received, incoming, outgoing] = await Promise.all([
        env.DB.prepare("SELECT friend_id AS id, friend_username AS username FROM websim_friends WHERE user_id = ? AND status = 'accepted' ORDER BY created_at DESC LIMIT 200").bind(userId).all(),
        env.DB.prepare("SELECT user_id AS id, username FROM websim_friends WHERE friend_id = ? AND status = 'accepted' ORDER BY created_at DESC LIMIT 200").bind(userId).all(),
        env.DB.prepare("SELECT id, user_id AS friendId, username FROM websim_friends WHERE friend_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 100").bind(userId).all(),
        env.DB.prepare("SELECT id, friend_id AS friendId, friend_username AS username FROM websim_friends WHERE user_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 100").bind(userId).all(),
      ]);
      const friends = [...(sent.results || []), ...(received.results || [])];
      return Response.json({ signedIn: true, username: request.headers.get("x-websim-username") || "", friends, incoming: incoming.results || [], outgoing: outgoing.results || [] });
    }
    if (url.pathname === "/api/social/friends/request" && request.method === "POST") {
      const userId = signedInUserId(request);
      if (!userId) return Response.json({ error: "Sign in with a Websim account to add friends." }, { status: 401 });
      const body = await readBody(request); if (body instanceof Response) return body;
      const username = typeof body.username === "string" ? body.username.trim().replace(/^@/, "") : "";
      if (!/^[A-Za-z0-9_.-]{1,80}$/.test(username)) return Response.json({ error: "Enter a valid Websim username." }, { status: 400 });
      let profile;
      try {
        const response = await fetch("https://websim.com/api/v1/users/" + encodeURIComponent(username), { headers: { Accept: "application/json", "User-Agent": "PS5-Launcher-Friends/1.0" } });
        if (!response.ok) return Response.json({ error: "That Websim user could not be found." }, { status: 404 });
        profile = (await response.json()).user;
      } catch { return Response.json({ error: "Websim user lookup is unavailable right now." }, { status: 502 }); }
      if (!profile?.id || !profile?.username) return Response.json({ error: "That Websim user could not be found." }, { status: 404 });
      if (profile.id === userId) return Response.json({ error: "You cannot add yourself." }, { status: 400 });
      const usernameSelf = request.headers.get("x-websim-username") || "Player";
      const { results } = await env.DB.prepare("SELECT id, user_id, friend_id, status FROM websim_friends WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status IN ('pending', 'accepted') LIMIT 1")
        .bind(userId, profile.id, profile.id, userId).all();
      const existing = results?.[0];
      if (existing?.status === "accepted") return Response.json({ error: "You are already friends." }, { status: 409 });
      if (existing?.status === "pending") {
        if (existing.user_id === profile.id && existing.friend_id === userId) {
          await env.DB.prepare("UPDATE websim_friends SET status = 'accepted' WHERE id = ? AND friend_id = ?").bind(existing.id, userId).run();
          return Response.json({ ok: true, accepted: true });
        }
        return Response.json({ error: "A friend request is already pending." }, { status: 409 });
      }
      try {
        await env.DB.prepare("INSERT INTO websim_friends (user_id, username, friend_id, friend_username, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)")
          .bind(userId, usernameSelf, profile.id, profile.username, Date.now()).run();
      } catch { return Response.json({ error: "A friend request is already pending." }, { status: 409 }); }
      return Response.json({ ok: true });
    }
    if (url.pathname === "/api/social/friends/respond" && request.method === "POST") {
      const userId = signedInUserId(request);
      if (!userId) return Response.json({ error: "Sign in with a Websim account to respond." }, { status: 401 });
      const body = await readBody(request); if (body instanceof Response) return body;
      const id = Number(body.id), action = body.action;
      if (!Number.isInteger(id) || !["accept", "decline"].includes(action)) return Response.json({ error: "Choose accept or decline for a friend request." }, { status: 400 });
      const status = action === "accept" ? "accepted" : "declined";
      const result = await env.DB.prepare("UPDATE websim_friends SET status = ? WHERE id = ? AND friend_id = ? AND status = 'pending'").bind(status, id, userId).run();
      if (!result.meta.changes) return Response.json({ error: "That request is no longer pending." }, { status: 404 });
      return Response.json({ ok: true });
    }
    if (url.pathname === "/api/social/friends/remove" && request.method === "POST") {
      const userId = signedInUserId(request);
      if (!userId) return Response.json({ error: "Sign in with a Websim account to manage friends." }, { status: 401 });
      const body = await readBody(request); if (body instanceof Response) return body;
      const friendId = typeof body.friendId === "string" ? body.friendId.slice(0, 100) : "";
      if (!friendId || friendId === userId) return Response.json({ error: "Choose a valid friend." }, { status: 400 });
      await env.DB.prepare("DELETE FROM websim_friends WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = 'accepted'").bind(userId, friendId, friendId, userId).run();
      return Response.json({ ok: true });
    }
    return Response.json({ error: "Not found" }, { status: 404 });
  },
};

async function readBody(request) {
  if (Number(request.headers.get("content-length") || 0) > 12000) return Response.json({ error: "Form data is too large." }, { status: 413 });
  try { const text = await request.text(); if (text.length > 12000) return Response.json({ error: "Form data is too large." }, { status: 413 }); const body = JSON.parse(text); if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error(); return body; }
  catch { return Response.json({ error: "Send the game fields as a JSON object." }, { status: 400 }); }
}
function optionalArtwork(value) {
  if (value === undefined || (typeof value === "string" && !value.trim())) return "";
  return httpsUrl(value);
}
function gameFields(body) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const icon = fullResolutionIcon(httpsUrl(body.icon));
  const logo = optionalArtwork(body.logo), background = optionalArtwork(body.background), gameUrl = optionalArtwork(body.url);
  if (!name || name.length > 120) return Response.json({ error: "Enter a game name (up to 120 characters)." }, { status: 400 });
  if (!icon || logo === null || background === null || gameUrl === null) return Response.json({ error: "Icon must be HTTPS; Logo, Background, and URL are optional HTTPS URLs." }, { status: 400 });
  const category = body.category === undefined ? "game" : body.category;
  if (!["game", "media"].includes(category)) return Response.json({ error: "Choose Games or Media." }, { status: 400 });
  return { name, icon, logo, background, url: gameUrl, category };
}
