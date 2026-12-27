import { FamilyTreeState, Person } from '../types';

export function getChildren(
  people: Record<string, Person>,
  parentId: string,
  includeChildDeath = true
): Person[] {
  return Object.values(people)
    .filter((p) => p.parentId === parentId)
    .filter((p) => includeChildDeath || p.status !== 'child_death')
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export function getAncestors(people: Record<string, Person>, personId: string): Person[] {
  const path: Person[] = [];
  let cur = people[personId];
  const guard = new Set<string>();
  while (cur && !guard.has(cur.id)) {
    guard.add(cur.id);
    path.unshift(cur);
    cur = cur.parentId ? people[cur.parentId] : (undefined as unknown as Person);
  }
  return path;
}

export function getDescendantCount(
  people: Record<string, Person>,
  personId: string,
  includeChildDeath = true
): number {
  let count = 0;
  const children = getChildren(people, personId, includeChildDeath);
  for (const child of children) {
    count += 1 + getDescendantCount(people, child.id, includeChildDeath);
  }
  return count;
}

export function getAllDescendantIds(
  people: Record<string, Person>,
  personId: string
): Set<string> {
  const ids = new Set<string>();
  const stack = [personId];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const p of Object.values(people)) {
      if (p.parentId === cur && !ids.has(p.id)) {
        ids.add(p.id);
        stack.push(p.id);
      }
    }
  }
  return ids;
}

export function getSiblings(
  people: Record<string, Person>,
  personId: string,
  includeChildDeath = true
): Person[] {
  const p = people[personId];
  if (!p || !p.parentId) return [];
  return getChildren(people, p.parentId, includeChildDeath).filter((s) => s.id !== personId);
}

/** Recomputes dotted codes (1, 1.1, 1.1.2, etc.) from parentId + order cleanly */
export function recomputeCodes(
  people: Record<string, Person>,
  rootId: string
): Record<string, Person> {
  const next: Record<string, Person> = {};
  for (const [id, p] of Object.entries(people)) {
    next[id] = { ...p };
  }
  if (next[rootId]) {
    next[rootId].code = 'root';
    next[rootId].parentId = null;
  }

  const walk = (parentId: string, prefix: string) => {
    const kids = Object.values(next)
      .filter((p) => p.parentId === parentId)
      .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
    kids.forEach((kid, idx) => {
      const num = idx + 1;
      const code = prefix ? `${prefix}.${num}` : `${num}`;
      next[kid.id] = { ...next[kid.id], order: num, code };
      walk(kid.id, code);
    });
  };

  walk(rootId, '');
  return next;
}

export function findPersonByCode(
  people: Record<string, Person>,
  code: string
): Person | undefined {
  const clean = code.trim().replace(/\.$/, '');
  if (!clean || clean === '0' || clean.toLowerCase() === 'root') {
    return Object.values(people).find((p) => p.parentId === null);
  }
  return Object.values(people).find((p) => p.code === clean);
}

export function getGenerationDepth(people: Record<string, Person>, personId: string): number {
  let depth = 0;
  let cur = people[personId];
  const guard = new Set<string>();
  while (cur && cur.parentId && !guard.has(cur.id)) {
    guard.add(cur.id);
    depth += 1;
    cur = people[cur.parentId];
  }
  return depth;
}

export function getTreeStats(state: FamilyTreeState) {
  const list = Object.values(state.people);
  const members = list.filter((p) => p.id !== state.rootId);
  const livingCount = members.filter((p) => p.status !== 'child_death').length;
  let maxDepth = 0;
  for (const m of members) {
    maxDepth = Math.max(maxDepth, getGenerationDepth(state.people, m.id));
  }
  return {
    totalWithRoot: list.length,
    descendants: members.length,
    livingDescendants: livingCount,
    generations: maxDepth + 1,
    branches: getChildren(state.people, state.rootId, state.meta.showChildDeath).length,
  };
}

export function formatDisplayName(p: Person, showSpouse = true): string {
  if (showSpouse && p.spouse) {
    return `${p.name} / ${p.spouse}`;
  }
  return p.name;
}

/** Exports the tree to the exact dotted outline format from Image 1 */
export function exportToOutlineText(state: FamilyTreeState): string {
  const lines: string[] = [];
  lines.push(`${state.meta.title} | ${state.meta.subtitle}`);
  lines.push('');

  const walk = (parentId: string) => {
    const kids = getChildren(state.people, parentId, true);
    for (const k of kids) {
      const spousePart = k.spouse ? ` / ${k.spouse}` : '';
      lines.push(`${k.code} ${k.name}${spousePart}`);
    }
    for (const k of kids) {
      walk(k.id);
    }
  };

  // Emit generation-by-generation for top, then depth-first per branch (super readable)
  const top = getChildren(state.people, state.rootId, true);
  for (const t of top) {
    lines.push(`${t.code} ${t.name}${t.spouse ? ` / ${t.spouse}` : ''}`);
  }
  for (const t of top) {
    const kids = getChildren(state.people, t.id, true);
    if (kids.length > 0) {
      lines.push('');
      walk(t.id);
    }
  }
  return lines.join('\n');
}

export interface ParsedOutlineItem {
  code: string;
  name: string;
  spouse?: string;
}

/** Parses pasted numbered list like Image 1 ("1.1.2 మార్ని తాతయ్య / సత్తెమ్మ") */
export function parseOutlineText(raw: string): ParsedOutlineItem[] {
  const results: ParsedOutlineItem[] = [];
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    // Match leading dotted number like "1.", "1.1", "1.1.2.", "2-3" (typo tolerant)
    const match = trimmed.match(/^(\d+(?:[.\-]\d+)*)[.)\s:\-]+\s*(.+)$/);
    if (!match) continue;
    const code = match[1].replace(/-/g, '.');
    const rest = match[2].trim();
    if (!rest) continue;
    const [namePart, spousePart] = rest.split('/').map((s) => s.trim());
    if (!namePart) continue;
    results.push({
      code,
      name: namePart,
      spouse: spousePart || undefined,
    });
  }
  return results;
}

export function generatePersonId(): string {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
