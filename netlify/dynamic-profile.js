import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The page is pages/profile/index.njk, built by Eleventy (so it has the site's
// real header and footer) and shipped with this function via netlify.toml.
const TEMPLATE = join(process.cwd(), "dist/profile-template.html");

// The username comes straight from the URL, so it is escaped before it lands
// in markup.
function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export async function handler(event, context) {
  const path = (event.path || "").replace(/\/+$/, "");
  let username = path.split("/").pop() || "";
  try {
    username = decodeURIComponent(username);
  } catch (e) {
    // Keep raw username if decode fails.
  }
  const values = {
    __NAME__: escapeHtml(username),
    __INITIAL__: escapeHtml(username.charAt(0)),
    __URL__: `https://blitzwalletapp.com/u/${encodeURIComponent(username)}`,
  };
  const template = await readFile(TEMPLATE, "utf8");

  return {
    statusCode: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
    },
    // One pass, so a username containing a placeholder is not expanded again.
    body: template.replace(/__(NAME|INITIAL|URL)__/g, (key) => values[key]),
  };
}
