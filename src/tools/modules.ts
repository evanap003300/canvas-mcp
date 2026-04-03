import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { fetchAllPages } from "../canvas-client.js";

interface CanvasModuleItem {
  id: number;
  title: string;
  type: string;
  content_id?: number;
  html_url?: string;
  page_url?: string;
  completion_requirement?: { type: string; completed: boolean };
}

interface CanvasModule {
  id: number;
  name: string;
  position: number;
  state?: string;
  items_count: number;
  items?: CanvasModuleItem[];
}

export function registerModuleTools(server: McpServer) {
  server.tool(
    "get_course_modules",
    "Get the module structure for a Canvas course. Modules organize course content into sections.",
    { courseId: z.string().describe("Canvas course ID") },
    async ({ courseId }) => {
      const modules = await fetchAllPages<CanvasModule>(
        `/courses/${courseId}/modules?per_page=100&include[]=items`
      );

      if (modules.length === 0) {
        return {
          content: [
            { type: "text", text: "No modules found for this course." },
          ],
        };
      }

      const lines = modules.map((m) => {
        let text = `## ${m.name} (ID: ${m.id})\nItems: ${m.items_count}`;
        if (m.items && m.items.length > 0) {
          const itemLines = m.items.map(
            (item) => `  - [${item.type}] ${item.title} (ID: ${item.id})`
          );
          text += "\n" + itemLines.join("\n");
        }
        return text;
      });

      return {
        content: [
          {
            type: "text",
            text: `Found ${modules.length} modules:\n\n${lines.join("\n\n")}`,
          },
        ],
      };
    }
  );

  server.tool(
    "get_module_items",
    "Get all items within a specific course module",
    {
      courseId: z.string().describe("Canvas course ID"),
      moduleId: z.string().describe("Canvas module ID"),
    },
    async ({ courseId, moduleId }) => {
      const items = await fetchAllPages<CanvasModuleItem>(
        `/courses/${courseId}/modules/${moduleId}/items?per_page=100&include[]=content_details`
      );

      if (items.length === 0) {
        return {
          content: [
            { type: "text", text: "No items found in this module." },
          ],
        };
      }

      const lines = items.map((item) => {
        let text = `- [${item.type}] ${item.title} (ID: ${item.id})`;
        if (item.page_url) text += `\n  Page slug: ${item.page_url}`;
        if (item.html_url) text += `\n  URL: ${item.html_url}`;
        if (item.content_id) text += `\n  Content ID: ${item.content_id}`;
        if (item.completion_requirement) {
          text += `\n  Completion: ${item.completion_requirement.type} (${item.completion_requirement.completed ? "done" : "not done"})`;
        }
        return text;
      });

      return {
        content: [
          {
            type: "text",
            text: `Found ${items.length} items:\n\n${lines.join("\n\n")}`,
          },
        ],
      };
    }
  );
}
