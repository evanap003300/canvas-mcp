import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { fetchAllPages } from "../canvas-client.js";

interface CanvasCourse {
  id: number;
  name: string;
  course_code: string;
  enrollment_term_id?: number;
  workflow_state?: string;
}

export function registerCourseTools(server: McpServer) {
  server.tool(
    "list_courses",
    "List all Canvas courses you are enrolled in as a student",
    {},
    async () => {
      const courses = await fetchAllPages<CanvasCourse>(
        "/courses?per_page=100&enrollment_type=student"
      );

      const activeCourses = courses.filter((c) => c.name);

      if (activeCourses.length === 0) {
        return {
          content: [{ type: "text", text: "No courses found." }],
        };
      }

      const lines = activeCourses.map(
        (c) => `- [${c.id}] ${c.name} (${c.course_code})`
      );

      return {
        content: [
          {
            type: "text",
            text: `Found ${activeCourses.length} courses:\n\n${lines.join("\n")}`,
          },
        ],
      };
    }
  );
}
