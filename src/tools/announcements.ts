import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { canvasApi } from "../canvas-client.js";
import { htmlToText } from "../html-to-text.js";

interface CanvasAnnouncement {
  id: number;
  title: string;
  message: string;
  posted_at: string;
  author?: { display_name: string };
}

export function registerAnnouncementTools(server: McpServer) {
  server.tool(
    "get_announcements",
    "Get recent announcements for a Canvas course",
    {
      courseId: z.string().describe("Canvas course ID"),
      limit: z
        .number()
        .optional()
        .default(10)
        .describe("Number of announcements to fetch (default 10)"),
    },
    async ({ courseId, limit }) => {
      const announcements = await canvasApi<CanvasAnnouncement[]>(
        `/courses/${courseId}/discussion_topics?only_announcements=true&per_page=${limit}&order_by=recent_activity`
      );

      if (announcements.length === 0) {
        return {
          content: [
            { type: "text", text: "No announcements found for this course." },
          ],
        };
      }

      const entries = announcements.map((a) => {
        const date = new Date(a.posted_at).toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        });
        const author = a.author?.display_name || "Unknown";
        const body = htmlToText(a.message);
        return `## ${a.title}\nPosted: ${date} by ${author}\n\n${body}`;
      });

      return {
        content: [
          {
            type: "text",
            text: `${announcements.length} announcements:\n\n${entries.join("\n\n---\n\n")}`,
          },
        ],
      };
    }
  );
}
