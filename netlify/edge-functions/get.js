// /get: the download QR code's target. Sends each phone to its own store.
import site from "../../_data/site.js";

export default (request) => {
  const ua = request.headers.get("user-agent") || "";
  const to = /Android/i.test(ua)
    ? site.links.playStore
    : /iPhone|iPad|iPod/i.test(ua)
      ? site.links.appStore
      : new URL(site.links.download, request.url).href;
  return new Response(null, {
    status: 302,
    headers: { location: to, "cache-control": "no-store", vary: "user-agent" },
  });
};

export const config = { path: ["/get", "/get/"] };
