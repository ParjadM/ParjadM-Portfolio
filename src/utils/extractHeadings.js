/** Slugify a heading for anchor links. */
export function slugifyHeading(text) {
  return String(text ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80) || 'section';
}

/** Index the headings Markdown actually rendered so every contents link has a target. */
export function indexArticleHeadings(container) {
  const used = new Set();
  return Array.from(container.querySelectorAll('h2, h3'), heading => {
    const text = heading.textContent.trim();
    const base = slugifyHeading(text);
    let id = base;
    let suffix = 2;
    while (used.has(id)) id = `${base}-${suffix++}`;
    used.add(id);
    heading.id = id;
    heading.tabIndex = -1;
    return { level: Number(heading.tagName.slice(1)), text, id };
  });
}
