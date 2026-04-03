import * as cheerio from "cheerio";

export function htmlToText(html: string): string {
  if (!html) return "";

  const $ = cheerio.load(html);

  // Remove non-content elements
  $("script, style, nav, header, footer, .hidden").remove();

  // Convert images to alt text
  $("img").each((_, el) => {
    const alt = $(el).attr("alt") || "image";
    $(el).replaceWith(`[Image: ${alt}]`);
  });

  // Convert links to text (url) format
  $("a").each((_, el) => {
    const href = $(el).attr("href");
    const text = $(el).text().trim();
    if (href && text) {
      $(el).replaceWith(`${text} (${href})`);
    }
  });

  // Convert headings to markdown
  for (let i = 1; i <= 6; i++) {
    $(`h${i}`).each((_, el) => {
      const text = $(el).text().trim();
      $(el).replaceWith(`\n${"#".repeat(i)} ${text}\n`);
    });
  }

  // Convert list items
  $("li").each((_, el) => {
    $(el).prepend("- ");
  });

  // Get text and collapse whitespace
  return $.text().replace(/\n{3,}/g, "\n\n").trim();
}
