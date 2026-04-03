import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { canvasApi, fetchAllPages } from "../canvas-client.js";
import { htmlToText } from "../html-to-text.js";

interface CanvasPage {
  url: string;
  title: string;
  body?: string;
  updated_at: string;
  html_url?: string;
}

export function registerPageTools(server: McpServer) {
  server.tool(
    "get_page_content",
    "Read the content of a Canvas course page. Returns the page text converted from HTML.",
    {
      courseId: z.string().describe("Canvas course ID"),
      pageId: z
        .string()
        .describe("Page URL slug (e.g. 'syllabus-page') or numeric ID"),
    },
    async ({ courseId, pageId }) => {
      const page = await canvasApi<CanvasPage>(
        `/courses/${courseId}/pages/${pageId}`
      );

      const bodyText = htmlToText(page.body || "");

      return {
        content: [
          {
            type: "text",
            text: `# ${page.title}\nUpdated: ${page.updated_at}\n\n${bodyText || "(empty page)"}`,
          },
        ],
      };
    }
  );

  server.tool(
    "search_course_content",
    "Search across all pages in a course for a given term. This fetches all pages so use sparingly.",
    {
      courseId: z.string().describe("Canvas course ID"),
      query: z.string().describe("Search term to find in course pages"),
    },
    async ({ courseId, query }) => {
      const pages = await fetchAllPages<CanvasPage>(
        `/courses/${courseId}/pages?per_page=100&include[]=body`
      );

      const queryLower = query.toLowerCase();
      const matches: { title: string; url: string; snippet: string }[] = [];

      for (const page of pages) {
        const text = htmlToText(page.body || "");
        const titleMatch = page.title.toLowerCase().includes(queryLower);
        const bodyIndex = text.toLowerCase().indexOf(queryLower);

        if (titleMatch || bodyIndex !== -1) {
          let snippet = "";
          if (bodyIndex !== -1) {
            const start = Math.max(0, bodyIndex - 50);
            const end = Math.min(text.length, bodyIndex + query.length + 50);
            snippet = "..." + text.slice(start, end) + "...";
          }
          matches.push({ title: page.title, url: page.url, snippet });
          if (matches.length >= 10) break;
        }
      }

      if (matches.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: `No results found for "${query}" across ${pages.length} pages.`,
            },
          ],
        };
      }

      const lines = matches.map((m) => {
        let text = `- **${m.title}** (slug: ${m.url})`;
        if (m.snippet) text += `\n  ${m.snippet}`;
        return text;
      });

      return {
        content: [
          {
            type: "text",
            text: `Found ${matches.length} matches for "${query}":\n\n${lines.join("\n\n")}`,
          },
        ],
      };
    }
  );
}
