// Eleventy builds the site into dist/. Legacy .html pages pass through
// untemplated (byte-identical); new/migrated pages are .njk using the
// layouts + components in _includes/. Every URL keeps its current path.
import { rmSync } from "node:fs";
import { icons } from "lucide";

export default function (eleventyConfig) {
  // {% icon "gift-card" %} → inline Lucide SVG at build time, no client JS.
  eleventyConfig.addShortcode("icon", (name) => {
    const node = icons[name.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase())];
    if (!node) throw new Error(`Unknown Lucide icon "${name}"`);
    const shapes = node.map(([tag, attrs]) =>
      `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`,
    ).join("");
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes}</svg>`;
  });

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
