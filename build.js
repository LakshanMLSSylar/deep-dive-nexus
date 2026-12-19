// Build the JSON data, SEO files and shareable article pages for DEEP DIVE NEXUS.
const fs = require("fs");
const path = require("path");

const SITE_URL = "https://deepdivenexus.netlify.app";

function read(dir, idPrefix = "") {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(file => file.endsWith(".json"))
    .map(file => {
      try {
        const item = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
        item.id = idPrefix + file.replace(/\.json$/i, "");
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

function jsonForHtml(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function articleUrl(post) {
  return SITE_URL + "/article/" + encodeURIComponent(post.id) + "/";
}

function makeArticlePage(template, post) {
  const title = escapeHtml(post.title || "DEEP DIVE NEXUS");
  const description = escapeHtml(String(post.seo_description || post.text || "").replace(/\s+/g, " ").trim().slice(0, 180));
  const url = articleUrl(post);
  const image = typeof post.image === "string" && post.image.startsWith("/uploads/")
    ? SITE_URL + post.image
    : "";
  const imageTags = image
    ? `<meta property="og:image" content="${escapeHtml(image)}"><meta name="twitter:image" content="${escapeHtml(image)}">`
    : "";
  const metadata = `
<title>${title} | DEEP DIVE NEXUS</title>
<meta name="description" content="${description}">
<meta name="robots" content="index, follow, max-image-preview:large">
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
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title || "DEEP DIVE NEXUS",
    description: String(post.seo_description || post.text || "").replace(/\s+/g, " ").trim().slice(0, 300),
    datePublished: post.date || undefined,
    dateModified: post.date || undefined,
    author: { "@type": "Person", name: "Lakshan Gunawardhana" },
    publisher: { "@type": "Organization", name: "DEEP DIVE NEXUS", url: SITE_URL },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    articleSection: post.category || "Science",
    ...(image ? { image: [image] } : {})
  };
  return template
    .replace("<!-- SEO_METADATA -->", metadata)
    .replace("<!-- STRUCTURED_DATA -->", `<script type="application/ld+json">${jsonForHtml(structuredData)}</script>`)
    .replace("window.NEXUS_ARTICLE_ID=null;", "window.NEXUS_ARTICLE_ID=" + jsonForHtml(post.id) + ";");
}

function makeSitemap(posts) {
  const entries = [
    `<url><loc>${SITE_URL}/</loc></url>`,
    ...posts.map(post => {
      const date = post.date ? new Date(post.date) : null;
      const lastmod = date && !Number.isNaN(date.getTime())
        ? `<lastmod>${date.toISOString().slice(0, 10)}</lastmod>`
        : "";
      return `<url><loc>${escapeHtml(articleUrl(post))}</loc>${lastmod}</url>`;
    })
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
}

fs.mkdirSync("public", { recursive: true });
const posts = read("content/posts");
const classPosts = read("content/classes", "class-");
classPosts.forEach(post => { post.category = "classes"; });
const allPosts = posts.concat(classPosts);
const videos = read("content/videos");\nconst freeGames = read("content/free-games").sort((a, b) => String(b.id || "").localeCompare(String(a.id || "")));
fs.writeFileSync("public/data.json", JSON.stringify({ posts, classPosts, videos, freeGames }, null, 2));

const template = fs.readFileSync("public/index.html", "utf8");
const homeStructuredData = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "DEEP DIVE NEXUS",
  url: SITE_URL,
  description: "Science and Gaming articles, news, history and in-depth features.",
  publisher: { "@type": "Organization", name: "DEEP DIVE NEXUS" }
};
const homeTemplate = template.replace(
  "<!-- STRUCTURED_DATA -->",
  `<script type="application/ld+json">${jsonForHtml(homeStructuredData)}</script>`
);
const articleRoot = path.join("public", "article");
fs.rmSync(articleRoot, { recursive: true, force: true });
for (const post of allPosts) {
  const articleDir = path.join(articleRoot, post.id);
  fs.mkdirSync(articleDir, { recursive: true });
  fs.writeFileSync(path.join(articleDir, "index.html"), makeArticlePage(template, post));
}
fs.writeFileSync("public/index.html", homeTemplate);
const classesUrl = SITE_URL + "/classes/";
const classesMetadata = [
  "<title>Science Classes | Grade 6 to 11 | DEEP DIVE NEXUS</title>",
  '<meta name="description" content="Science classes for Grades 6 to 11 at The Future, Nawalapitiya and Vision Online School. Explore class details and updates.">',
  '<meta name="robots" content="index, follow, max-image-preview:large">',
  '<link rel="canonical" href="' + classesUrl + '">',
  '<meta property="og:type" content="website">',
  '<meta property="og:site_name" content="DEEP DIVE NEXUS">',
  '<meta property="og:title" content="Science Classes | Grade 6 to 11">',
  '<meta property="og:description" content="Science classes for Grades 6 to 11 at The Future, Nawalapitiya and Vision Online School.">',
  '<meta property="og:url" content="' + classesUrl + '">',
  '<meta name="twitter:card" content="summary">',
  '<meta name="twitter:title" content="Science Classes | Grade 6 to 11">',
  '<meta name="twitter:description" content="Science classes for Grades 6 to 11.">'
].join("\n");
const classesStructuredData = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "Science Classes | Grade 6 to 11",
  url: classesUrl,
  description: "Science classes for Grades 6 to 11 at The Future, Nawalapitiya and Vision Online School."
};
const classesTemplate = template
  .replace("<!-- SEO_METADATA -->", classesMetadata)
  .replace("<!-- STRUCTURED_DATA -->", '<script type="application/ld+json">' + jsonForHtml(classesStructuredData) + '</script>');
const classesDir = path.join("public", "classes");
fs.mkdirSync(classesDir, { recursive: true });
fs.writeFileSync(path.join(classesDir, "index.html"), classesTemplate);
fs.writeFileSync("public/sitemap.xml", makeSitemap(allPosts).replace("</urlset>", "<url><loc>" + escapeHtml(classesUrl) + "</loc></url>\n</urlset>"));
fs.writeFileSync(
  "public/robots.txt",
  "User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: " + SITE_URL + "/sitemap.xml\n"
);

console.log(`DEEP DIVE NEXUS data.json generated; ${allPosts.length} shareable article pages plus the Classes page and sitemap entries created.`);
