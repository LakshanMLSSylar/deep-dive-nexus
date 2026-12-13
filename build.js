// Build the JSON data and shareable article pages for DEEP DIVE NEXUS.
const fs = require("fs");
const path = require("path");

const SITE_URL = "https://deepdivenexus.netlify.app";

function read(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(file => file.endsWith(".json"))
    .map(file => {
      try {
        const item = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
        item.id = file.replace(/\.json$/i, "");
        return item;
      } catch (error) {
        console.warn("Skipping invalid JSON:", file, error.message);
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function makeArticlePage(template, post) {
  const title = escapeHtml(post.title || "DEEP DIVE NEXUS");
  const description = escapeHtml(String(post.text || "").replace(/\s+/g, " ").slice(0, 180));
  const url = SITE_URL + "/article/" + encodeURIComponent(post.id) + "/";
  const image = post.image && post.image.startsWith("/uploads/") ? SITE_URL + post.image : "";
  const imageTags = image ? `<meta property="og:image" content="${escapeHtml(image)}"><meta name="twitter:image" content="${escapeHtml(image)}">` : "";
  const metadata = `
<title>${title} | DEEP DIVE NEXUS</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${escapeHtml(url)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="DEEP DIVE NEXUS">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${escapeHtml(url)}">
${imageTags}
<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
`;
  return template
    .replace("<title>DEEP DIVE NEXUS</title>", metadata)
    .replace("window.NEXUS_ARTICLE_ID=null;", "window.NEXUS_ARTICLE_ID=" + JSON.stringify(post.id).replace(/</g, "\\u003c") + ";");
}

fs.mkdirSync("public", { recursive: true });
const posts = read("content/posts");
const videos = read("content/videos");
fs.writeFileSync("public/data.json", JSON.stringify({ posts, videos }, null, 2));

const template = fs.readFileSync("public/index.html", "utf8");
const articleRoot = path.join("public", "article");
fs.rmSync(articleRoot, { recursive: true, force: true });
for (const post of posts) {
  const articleDir = path.join(articleRoot, post.id);
  fs.mkdirSync(articleDir, { recursive: true });
  fs.writeFileSync(path.join(articleDir, "index.html"), makeArticlePage(template, post));
}

console.log(`DEEP DIVE NEXUS data.json generated; ${posts.length} shareable article pages created.`);
