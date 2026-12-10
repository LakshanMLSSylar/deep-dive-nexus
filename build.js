// Build the JSON data consumed by the DEEP DIVE NEXUS public website.
const fs = require("fs");
const path = require("path");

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

fs.mkdirSync("public", { recursive: true });
fs.writeFileSync(
  "public/data.json",
  JSON.stringify({
    posts: read("content/posts"),
    videos: read("content/videos")
  }, null, 2)
);

console.log("DEEP DIVE NEXUS data.json generated.");
