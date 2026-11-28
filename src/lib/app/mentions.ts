export interface MentionCandidate {
  id: number;
  name: string;
  email?: string;
  role?: string;
}

function normalizeToken(str: string): string {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Extracts mentioned user IDs from rich-text HTML or plain text.
 * Checks explicit `data-mention-id` attributes first, then `@name` / `@firstName` / `@emailPrefix`.
 */
export function extractMentionedUserIds(
  rawInput: string,
  candidates: MentionCandidate[]
): number[] {
  if (!rawInput || !candidates.length) return [];

  const candidateIds = new Set(candidates.map((c) => Number(c.id)));
  const found = new Set<number>();

  // 1. Explicit data-mention-id attributes from autocomplete pills
  const attrRe = /\bdata-mention-id\s*=\s*(?:"(\d+)"|'(\d+)')/gi;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(rawInput)) !== null) {
    const id = Number(m[1] ?? m[2]);
    if (candidateIds.has(id)) {
      found.add(id);
    }
  }

  // 2. Plain text @mention fallback matching
  const plain = normalizeToken(rawInput.replace(/<[^>]+>/g, " "));
  if (!plain.includes("@")) {
    return Array.from(found);
  }

  for (const c of candidates) {
    const cid = Number(c.id);
    if (found.has(cid)) continue;

    const fullName = normalizeToken(c.name);
    if (fullName && new RegExp(`(^|[\\s(])@${fullName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[\\s,.;:!?)]|$)`).test(plain)) {
      found.add(cid);
      continue;
    }

    const firstName = fullName.split(/\s+/)[0] || "";
    if (firstName.length >= 3) {
      const sameFirstCount = candidates.filter(
        (other) => normalizeToken(other.name).split(/\s+/)[0] === firstName
      ).length;
      if (
        sameFirstCount === 1 &&
        new RegExp(`(^|[\\s(])@${firstName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[\\s,.;:!?)]|$)`).test(plain)
      ) {
        found.add(cid);
        continue;
      }
    }

    const emailPrefix = normalizeToken(String(c.email || "").split("@")[0] || "");
    if (
      emailPrefix.length >= 3 &&
      new RegExp(`(^|[\\s(])@${emailPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[\\s,.;:!?)]|$)`).test(plain)
    ) {
      found.add(cid);
    }
  }

  return Array.from(found);
}
