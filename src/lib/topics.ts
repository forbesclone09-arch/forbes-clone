/**
 * Helpers for normalizing, extracting, and storing article topics cleanly
 * without requiring a schema migration before authors can use them.
 */

export function normalizeTopics(items: unknown): string[] {
  const rawList: string[] = Array.isArray(items)
    ? items.map((v) => (typeof v === "string" ? v : ""))
    : typeof items === "string"
      ? items.split(",")
      : [];

  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of rawList) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }

  return result;
}

export function mergeTopics(existing: string[], input: string): string[] {
  return normalizeTopics([...existing, ...normalizeTopics(input)]);
}

export function stripTopicsBlock(body: unknown): any[] {
  if (!Array.isArray(body)) return [];
  return body.filter((block) => block?.type !== "topics");
}

export function extractTopicsFromArticle(body: unknown, explicitTopics?: unknown): string[] {
  const fromColumn = normalizeTopics(explicitTopics);
  if (fromColumn.length > 0) return fromColumn;

  if (!Array.isArray(body)) return [];
  const topicsBlock = body.find(
    (block) => block?.type === "topics" && Array.isArray(block?.items),
  );
  return topicsBlock ? normalizeTopics(topicsBlock.items) : [];
}

export function attachTopicsToBody(paragraphs: any[], topics: string[]): any[] {
  const clean = stripTopicsBlock(paragraphs);
  const normalized = normalizeTopics(topics);
  if (normalized.length === 0) return clean;
  return [...clean, { type: "topics", items: normalized }];
}
