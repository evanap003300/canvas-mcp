import { z } from "zod";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { canvasApi, fetchAllPages, getDownloadDir } from "../canvas-client.js";

interface CanvasFile {
  id: number;
  display_name: string;
  filename: string;
  size: number;
  "content-type": string;
  url: string;
  created_at: string;
  updated_at: string;
  folder_id: number;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function registerFileTools(server: McpServer) {
  server.tool(
    "list_course_files",
    "List files in a Canvas course, optionally filtered by folder or search term",
    {
      courseId: z.string().describe("Canvas course ID"),
      folderId: z
        .string()
        .optional()
        .describe("Optional folder ID to list files from"),
      searchTerm: z
        .string()
        .optional()
        .describe("Optional search term to filter files"),
    },
    async ({ courseId, folderId, searchTerm }) => {
      let path = folderId
        ? `/folders/${folderId}/files?per_page=100`
        : `/courses/${courseId}/files?per_page=100`;

      if (searchTerm) path += `&search_term=${encodeURIComponent(searchTerm)}`;

      const files = await fetchAllPages<CanvasFile>(path);

      if (files.length === 0) {
        return {
          content: [{ type: "text", text: "No files found." }],
        };
      }

      const lines = files.map(
        (f) =>
          `- [${f.id}] ${f.display_name} (${formatSize(f.size)}, ${f["content-type"]})`
      );

      return {
        content: [
          {
            type: "text",
            text: `Found ${files.length} files:\n\n${lines.join("\n")}`,
          },
        ],
      };
    }
  );

  server.tool(
    "download_file",
    "Download a specific file from Canvas to your local disk",
    {
      fileId: z.string().describe("Canvas file ID"),
      destinationDir: z
        .string()
        .optional()
        .describe(
          "Local directory to save to (defaults to CANVAS_DOWNLOAD_DIR)"
        ),
    },
    async ({ fileId, destinationDir }) => {
      const file = await canvasApi<CanvasFile>(`/files/${fileId}`);
      const downloadUrl = file.url;

      const res = await fetch(downloadUrl);
      if (!res.ok) {
        throw new Error(`Failed to download file: ${res.status}`);
      }

      const buf = Buffer.from(await res.arrayBuffer());
      const dir = destinationDir || getDownloadDir();
      mkdirSync(dir, { recursive: true });

      const filePath = join(dir, file.display_name);
      writeFileSync(filePath, buf);

      return {
        content: [
          {
            type: "text",
            text: `Downloaded "${file.display_name}" (${formatSize(file.size)}) to ${filePath}`,
          },
        ],
      };
    }
  );
}
