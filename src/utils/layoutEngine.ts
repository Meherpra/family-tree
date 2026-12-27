import { FamilyTreeState, LayoutEdge, LayoutNode, Person, TreeLayout, ViewMode } from '../types';
import { getChildren, getDescendantCount } from './treeUtils';

const H_GAP = 14;
const V_GAP = 44;
const BRANCH_GAP = 28;
const TIER_GAP = 86;
const SUB_ROW_GAP = 64;
const BANNER_W = 540;
const BANNER_H = 142;
const PADDING_X = 72;
const PADDING_TOP = 32;
const PADDING_BOTTOM = 76;

function measureVisualUnits(text: string): number {
  let units = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x0c3e && code <= 0x0c4d) {
      units += 0.28;
    } else if (code === 0x20 || ch === '/' || ch === '.') {
      units += 0.5;
    } else if (code >= 0x0c00 && code <= 0x0c7f) {
      units += 1.06;
    } else {
      units += 0.76;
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
    const width = Math.min(232, Math.max(134, Math.round(units * 7.5 + 28)));
    const estLines = Math.max(1, Math.ceil((units * 7.4) / Math.max(width - 22, 58)));
    const height = estLines >= 3 ? 68 : estLines === 2 ? 56 : 48;
    return { width, height };
  }

  const width = Math.min(168, Math.max(100, Math.round(units * 6.5 + 22)));
  const estLines = Math.max(1, Math.ceil((units * 6.4) / Math.max(width - 18, 48)));
  const height = estLines >= 4 ? 74 : estLines === 3 ? 64 : estLines === 2 ? 52 : 44;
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
  /** Children arranged into 1 or 2 balanced sub-rows (like Image 2's 8. పుట్టా నరసమ్మ!) */
  rows: SubtreeMeasure[][];
  rowHeights: number[];
  rowWidths: number[];
  /** Reserved center gap between left & right subtrees of Row 1 when a Row 2 exists */
  row1CenterGap: number;
}

/**
 * Splits a sibling array into two width-balanced rows so wide branches (like 5.2 with 7 kids
 * or 8 with 8 kids) grow gracefully downward instead of flattening into a giant skinny bar.
 */
function splitIntoBalancedRows(
  children: SubtreeMeasure[],
  allLeaves: boolean
): [SubtreeMeasure[], SubtreeMeasure[]] {
  // For 4..6 compact leaf children, split in half cleanly (e.g. 2+2, 3+2, 3+3)
  if (allLeaves && children.length >= 4) {
    const mid = Math.ceil(children.length / 2);
    return [children.slice(0, mid), children.slice(mid)];
  }
  // For >= 3 mixed children, balance total width between Row 1 and Row 2
  const totalW = children.reduce((acc, c) => acc + c.width, 0);
  const target = totalW / 2;
  let running = 0;
  let splitAt = Math.ceil(children.length / 2);
  let bestDiff = Infinity;
  const start = children.length === 3 ? 1 : 2;
  const end = children.length === 3 ? 2 : children.length - 1;

  for (let j = 0; j < start - 1; j++) {
    running += children[j].width;
  }
  for (let i = start; i <= end; i++) {
    running += children[i - 1].width;
    const diff = Math.abs(running - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      splitAt = i;
    }
  }
  return [children.slice(0, splitAt), children.slice(splitAt)];
}

function measureSubtree(
  people: Record<string, Person>,
  person: Person,
  depth: number,
  collapsedIds: Set<string>,
  showChildDeath: boolean,
  compactMultiRow: boolean
): SubtreeMeasure {
  const rawChildren = getChildren(people, person.id, showChildDeath);
  const childCount = rawChildren.length;
  const descendantCount = getDescendantCount(people, person.id, showChildDeath);
  const isCollapsed = collapsedIds.has(person.id);
  const { width: nodeW, height: nodeH } = estimateNodeSize(person, depth);

  const children =
    !isCollapsed && rawChildren.length > 0
      ? rawChildren.map((c) =>
          measureSubtree(people, c, depth + 1, collapsedIds, showChildDeath, compactMultiRow)
        )
      : [];

  let rows: SubtreeMeasure[][] = [];
  let rowHeights: number[] = [];
  let rowWidths: number[] = [];
  let row1CenterGap = H_GAP;
  let width = nodeW;
  let height = nodeH;

  if (children.length > 0) {
    const allLeaves = children.every((c) => c.children.length === 0);
    const totalLinearW =
      children.reduce((acc, ch) => acc + ch.width, 0) + H_GAP * (children.length - 1);

    const shouldSplitTwoRows =
      compactMultiRow &&
      ((allLeaves && children.length >= 4) ||
        (children.length >= 3 && totalLinearW > 460));

    if (shouldSplitTwoRows) {
      const [r1, r2] = splitIntoBalancedRows(children, allLeaves);
      rows = [r1, r2];
      // Reserve a smooth center channel in Row 1 so Row 2's curved golden tendrils flow between cards
      row1CenterGap = Math.max(38, Math.min(72, r2.length * 14));
      const r1W =
        r1.reduce((acc, ch) => acc + ch.width, 0) +
        H_GAP * Math.max(0, r1.length - 2) +
        (r1.length >= 2 ? row1CenterGap : 0);
      const r2W =
        r2.reduce((acc, ch) => acc + ch.width, 0) + H_GAP * Math.max(0, r2.length - 1);
      const r1H = Math.max(...r1.map((ch) => ch.height));
      const r2H = Math.max(...r2.map((ch) => ch.height));
      rowWidths = [r1W, r2W];
      rowHeights = [r1H, r2H];
      width = Math.max(nodeW, r1W, r2W);
      height = nodeH + V_GAP + r1H + SUB_ROW_GAP + r2H;
    } else {
      rows = [children];
      rowWidths = [totalLinearW];
      const maxKidH = Math.max(...children.map((ch) => ch.height));
      rowHeights = [maxKidH];
      width = Math.max(nodeW, totalLinearW);
      height = nodeH + V_GAP + maxKidH;
    }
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
    rows,
    rowHeights,
    rowWidths,
    row1CenterGap,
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

  if (sub.rows.length === 0) return;

  const r1 = sub.rows[0];
  const r1Y = topY + sub.nodeH + V_GAP;

  if (sub.rows.length === 1) {
    let cursorX = centerX - sub.rowWidths[0] / 2;
    for (const ch of r1) {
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
        toY: r1Y,
        kind: 'branch',
        highlight: isHighlight,
      });
      placeSubtree(ch, childCenterX, r1Y, branchRootIndex, rowBand, nodes, edges, highlightedIds);
      cursorX += ch.width + H_GAP;
    }
    return;
  }

  // Two-row curved chandelier layout (Row 1 flanks left/right of a curved center channel feeding Row 2!)
  const r2 = sub.rows[1];
  const splitAfter = Math.ceil(r1.length / 2);
  const r1Left = r1.slice(0, splitAfter);
  const r1Right = r1.slice(splitAfter);

  const leftW =
    r1Left.reduce((acc, c) => acc + c.width, 0) + H_GAP * Math.max(0, r1Left.length - 1);
  const rightW =
    r1Right.reduce((acc, c) => acc + c.width, 0) + H_GAP * Math.max(0, r1Right.length - 1);

  const totalR1Span = leftW + sub.row1CenterGap + rightW;
  const channelCenterX = centerX - totalR1Span / 2 + leftW + sub.row1CenterGap / 2;

  // Place Row 1 left half
  let leftCursor = channelCenterX - sub.row1CenterGap / 2 - leftW;
  for (const ch of r1Left) {
    const childCenterX = leftCursor + ch.width / 2;
    edges.push({
      id: `${sub.person.id}->${ch.person.id}`,
      fromId: sub.person.id,
      toId: ch.person.id,
      fromX: centerX - 6,
      fromY: topY + sub.nodeH,
      toX: childCenterX,
      toY: r1Y,
      kind: 'branch',
      highlight: Boolean(highlightedIds?.has(sub.person.id) && highlightedIds?.has(ch.person.id)),
    });
    placeSubtree(ch, childCenterX, r1Y, branchRootIndex, rowBand, nodes, edges, highlightedIds);
    leftCursor += ch.width + H_GAP;
  }

  // Place Row 1 right half
  let rightCursor = channelCenterX + sub.row1CenterGap / 2;
  for (const ch of r1Right) {
    const childCenterX = rightCursor + ch.width / 2;
    edges.push({
      id: `${sub.person.id}->${ch.person.id}`,
      fromId: sub.person.id,
      toId: ch.person.id,
      fromX: centerX + 6,
      fromY: topY + sub.nodeH,
      toX: childCenterX,
      toY: r1Y,
      kind: 'branch',
      highlight: Boolean(highlightedIds?.has(sub.person.id) && highlightedIds?.has(ch.person.id)),
    });
    placeSubtree(ch, childCenterX, r1Y, branchRootIndex, rowBand, nodes, edges, highlightedIds);
    rightCursor += ch.width + H_GAP;
  }

  // Place Row 2 centered cleanly beneath Row 1, linked by graceful multi-curve tendrils threading the gap
  const r2Y = r1Y + sub.rowHeights[0] + SUB_ROW_GAP;
  let r2Cursor = centerX - sub.rowWidths[1] / 2;
  r2.forEach((ch, idx) => {
    const childCenterX = r2Cursor + ch.width / 2;
    const laneOffset = r2.length > 1 ? (idx / (r2.length - 1) - 0.5) * Math.min(18, sub.row1CenterGap * 0.45) : 0;
    edges.push({
      id: `${sub.person.id}->${ch.person.id}`,
      fromId: sub.person.id,
      toId: ch.person.id,
      fromX: channelCenterX + laneOffset,
      fromY: topY + sub.nodeH,
      toX: childCenterX,
      toY: r2Y,
      kind: 'root-lower', // reuses sweeping multi-curve vine routing (0 straight lines!)
      highlight: Boolean(highlightedIds?.has(sub.person.id) && highlightedIds?.has(ch.person.id)),
    });
    placeSubtree(ch, childCenterX, r2Y, branchRootIndex, rowBand, nodes, edges, highlightedIds);
    r2Cursor += ch.width + H_GAP;
  });
}

interface TierSpec {
  left: { m: SubtreeMeasure; idx: number }[];
  right: { m: SubtreeMeasure; idx: number }[];
  center?: { m: SubtreeMeasure; idx: number };
}

/**
 * Automatically balances top-level branches evenly across Left and Right sides of the central
 * golden trunk using Longest-Processing-Time greedy bin packing!
 */
function buildBalancedTiers(measured: SubtreeMeasure[]): TierSpec[] {
  const indexed = measured.map((m, idx) => ({ m, idx }));
  const sorted = [...indexed].sort((a, b) => b.m.width - a.m.width);

  // Separate any gigantic branch (e.g. Branch 5 with ~100 people!) into its own centered canopy tier
  const totalW = sorted.reduce((acc, x) => acc + x.m.width, 0);
  const giantThreshold = Math.max(1250, totalW * 0.3);
  const giants = sorted.filter((x) => x.m.width >= giantThreshold);
  const rest = sorted.filter((x) => x.m.width < giantThreshold);

  const tiers: TierSpec[] = [];

  // Split remaining branches into compact balanced tiers (up to ~6 branches per tier for gorgeous Arc shape)
  const tierCount = rest.length >= 8 ? 2 : 1;
  const buckets: { m: SubtreeMeasure; idx: number }[][] = Array.from(
    { length: tierCount },
    () => []
  );

  // Deal branches round-robin by width into tiers, pairing medium + small branches symmetrically
  rest.forEach((item, i) => {
    const bucketIdx = i % tierCount;
    buckets[bucketIdx].push(item);
  });

  // For each tier, greedily balance Left Wing vs Right Wing by exact measured width!
  for (const bucket of buckets) {
    if (bucket.length === 0) continue;
    const left: { m: SubtreeMeasure; idx: number }[] = [];
    const right: { m: SubtreeMeasure; idx: number }[] = [];
    let leftW = 0;
    let rightW = 0;

    for (const item of bucket) {
      if (leftW <= rightW) {
        left.push(item);
        leftW += item.m.width + BRANCH_GAP;
      } else {
        right.push(item);
        rightW += item.m.width + BRANCH_GAP;
      }
    }

    // Keep natural ascending code order inside each wing so reading stays effortless
    left.sort((a, b) => a.idx - b.idx);
    right.sort((a, b) => a.idx - b.idx);
    tiers.push({ left, right });
  }

  // Place centered giant canopy tier gracefully at the bottom (or middle) so upper crown frames the banner cleanly!
  for (const g of giants) {
    tiers.push({ left: [], right: [], center: g });
  }

  return tiers;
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

  const compactMultiRow = mode === 'celestial';
  const measured = topChildren.map((child) =>
    measureSubtree(people, child, 1, collapsedIds, meta.showChildDeath, compactMultiRow)
  );

  // Classic Wide Cascade mode
  if (mode === 'cascade' || measured.length <= 4) {
    const totalW =
      measured.reduce((acc, m) => acc + m.width, 0) + BRANCH_GAP * (measured.length - 1);
    const canvasW = Math.max(1280, BANNER_W + 240, totalW + PADDING_X * 2);
    const bannerX = (canvasW - BANNER_W) / 2;
    const bannerY = PADDING_TOP;
    const rootAnchorX = canvasW / 2;
    const rootAnchorY = bannerY + BANNER_H - 12;
    const rowY = bannerY + BANNER_H + 92;

    let cursorX = (canvasW - totalW) / 2;
    let maxH = 0;

    measured.forEach((m, idx) => {
      const centerX = cursorX + m.width / 2;
      const spread = measured.length > 1 ? idx / (measured.length - 1) - 0.5 : 0;
      edges.push({
        id: `${rootId}->${m.person.id}`,
        fromId: rootId,
        toId: m.person.id,
        fromX: rootAnchorX + spread * 54,
        fromY: rootAnchorY,
        toX: centerX,
        toY: rowY,
        kind: 'root-upper',
        highlight: Boolean(highlightedIds?.has(rootId) && highlightedIds?.has(m.person.id)),
      });
      placeSubtree(m, centerX, rowY, idx, 'upper', nodes, edges, highlightedIds);
      maxH = Math.max(maxH, m.height);
      cursorX += m.width + BRANCH_GAP;
    });

    return {
      nodes,
      edges,
      width: canvasW,
      height: Math.max(660, rowY + maxH + PADDING_BOTTOM),
      bannerX,
      bannerY,
      bannerW: BANNER_W,
      bannerH: BANNER_H,
    };
  }

  // Symmetrical Balanced Multi-Curve Celestial Poster Layout
  const tiers = buildBalancedTiers(measured);
  const riverChannelW = Math.max(108, Math.min(180, measured.length * 14));

  // Measure maximum half-width needed on left & right across all tiers
  let maxHalfLeft = BANNER_W / 2 + PADDING_X;
  let maxHalfRight = BANNER_W / 2 + PADDING_X;

  for (const t of tiers) {
    if (t.center) {
      const half = t.center.m.width / 2 + PADDING_X;
      maxHalfLeft = Math.max(maxHalfLeft, half);
      maxHalfRight = Math.max(maxHalfRight, half);
    } else {
      const lw =
        t.left.reduce((acc, x) => acc + x.m.width, 0) +
        BRANCH_GAP * Math.max(0, t.left.length - 1);
      const rw =
        t.right.reduce((acc, x) => acc + x.m.width, 0) +
        BRANCH_GAP * Math.max(0, t.right.length - 1);
      maxHalfLeft = Math.max(maxHalfLeft, lw + riverChannelW / 2 + PADDING_X);
      maxHalfRight = Math.max(maxHalfRight, rw + riverChannelW / 2 + PADDING_X);
    }
  }

  const symmetricHalf = Math.max(maxHalfLeft, maxHalfRight);
  const canvasW = Math.max(1480, symmetricHalf * 2);
  const rootAnchorX = canvasW / 2;
  const bannerX = rootAnchorX - BANNER_W / 2;
  const bannerY = PADDING_TOP;
  const rootAnchorY = bannerY + BANNER_H - 12;

  let curY = bannerY + BANNER_H + 92;
  let dividerY: number | undefined;

  tiers.forEach((tier, tierIdx) => {
    const rowBand: 'upper' | 'lower' = tierIdx === 0 ? 'upper' : 'lower';

    if (tier.center) {
      const item = tier.center;
      const isHighlight = Boolean(highlightedIds?.has(rootId) && highlightedIds?.has(item.m.person.id));
      edges.push({
        id: `${rootId}->${item.m.person.id}`,
        fromId: rootId,
        toId: item.m.person.id,
        fromX: rootAnchorX,
        fromY: rootAnchorY,
        toX: rootAnchorX,
        toY: curY,
        kind: 'root-lower',
        highlight: isHighlight,
      });
      placeSubtree(item.m, rootAnchorX, curY, item.idx, 'lower', nodes, edges, highlightedIds);
      curY += item.m.height + TIER_GAP;
      return;
    }

    const leftW =
      tier.left.reduce((acc, x) => acc + x.m.width, 0) +
      BRANCH_GAP * Math.max(0, tier.left.length - 1);

    let tierMaxH = 0;

    // Place left wing right up to the left flank of the curved golden trunk corridor
    let leftCursor = rootAnchorX - riverChannelW / 2 - leftW;
    tier.left.forEach((item, i) => {
      const cx = leftCursor + item.m.width / 2;
      const isHighlight = Boolean(
        highlightedIds?.has(rootId) && highlightedIds?.has(item.m.person.id)
      );
      const laneOffset = -(10 + (tier.left.length - 1 - i) * 10 + tierIdx * 8);
      edges.push({
        id: `${rootId}->${item.m.person.id}`,
        fromId: rootId,
        toId: item.m.person.id,
        fromX: rootAnchorX + Math.max(-riverChannelW * 0.42, laneOffset),
        fromY: rootAnchorY,
        toX: cx,
        toY: curY,
        kind: tierIdx === 0 ? 'root-upper' : 'root-lower',
        highlight: isHighlight,
      });
      placeSubtree(item.m, cx, curY, item.idx, rowBand, nodes, edges, highlightedIds);
      tierMaxH = Math.max(tierMaxH, item.m.height);
      leftCursor += item.m.width + BRANCH_GAP;
    });

    // Place right wing starting right at the right flank of the curved golden trunk corridor
    let rightCursor = rootAnchorX + riverChannelW / 2;
    tier.right.forEach((item, i) => {
      const cx = rightCursor + item.m.width / 2;
      const isHighlight = Boolean(
        highlightedIds?.has(rootId) && highlightedIds?.has(item.m.person.id)
      );
      const laneOffset = 10 + i * 10 + tierIdx * 8;
      edges.push({
        id: `${rootId}->${item.m.person.id}`,
        fromId: rootId,
        toId: item.m.person.id,
        fromX: rootAnchorX + Math.min(riverChannelW * 0.42, laneOffset),
        fromY: rootAnchorY,
        toX: cx,
        toY: curY,
        kind: tierIdx === 0 ? 'root-upper' : 'root-lower',
        highlight: isHighlight,
      });
      placeSubtree(item.m, cx, curY, item.idx, rowBand, nodes, edges, highlightedIds);
      tierMaxH = Math.max(tierMaxH, item.m.height);
      rightCursor += item.m.width + BRANCH_GAP;
    });

    if (tierIdx === 0) {
      dividerY = curY + tierMaxH + 40;
    }

    curY += tierMaxH + TIER_GAP;
  });

  return {
    nodes,
    edges,
    width: canvasW,
    height: Math.max(840, curY - TIER_GAP + PADDING_BOTTOM),
    bannerX,
    bannerY,
    bannerW: BANNER_W,
    bannerH: BANNER_H,
    dividerY,
  };
}

/**
 * Reference-image-inspired lush golden fountain & ribbon Bezier curves:
 * - Sweeps out with wide graceful rounded shoulders & soft horizontal runs
 * - Enters every card cleanly perpendicular (straight down) to kiss a golden arrowhead
 * - Zero sharp angles, zero straight spaghetti, zero harsh kinks!
 */
export function buildEdgePath(edge: LayoutEdge, _dividerY?: number): string {
  const { fromX, fromY, toX, toY, kind } = edge;
  const dx = toX - fromX;
  const dy = toY - fromY;
  const absDx = Math.abs(dx);
  const dir = dx === 0 ? 0 : dx > 0 ? 1 : -1;

  // Directly beneath parent (center stem) => gentle pure curve straight down
  if (absDx < 2) {
    const midY = fromY + dy * 0.5;
    return `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} C ${fromX.toFixed(1)} ${midY.toFixed(1)}, ${toX.toFixed(1)} ${midY.toFixed(1)}, ${toX.toFixed(1)} ${(toY - 2).toFixed(1)}`;
  }

  if (kind === 'root-upper') {
    // Sweeping crown ribbon: flares smoothly out under the banner shoulder, glides horizontally,
    // then arcs gracefully around a wide rounded elbow straight down into the card!
    const shoulderY = fromY + Math.min(44, Math.max(22, dy * 0.34));
    const entryY = toY - Math.min(54, Math.max(28, dy * 0.42));
    const elbowX = toX - dir * Math.min(56, absDx * 0.16);
    const kneeX = fromX + dir * Math.min(90, absDx * 0.34);

    return [
      `M ${fromX.toFixed(1)} ${fromY.toFixed(1)}`,
      // 1. Soft drop from banner into horizontal shoulder curve
      `C ${fromX.toFixed(1)} ${(fromY + (shoulderY - fromY) * 0.82).toFixed(1)}, ${kneeX.toFixed(1)} ${shoulderY.toFixed(1)}, ${elbowX.toFixed(1)} ${shoulderY.toFixed(1)}`,
      // 2. Wide regal rounded elbow turning smoothly down vertically into the card top
      `C ${toX.toFixed(1)} ${shoulderY.toFixed(1)}, ${toX.toFixed(1)} ${entryY.toFixed(1)}, ${toX.toFixed(1)} ${(toY - 2).toFixed(1)}`,
    ].join(' ');
  }

  if (kind === 'root-lower') {
    // Bundled luminous river: flows tightly together from the banner stem, glides smoothly
    // down the curved central trunk corridor with a gentle bow, sweeps horizontally out along
    // the tier shelf, then curves cleanly straight down into its card!
    const trunkDropY = fromY + Math.min(68, Math.max(30, dy * 0.18));
    const shelfY = toY - Math.min(62, Math.max(34, dy * 0.16));
    const sway = dir * Math.min(28, absDx * 0.08);
    const waistX = fromX + sway;
    const waistY = trunkDropY + (shelfY - trunkDropY) * 0.56;
    const shelfSpread = dir * Math.min(42, absDx * 0.14);

    return [
      `M ${fromX.toFixed(1)} ${fromY.toFixed(1)}`,
      // 1. Smoothly descend together down the central golden river with a lush organic bow
      `C ${fromX.toFixed(1)} ${trunkDropY.toFixed(1)}, ${(waistX - sway * 0.4).toFixed(1)} ${(waistY - (waistY - trunkDropY) * 0.35).toFixed(1)}, ${waistX.toFixed(1)} ${waistY.toFixed(1)}`,
      // 2. Gracefully sweep outward across the curved tier shelf
      `C ${(waistX + dir * Math.min(40, absDx * 0.16)).toFixed(1)} ${(shelfY - 8).toFixed(1)}, ${(toX - shelfSpread).toFixed(1)} ${shelfY.toFixed(1)}, ${(toX - dir * Math.min(24, absDx * 0.08)).toFixed(1)} ${shelfY.toFixed(1)}`,
      // 3. Soft rounded knee entering straight down into the card top
      `C ${toX.toFixed(1)} ${shelfY.toFixed(1)}, ${toX.toFixed(1)} ${(toY - (toY - shelfY) * 0.55).toFixed(1)}, ${toX.toFixed(1)} ${(toY - 2).toFixed(1)}`,
    ].join(' ');
  }

  // Child branch lush golden fountain arc (exact feel of Reference Image 1 -> 1.1/1.2/1.3 & 5 -> 5.1..5.4!)
  const stemY = fromY + Math.min(18, Math.max(10, dy * 0.34));
  const kneeX = fromX + dx * 0.44;
  const elbowX = toX - dir * Math.min(22, absDx * 0.24);
  const entryY = toY - Math.min(20, Math.max(10, dy * 0.38));

  return [
    `M ${fromX.toFixed(1)} ${fromY.toFixed(1)}`,
    `C ${fromX.toFixed(1)} ${stemY.toFixed(1)}, ${kneeX.toFixed(1)} ${stemY.toFixed(1)}, ${elbowX.toFixed(1)} ${stemY.toFixed(1)}`,
    `C ${toX.toFixed(1)} ${stemY.toFixed(1)}, ${toX.toFixed(1)} ${entryY.toFixed(1)}, ${toX.toFixed(1)} ${(toY - 2).toFixed(1)}`,
  ].join(' ');
}
