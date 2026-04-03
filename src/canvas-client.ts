const CANVAS_DOMAIN = process.env.CANVAS_DOMAIN;
const CANVAS_ACCESS_TOKEN = process.env.CANVAS_ACCESS_TOKEN;

if (!CANVAS_DOMAIN || !CANVAS_ACCESS_TOKEN) {
  console.error(
    "Missing required environment variables: CANVAS_DOMAIN, CANVAS_ACCESS_TOKEN"
  );
  process.exit(1);
}

const baseUrl = `https://${CANVAS_DOMAIN}/api/v1`;

export async function canvasApiFetch(
  path: string,
  init?: RequestInit
): Promise<Response> {
  const url = path.startsWith("http") ? path : `${baseUrl}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${CANVAS_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  // Rate limit awareness
  const remaining = res.headers.get("X-Rate-Limit-Remaining");
  if (remaining && parseFloat(remaining) < 50) {
    await new Promise((r) => setTimeout(r, 500));
  }

  if (!res.ok) {
    const body = await res.text();
    if (res.status === 401) {
      throw new Error(
        "Canvas authentication failed. Verify your CANVAS_ACCESS_TOKEN is valid and not expired."
      );
    }
    throw new Error(`Canvas API ${res.status} ${path}: ${body}`);
  }

  return res;
}

export async function canvasApi<T = unknown>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const res = await canvasApiFetch(path, init);
  return res.json() as Promise<T>;
}

function parseLinkHeader(linkHeader: string | null): { next?: string } {
  if (!linkHeader) return {};
  const links: { next?: string } = {};
  for (const part of linkHeader.split(",")) {
    const match = part.match(/<([^>]+)>;\s*rel="([^"]+)"/);
    if (match && match[2] === "next") {
      links.next = match[1];
    }
  }
  return links;
}

export async function fetchAllPages<T>(
  path: string,
  maxPages = 20
): Promise<T[]> {
  const allItems: T[] = [];
  let nextUrl: string | undefined = path.startsWith("http")
    ? path
    : `${baseUrl}${path}`;
  let pageCount = 0;

  while (nextUrl && pageCount < maxPages) {
    const res = await canvasApiFetch(nextUrl);
    const items = (await res.json()) as T[];
    allItems.push(...items);
    const links = parseLinkHeader(res.headers.get("Link"));
    nextUrl = links.next;
    pageCount++;
  }

  return allItems;
}

export function getDownloadDir(): string {
  return process.env.CANVAS_DOWNLOAD_DIR || "./downloads";
}
