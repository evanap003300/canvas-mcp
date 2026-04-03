import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { fetchAllPages } from "../canvas-client.js";

interface CanvasSubmission {
  assignment_id: number;
  score: number | null;
  grade: string | null;
  workflow_state: string;
  submitted_at: string | null;
  graded_at: string | null;
  late: boolean;
  missing: boolean;
  assignment?: {
    id: number;
    name: string;
    points_possible: number | null;
  };
}

export function registerGradeTools(server: McpServer) {
  server.tool(
    "get_grades",
    "Get your grades and submissions for a Canvas course",
    { courseId: z.string().describe("Canvas course ID") },
    async ({ courseId }) => {
      const submissions = await fetchAllPages<CanvasSubmission>(
        `/courses/${courseId}/students/submissions?student_ids[]=self&per_page=100&include[]=assignment`
      );

      const graded = submissions.filter(
        (s) =>
          s.assignment &&
          (s.workflow_state === "graded" || s.workflow_state === "submitted")
      );

      if (graded.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: "No graded submissions found for this course.",
            },
          ],
        };
      }

      let totalScore = 0;
      let totalPossible = 0;

      const lines = graded.map((s) => {
        const name = s.assignment?.name || `Assignment ${s.assignment_id}`;
        const pts = s.assignment?.points_possible;
        let scoreText = "Not graded";

        if (s.score != null && pts != null) {
          scoreText = `${s.score}/${pts} (${((s.score / pts) * 100).toFixed(1)}%)`;
          totalScore += s.score;
          totalPossible += pts;
        } else if (s.grade) {
          scoreText = s.grade;
        }

        let flags = "";
        if (s.late) flags += " [LATE]";
        if (s.missing) flags += " [MISSING]";

        return `- ${name}: ${scoreText}${flags}`;
      });

      let summary = `${graded.length} graded submissions:\n\n`;
      if (totalPossible > 0) {
        const pct = ((totalScore / totalPossible) * 100).toFixed(1);
        summary += `Overall: ${totalScore}/${totalPossible} (${pct}%)\n\n`;
      }

      return {
        content: [
          {
            type: "text",
            text: summary + lines.join("\n"),
          },
        ],
      };
    }
  );
}
