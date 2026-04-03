import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { canvasApi } from "../canvas-client.js";
import { htmlToText } from "../html-to-text.js";

interface CanvasCourseWithSyllabus {
  id: number;
  name: string;
  syllabus_body: string | null;
}

export function registerSyllabusTools(server: McpServer) {
  server.tool(
    "get_syllabus",
    "Get the syllabus for a Canvas course",
    { courseId: z.string().describe("Canvas course ID") },
    async ({ courseId }) => {
      const course = await canvasApi<CanvasCourseWithSyllabus>(
        `/courses/${courseId}?include[]=syllabus_body`
      );

      if (!course.syllabus_body) {
        return {
          content: [
            {
              type: "text",
              text: `No syllabus available for "${course.name}".`,
            },
          ],
        };
      }

      const syllabusText = htmlToText(course.syllabus_body);

      return {
        content: [
          {
            type: "text",
            text: `# Syllabus: ${course.name}\n\n${syllabusText}`,
          },
        ],
      };
    }
  );
}
