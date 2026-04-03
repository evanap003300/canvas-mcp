import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { canvasApi, fetchAllPages } from "../canvas-client.js";
import { htmlToText } from "../html-to-text.js";

interface CanvasAssignment {
  id: number;
  name: string;
  description?: string;
  due_at: string | null;
  points_possible: number | null;
  submission_types: string[];
  html_url: string;
  allowed_attempts: number;
  submission?: {
    workflow_state: string;
    score: number | null;
    grade: string | null;
    submitted_at: string | null;
  };
}

export function registerAssignmentTools(server: McpServer) {
  server.tool(
    "get_assignments",
    "List assignments for a Canvas course, optionally filtered by status",
    {
      courseId: z.string().describe("Canvas course ID"),
      bucket: z
        .enum([
          "past",
          "overdue",
          "undated",
          "ungraded",
          "unsubmitted",
          "upcoming",
          "future",
        ])
        .optional()
        .describe("Filter assignments by status"),
    },
    async ({ courseId, bucket }) => {
      let path = `/courses/${courseId}/assignments?per_page=100&order_by=due_at`;
      if (bucket) path += `&bucket=${bucket}`;

      const assignments = await fetchAllPages<CanvasAssignment>(path);

      if (assignments.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: "No assignments found.",
            },
          ],
        };
      }

      const lines = assignments.map((a) => {
        const due = a.due_at
          ? new Date(a.due_at).toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })
          : "No due date";
        const pts = a.points_possible != null ? `${a.points_possible} pts` : "";
        return `- [${a.id}] ${a.name}\n  Due: ${due} | ${pts} | Types: ${a.submission_types.join(", ")}`;
      });

      return {
        content: [
          {
            type: "text",
            text: `Found ${assignments.length} assignments:\n\n${lines.join("\n\n")}`,
          },
        ],
      };
    }
  );

  server.tool(
    "get_assignment_details",
    "Get full details of a specific assignment including its description and your submission status",
    {
      courseId: z.string().describe("Canvas course ID"),
      assignmentId: z.string().describe("Canvas assignment ID"),
    },
    async ({ courseId, assignmentId }) => {
      const a = await canvasApi<CanvasAssignment>(
        `/courses/${courseId}/assignments/${assignmentId}?include[]=submission`
      );

      const description = htmlToText(a.description || "");
      const due = a.due_at ? new Date(a.due_at).toLocaleString() : "No due date";

      let submissionInfo = "No submission yet";
      if (a.submission) {
        const s = a.submission;
        submissionInfo = `Status: ${s.workflow_state}`;
        if (s.score != null) submissionInfo += ` | Score: ${s.score}/${a.points_possible}`;
        if (s.grade) submissionInfo += ` | Grade: ${s.grade}`;
        if (s.submitted_at)
          submissionInfo += ` | Submitted: ${new Date(s.submitted_at).toLocaleString()}`;
      }

      return {
        content: [
          {
            type: "text",
            text: [
              `# ${a.name}`,
              `Due: ${due}`,
              `Points: ${a.points_possible ?? "N/A"}`,
              `Submission types: ${a.submission_types.join(", ")}`,
              `Allowed attempts: ${a.allowed_attempts === -1 ? "Unlimited" : a.allowed_attempts}`,
              `URL: ${a.html_url}`,
              `\n## Submission\n${submissionInfo}`,
              `\n## Description\n${description || "(no description)"}`,
            ].join("\n"),
          },
        ],
      };
    }
  );
}
