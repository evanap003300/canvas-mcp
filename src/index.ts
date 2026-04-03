import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerCourseTools } from "./tools/courses.js";
import { registerModuleTools } from "./tools/modules.js";
import { registerPageTools } from "./tools/pages.js";
import { registerFileTools } from "./tools/files.js";
import { registerAssignmentTools } from "./tools/assignments.js";
import { registerSyllabusTools } from "./tools/syllabus.js";
import { registerAnnouncementTools } from "./tools/announcements.js";
import { registerGradeTools } from "./tools/grades.js";
import { registerExportTools } from "./tools/export.js";

const server = new McpServer({
  name: "canvas-lms",
  version: "1.0.0",
});

registerCourseTools(server);
registerModuleTools(server);
registerPageTools(server);
registerFileTools(server);
registerAssignmentTools(server);
registerSyllabusTools(server);
registerAnnouncementTools(server);
registerGradeTools(server);
registerExportTools(server);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("Canvas LMS MCP Server running on stdio");
