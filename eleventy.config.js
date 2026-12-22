// Eleventy builds the site into dist/. Legacy .html pages pass through
// untemplated (byte-identical); new/migrated pages are .njk using the
// layouts + components in _includes/. Every URL keeps its current path.
import { rmSync } from "node:fs";
import { icons } from "lucide";
import site from "./_data/site.js";

export default function (eleventyConfig) {
  // {% icon "gift-card" %} or {{ name | icon | safe }} → inline Lucide SVG at
  // build time, no client JS. The filter works inside imported macros.
  const icon = (name) => {
    const node = icons[name.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase())];
    if (!node) throw new Error(`Unknown Lucide icon "${name}"`);
    const shapes = node.map(([tag, attrs]) =>
      `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`,
    ).join("");
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes}</svg>`;
  };
  eleventyConfig.addShortcode("icon", icon);
  eleventyConfig.addFilter("icon", icon);

  // Dates from front matter (YAML Date or "2026-12-19"), shown in UTC.
  const toDate = (d) => (d instanceof Date ? d : new Date(d));
  eleventyConfig.addFilter("isoDate", (d) => toDate(d).toISOString().slice(0, 10));
  eleventyConfig.addFilter("longDate", (d) =>
    toDate(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }),
  );

  // Macros in imported files don't see page data; make `site` global for them.
  eleventyConfig.addNunjucksGlobal("site", site);

  eleventyConfig.addGlobalData("permalink", () => (data) =>
    `${data.page.filePathStem}.${data.page.outputFileExtension}`,
  );

  for (const p of [
    "favicon.png", "robots.txt", "sitemap.xml", "llms.txt", "llms-full.txt",
    "BingSiteAuth.xml", ".well-known", "public", "src",
    "{pages,learn}/**/*.{css,js,png,PNG,svg,webp,pdf,json,ttf,ico,webmanifest}",
  ]) eleventyConfig.addPassthroughCopy(p);

  for (const p of [
    "docs/**", "scripts/**", "netlify/**", "functions/**", "clone-workspace/**",
    "pages/blog/template/**", "**/README.md", "AGENTS.md", "CLAUDE.md", "SECURITY.md",
  ]) eleventyConfig.ignores.add(p);

  // Design kit is a local reference: visible under --serve, never deployed.
  // (ELEVENTY_RUN_MODE is set only after this config loads, so check argv.)
  if (!process.argv.includes("--serve")) eleventyConfig.ignores.add("pages/design-kit/**");

  // Blog authoring template is source-only; never ship it.
  eleventyConfig.on("eleventy.after", () =>
    rmSync("dist/pages/blog/template", { recursive: true, force: true }),
  );

  eleventyConfig.setServerOptions({ watch: ["dist/src/**/*.{css,js}"] });

  return {
    dir: { input: ".", output: "dist", includes: "_includes", data: "_data" },
    templateFormats: ["html", "njk"],
    htmlTemplateEngine: false,
  };
}
