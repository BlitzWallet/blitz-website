HOW TO CONTRIBUTE

Adding a post:

1. Copy `template/` to `pages/blog/<your-slug>/` (delete the copied `style.css`).
2. Edit `index.njk`: fill in the front matter and write the body as plain HTML. It uses `_includes/layouts/article.njk`, so the header, footer, meta tags and structured data are automatic. Add `updated: YYYY-MM-DD` when you revise a post, and `ogImage`, `ogTitle` or `ogDescription` if the share card differs.
3. Add an entry to `blogContentList.js`, newest first. The blog index and sitemap are built from it. `searchName` is the folder name, `time` is in milliseconds, and `type` is "Release", "Learn" or "Podcast".
4. Run `npm run serve` and check `/pages/blog/<your-slug>/` and `/pages/blog/`.

Keep the title, lead, author, date and read time in the post's front matter in step with its `blogContentList.js` entry.
