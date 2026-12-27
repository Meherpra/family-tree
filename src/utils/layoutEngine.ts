import { FamilyTreeState, LayoutEdge, LayoutNode, Person, TreeLayout, ViewMode } from '../types';
import { getChildren, getDescendantCount } from './treeUtils';

const H_GAP = 16;
const V_GAP = 48;
const BRANCH_GAP = 30;
const BANNER_W = 540;
const BANNER_H = 142;
const PADDING_X = 64;
const PADDING_TOP = 32;
const PADDING_BOTTOM = 72;

/**
 * Counts visual glyph units for Telugu/Latin text.
 * Telugu combining vowel signs (matras) & virama don't consume full character width,
 * so measuring base units prevents cramped cards when names or spouses are long.
 */
function measureVisualUnits(text: string): number {
  let units = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    // Telugu combining vowel signs / virama / anusvara: U+0C3E..U+0C4D, U+0C01..U+0C03
    if (code >= 0x0c3e && code <= 0x0c4d) {
      units += 0.28;
    } else if (code === 0x20 || ch === '/' || ch === '.') {
      units += 0.5;
    } else if (code >= 0x0c00 && code <= 0x0c7f) {
      units += 1.08;
    } else {
      units += 0.78;
    }
  }
  return units;
}

function estimateNodeSize(person: Person, depth: number): { width: number; height: number } {
  const full = person.spouse
    ? `${person.code}. ${person.name} / ${person.spouse}`
    : `${person.code}. ${person.name}`;
  const units = measureVisualUnits(full);

  if (depth === 1) {
    const width = Math.min(242, Math.max(138, Math.round(units * 7.8 + 30)));
    const estLines = Math.max(1, Math.ceil((units * 7.6) / Math.max(width - 24, 60)));
    const height = estLines >= 3 ? 68 : estLines === 2 ? 56 : 50;
    return { width, height };
  }

  const width = Math.min(182, Math.max(106, Math.round(units * 6.8 + 24)));
  const estLines = Math.max(1, Math.ceil((units * 6.6) / Math.max(width - 20, 52)));
  const height = estLines >= 4 ? 76 : estLines === 3 ? 66 : estLines === 2 ? 54 : 46;
  return { width, height };
}

interface SubtreeMeasure {
  person: Person;
  width: number;
  height: number;
  nodeW: number;
  nodeH: number;
  depth: number;
  children: SubtreeMeasure[];
  isCollapsed: boolean;
  childCount: number;
  descendantCount: number;
}

function measureSubtree(
  people: Record<string, Person>,
  person: Person,
  depth: number,
  collapsedIds: Set<string>,
  showChildDeath: boolean
): SubtreeMeasure {
  const rawChildren = getChildren(people, person.id, showChildDeath);
  const childCount = rawChildren.length;
  const descendantCount = getDescendantCount(people, person.id, showChildDeath);
  const isCollapsed = collapsedIds.has(person.id);
  const { width: nodeW, height: nodeH } = estimateNodeSize(person, depth);

  const children =
    !isCollapsed && rawChildren.length > 0
      ? rawChildren.map((c) => measureSubtree(people, c, depth + 1, collapsedIds, showChildDeath))
      : [];

  let width = nodeW;
  let height = nodeH;

  if (children.length > 0) {
    const kidsTotalW =
      children.reduce((acc, ch) => acc + ch.width, 0) + H_GAP * (children.length - 1);
    width = Math.max(nodeW, kidsTotalW);
    const maxKidH = Math.max(...children.map((ch) => ch.height));
    height = nodeH + V_GAP + maxKidH;
  }

  return {
    person,
    width,
    height,
    nodeW,
    nodeH,
    depth,
    children,
    isCollapsed,
    childCount,
    descendantCount,
  };
}

function placeSubtree(
  sub: SubtreeMeasure,
  centerX: number,
  topY: number,
  branchRootIndex: number,
  rowBand: 'upper' | 'lower',
  nodes: LayoutNode[],
  edges: LayoutEdge[],
  highlightedIds?: Set<string>
) {
  const x = centerX - sub.nodeW / 2;
  const y = topY;

  nodes.push({
    person: sub.person,
    x,
    y,
    width: sub.nodeW,
    height: sub.nodeH,
    depth: sub.depth,
    branchRootIndex,
    hasChildren: sub.childCount > 0,
    isCollapsed: sub.isCollapsed,
    childCount: sub.childCount,
    descendantCount: sub.descendantCount,
    rowBand,
  });

  if (sub.children.length > 0) {
    const kidsTotalW =
      sub.children.reduce((acc, ch) => acc + ch.width, 0) + H_GAP * (sub.children.length - 1);
    let cursorX = centerX - kidsTotalW / 2;
    const childTopY = topY + sub.nodeH + V_GAP;

    for (const ch of sub.children) {
      const childCenterX = cursorX + ch.width / 2;
      const isHighlight = Boolean(
        highlightedIds?.has(sub.person.id) && highlightedIds?.has(ch.person.id)
      );
      edges.push({
        id: `${sub.person.id}->${ch.person.id}`,
        fromId: sub.person.id,
        toId: ch.person.id,
        fromX: centerX,
        fromY: topY + sub.nodeH,
        toX: childCenterX,
        toY: childTopY,
        kind: 'branch',
        highlight: isHighlight,
      });
      placeSubtree(ch, childCenterX, childTopY, branchRootIndex, rowBand, nodes, edges, highlightedIds);
      cursorX += ch.width + H_GAP;
    }
  }
}

export function computeTreeLayout(
  state: FamilyTreeState,
  collapsedIds: Set<string>,
  mode: ViewMode,
  highlightedIds?: Set<string>
): TreeLayout {
  const { people, rootId, meta } = state;
  const topChildren = getChildren(people, rootId, meta.showChildDeath);

  const nodes: LayoutNode[] = [];
  const edges: LayoutEdge[] = [];

  if (topChildren.length === 0) {
    const w = Math.max(900, BANNER_W + PADDING_X * 2);
    const h = 420;
    return {
      nodes,
      edges,
      width: w,
      height: h,
      bannerX: (w - BANNER_W) / 2,
      bannerY: PADDING_TOP,
      bannerW: BANNER_W,
      bannerH: BANNER_H,
    };
  }

  const measured = topChildren.map((child) =>
    measureSubtree(people, child, 1, collapsedIds, meta.showChildDeath)
  );

  const useTwoRows = mode === 'celestial' && measured.length >= 6;

  if (!useTwoRows) {
    const totalW =
      measured.reduce((acc, m) => acc + m.width, 0) + BRANCH_GAP * (measured.length - 1);
    const canvasW = Math.max(1280, BANNER_W + 240, totalW + PADDING_X * 2);
    const bannerX = (canvasW - BANNER_W) / 2;
    const bannerY = PADDING_TOP;
    const rootAnchorX = canvasW / 2;
    const rootAnchorY = bannerY + BANNER_H - 12;
    const rowY = bannerY + BANNER_H + 88;

    let cursorX = (canvasW - totalW) / 2;
    let maxH = 0;

    measured.forEach((m, idx) => {
      const centerX = cursorX + m.width / 2;
      const spread = measured.length > 1 ? idx / (measured.length - 1) - 0.5 : 0;
      const isHighlight = Boolean(highlightedIds?.has(rootId) && highlightedIds?.has(m.person.id));
      edges.push({
        id: `${rootId}->${m.person.id}`,
        fromId: rootId,
        toId: m.person.id,
        fromX: rootAnchorX + spread * 48,
        fromY: rootAnchorY,
        toX: centerX,
        toY: rowY,
        kind: 'root-upper',
        highlight: isHighlight,
      });
      placeSubtree(m, centerX, rowY, idx, 'upper', nodes, edges, highlightedIds);
      maxH = Math.max(maxH, m.height);
      cursorX += m.width + BRANCH_GAP;
    });

    return {
      nodes,
      edges,
      width: canvasW,
      height: Math.max(640, rowY + maxH + PADDING_BOTTOM),
      bannerX,
      bannerY,
      bannerW: BANNER_W,
      bannerH: BANNER_H,
    };
  }

  // Two-row Celestial Poster layout (1..5 upper arc, 6..N lower arc)
  const splitIdx = Math.min(5, Math.ceil(measured.length / 2));
  const upper = measured.slice(0, splitIdx);
  const lower = measured.slice(splitIdx);

  // Split upper row into left group and right group separated by a clean central river channel
  // so lower-row golden curves glide cleanly BETWEEN upper subtrees and NEVER collide with any card!
  const leftCount = Math.floor(upper.length / 2);
  const upperLeft = upper.slice(0, leftCount);
  const upperRight = upper.slice(leftCount);

  const riverChannelW = Math.max(96, lower.length * 16 + 24);
  const leftGroupW =
    upperLeft.reduce((acc, m) => acc + m.width, 0) +
    BRANCH_GAP * Math.max(0, upperLeft.length - 1);
  const rightGroupW =
    upperRight.reduce((acc, m) => acc + m.width, 0) +
    BRANCH_GAP * Math.max(0, upperRight.length - 1);

  const lowerTotalW =
    lower.reduce((acc, m) => acc + m.width, 0) + BRANCH_GAP * Math.max(0, lower.length - 1);

  // Keep banner aligned straight over the golden central river without forcing empty blank space
  // on the narrower side when one branch (e.g. Branch 1) has many expanded descendants.
  const lowerHalfNeeded = lowerTotalW / 2 + PADDING_X;
  const leftSideW = Math.max(leftGroupW + riverChannelW / 2 + PADDING_X, BANNER_W / 2 + PADDING_X, lowerHalfNeeded);
  const rightSideW = Math.max(rightGroupW + riverChannelW / 2 + PADDING_X, BANNER_W / 2 + PADDING_X, lowerHalfNeeded);

  const canvasW = Math.max(1440, leftSideW + rightSideW);
  const rootAnchorX = leftSideW + Math.max(0, (canvasW - (leftSideW + rightSideW)) / 2);
  const bannerX = rootAnchorX - BANNER_W / 2;
  const bannerY = PADDING_TOP;
  const rootAnchorY = bannerY + BANNER_H - 12;

  const upperRowY = bannerY + BANNER_H + 96;
  let upperMaxH = 0;

  // Place upper-left group right up to the left edge of the river channel
  let leftCursor = rootAnchorX - riverChannelW / 2 - leftGroupW;
  upperLeft.forEach((m, idx) => {
    const centerX = leftCursor + m.width / 2;
    const isHighlight = Boolean(highlightedIds?.has(rootId) && highlightedIds?.has(m.person.id));
    edges.push({
      id: `${rootId}->${m.person.id}`,
      fromId: rootId,
      toId: m.person.id,
      fromX: rootAnchorX - riverChannelW * 0.28 + (idx - upperLeft.length + 1) * 14,
      fromY: rootAnchorY,
      toX: centerX,
      toY: upperRowY,
      kind: 'root-upper',
      highlight: isHighlight,
    });
    placeSubtree(m, centerX, upperRowY, idx, 'upper', nodes, edges, highlightedIds);
    upperMaxH = Math.max(upperMaxH, m.height);
    leftCursor += m.width + BRANCH_GAP;
  });

  // Place upper-right group starting cleanly at the right edge of the river channel
  let rightCursor = rootAnchorX + riverChannelW / 2;
  upperRight.forEach((m, idx) => {
    const absIdx = leftCount + idx;
    const centerX = rightCursor + m.width / 2;
    const isHighlight = Boolean(highlightedIds?.has(rootId) && highlightedIds?.has(m.person.id));
    edges.push({
      id: `${rootId}->${m.person.id}`,
      fromId: rootId,
      toId: m.person.id,
      fromX: rootAnchorX + riverChannelW * 0.28 + idx * 14,
      fromY: rootAnchorY,
      toX: centerX,
      toY: upperRowY,
      kind: 'root-upper',
      highlight: isHighlight,
    });
    placeSubtree(m, centerX, upperRowY, absIdx, 'upper', nodes, edges, highlightedIds);
    upperMaxH = Math.max(upperMaxH, m.height);
    rightCursor += m.width + BRANCH_GAP;
  });

  // Lower row positioned cleanly underneath upper row with generous vertical breathing room
  const lowerRowY = upperRowY + upperMaxH + 106;
  const dividerY = upperRowY + upperMaxH + 46;
  let lowerMaxH = 0;
  let lowerCursor = rootAnchorX - lowerTotalW / 2;

  lower.forEach((m, idx) => {
    const absIdx = splitIdx + idx;
    const centerX = lowerCursor + m.width / 2;
    const isHighlight = Boolean(highlightedIds?.has(rootId) && highlightedIds?.has(m.person.id));
    // Thread anchors evenly down the center river lane so zero curves cross upper cards!
    const spreadRatio = lower.length > 1 ? idx / (lower.length - 1) - 0.5 : 0;
    const laneX = rootAnchorX + spreadRatio * (riverChannelW - 32);
    edges.push({
      id: `${rootId}->${m.person.id}`,
      fromId: rootId,
      toId: m.person.id,
      fromX: laneX,
      fromY: rootAnchorY,
      toX: centerX,
      toY: lowerRowY,
      kind: 'root-lower',
      highlight: isHighlight,
    });
    placeSubtree(m, centerX, lowerRowY, absIdx, 'lower', nodes, edges, highlightedIds);
    lowerMaxH = Math.max(lowerMaxH, m.height);
    lowerCursor += m.width + BRANCH_GAP;
  });

  return {
    nodes,
    edges,
    width: canvasW,
    height: Math.max(820, lowerRowY + lowerMaxH + PADDING_BOTTOM),
    bannerX,
    bannerY,
    bannerW: BANNER_W,
    bannerH: BANNER_H,
    dividerY,
  };
}

/** Smooth clash-free cubic Bezier paths with vertical center river routing for lower branches */
export function buildEdgePath(edge: LayoutEdge, dividerY?: number): string {
  const { fromX, fromY, toX, toY, kind } = edge;
  const dy = toY - fromY;

  if (kind === 'root-lower' && dividerY !== undefined) {
    // 1. Glide straight down the reserved central river channel (zero card collisions!)
    // 2. Smoothly sweep outward in an organic golden S-curve below dividerY right to the target node
    const bendStartY = Math.max(fromY + 24, dividerY - 6);
    const sweepH = toY - bendStartY;
    const c1y = bendStartY + sweepH * 0.52;
    const c2y = toY - sweepH * 0.45;
    return [
      `M ${fromX.toFixed(1)} ${fromY.toFixed(1)}`,
      `L ${fromX.toFixed(1)} ${bendStartY.toFixed(1)}`,
      `C ${fromX.toFixed(1)} ${c1y.toFixed(1)}, ${toX.toFixed(1)} ${c2y.toFixed(1)}, ${toX.toFixed(1)} ${toY.toFixed(1)}`,
    ].join(' ');
  }

  if (kind === 'root-upper') {
    const c1y = fromY + Math.max(46, dy * 0.46);
    const c2y = toY - Math.max(42, dy * 0.48);
    return `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} C ${fromX.toFixed(1)} ${c1y.toFixed(1)}, ${toX.toFixed(1)} ${c2y.toFixed(1)}, ${toX.toFixed(1)} ${toY.toFixed(1)}`;
  }

  // Child branch organic S-curve
  const c1y = fromY + Math.max(20, dy * 0.5);
  const c2y = toY - Math.max(20, dy * 0.5);
  return `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} C ${fromX.toFixed(1)} ${c1y.toFixed(1)}, ${toX.toFixed(1)} ${c2y.toFixed(1)}, ${toX.toFixed(1)} ${toY.toFixed(1)}`;
}
