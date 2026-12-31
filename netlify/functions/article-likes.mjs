import { getStore } from "@netlify/blobs";

const COOKIE_NAME = "nexus_voter";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers
    }
  });
}

function getCookie(request, name) {
  const cookies = request.headers.get("cookie") || "";
  const entry = cookies.split(";").map(value => value.trim()).find(value => value.startsWith(name + "="));
  return entry ? entry.slice(name.length + 1) : "";
}

function validArticleId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,120}$/.test(value);
}

async function hash(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function getLikesStore(context) {
  // Keep preview votes separate so testing a deploy preview cannot change production counts.
  const isProduction = context?.deploy?.context === "production";
  return getStore({
    name: isProduction ? "nexus-article-likes" : "nexus-article-likes-preview",
    consistency: "strong"
  });
}

export default async (request, context) => {
  const url = new URL(request.url);
  const articleId = url.searchParams.get("id");
  if (!validArticleId(articleId)) return json({ error: "Invalid article ID." }, 400);

  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "POST") {
    return json({ error: "Method not allowed." }, 405, { Allow: "GET, POST" });
  }

  if (method === "POST") {
    const origin = request.headers.get("origin");
    if (!origin || origin !== url.origin) return json({ error: "Request origin not allowed." }, 403);
  }

  let voterId = getCookie(request, COOKIE_NAME);
  let setCookie = "";
  if (!voterId && method === "GET") {
    voterId = crypto.randomUUID();
    setCookie = `${COOKIE_NAME}=${voterId}; Path=/; Max-Age=${COOKIE_MAX_AGE}; HttpOnly; Secure; SameSite=Lax`;
  }
  if (!voterId || !/^[0-9a-f-]{36}$/i.test(voterId)) {
    return json({ error: "Please reload the article and try again." }, 400);
  }

  try {
    const store = getLikesStore(context);
    const voterHash = await hash(voterId);
    const voteKey = `votes/${articleId}/${voterHash}`;

    if (method === "POST") {
      const result = await store.set(voteKey, "1", { onlyIfNew: true });
      const { blobs } = await store.list({ prefix: `votes/${articleId}/` });
      return json({
        count: blobs.length,
        liked: true,
        alreadyLiked: !result.modified
      }, 200);
    }

    const [{ blobs }, existingVote] = await Promise.all([
      store.list({ prefix: `votes/${articleId}/` }),
      store.get(voteKey, { consistency: "strong" })
    ]);
    return json({ count: blobs.length, liked: existingVote !== null }, 200,
      setCookie ? { "Set-Cookie": setCookie } : {});
  } catch (error) {
    console.error("Article likes error:", error);
    return json({ error: "Likes are temporarily unavailable." }, 503);
  }
};
