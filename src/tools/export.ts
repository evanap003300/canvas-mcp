import { z } from "zod";
import { mkdirSync } from "fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { canvasApi, canvasApiFetch, getDownloadDir } from "../canvas-client.js";
import AdmZip from "adm-zip";

interface ContentExport {
  id: number;
  progress_url: string;
  workflow_state: string;
  attachment?: { url: string };
}

interface ExportProgress {
  workflow_state: string;
  completion: number;
  message?: string;
}

export function registerExportTools(server: McpServer) {
  server.tool(
    "export_course_content",
    "Export and download an entire Canvas course as a ZIP file, then extract it locally. This can take 30-60 seconds.",
    {
      courseId: z.string().describe("Canvas course ID"),
      courseName: z
        .string()
        .optional()
        .describe("Friendly name for the output folder"),
    },
    async ({ courseId, courseName }) => {
      // Step 1: Initiate content export
      console.error(`Starting content export for course ${courseId}...`);
      const exportData = await canvasApi<ContentExport>(
        `/courses/${courseId}/content_exports`,
        {
          method: "POST",
          body: JSON.stringify({ export_type: "zip" }),
        }
      );

      // Step 2: Poll progress
      console.error(`Export created (ID: ${exportData.id}), polling progress...`);
      let state: ExportProgress;
      do {
        await new Promise((r) => setTimeout(r, 2000));
        const res = await canvasApiFetch(exportData.progress_url);
        state = (await res.json()) as ExportProgress;
        console.error(
          `Progress: ${state.workflow_state} ${state.completion}%`
        );
      } while (
        state.workflow_state !== "completed" &&
        state.workflow_state !== "failed"
      );

      if (state.workflow_state === "failed") {
        throw new Error(`Export failed: ${state.message || "unknown error"}`);
      }

      // Step 3: Get download URL
      const exportResult = await canvasApi<ContentExport>(
        `/courses/${courseId}/content_exports/${exportData.id}`
      );

      if (!exportResult.attachment?.url) {
        throw new Error("Export completed but no download URL found");
      }

      // Step 4: Download ZIP
      console.error("Downloading ZIP...");
      const zipRes = await fetch(exportResult.attachment.url);
      if (!zipRes.ok) {
        throw new Error(`Failed to download ZIP: ${zipRes.status}`);
      }
      const buf = Buffer.from(await zipRes.arrayBuffer());

      // Step 5: Extract
      const folderName = (courseName || `course_${courseId}`).replace(
        /[^a-zA-Z0-9._\- ]/g,
        "_"
      );
      const destDir = `${getDownloadDir()}/${folderName}`;
      mkdirSync(destDir, { recursive: true });

      console.error(`Extracting to ${destDir}...`);
      const zip = new AdmZip(buf);
      zip.extractAllTo(destDir, true);

      const entries = zip.getEntries();

      return {
        content: [
          {
            type: "text",
            text: `Exported course to ${destDir}\n${entries.length} files extracted.`,
          },
        ],
      };
    }
  );
}
