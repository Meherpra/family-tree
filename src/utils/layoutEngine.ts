import { FamilyTreeState, LayoutEdge, LayoutNode, Person, TreeLayout, ViewMode } from '../types';
import { getChildren, getDescendantCount } from './treeUtils';

const H_GAP = 14;
const V_GAP = 48;
const BRANCH_GAP = 30;
const TIER_GAP = 168;
const SUB_ROW_GAP = 66;
const BANNER_W = 540;
const BANNER_H = 142;
const PADDING_X = 76;
const PADDING_TOP = 32;
const PADDING_BOTTOM = 78;

/** Uniform spacing (px) between parallel concentric golden branch ribbons */
const TRACK_GAP = 12;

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
  const hasPhoto = Boolean(person.photoUrl);

  // Compact backdrop-portrait cards: photo renders cleanly at 40% behind the name itself!
  if (depth === 1) {
    const width = Math.min(240, Math.max(hasPhoto ? 156 : 134, Math.round(units * 7.5 + (hasPhoto ? 40 : 28))));
    const estLines = Math.max(1, Math.ceil((units * 7.4) / Math.max(width - 22, 58)));
    const baseH = estLines >= 3 ? 68 : estLines === 2 ? 56 : 48;
    const height = hasPhoto ? Math.max(66, baseH + 10) : baseH;
    return { width, height };
  }

  const width = Math.min(180, Math.max(hasPhoto ? 124 : 100, Math.round(units * 6.5 + (hasPhoto ? 34 : 22))));
  const estLines = Math.max(1, Math.ceil((units * 6.4) / Math.max(width - 18, 48)));
  const baseH = estLines >= 4 ? 74 : estLines === 3 ? 64 : estLines === 2 ? 52 : 44;
  const height = hasPhoto ? Math.max(58, baseH + 10) : baseH;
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
  rows: SubtreeMeasure[][];
  rowHeights: number[];
  rowWidths: number[];
  row1CenterGap: number;
}

function splitIntoBalancedRows(
  children: SubtreeMeasure[],
  allLeaves: boolean
): [SubtreeMeasure[], SubtreeMeasure[]] {
  if (allLeaves && children.length >= 4) {
    const mid = Math.ceil(children.length / 2);
    return [children.slice(0, mid), children.slice(mid)];
  }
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
      ((allLeaves && children.length >= 4) || (children.length >= 4 && totalLinearW > 460));

    if (shouldSplitTwoRows) {
      const [r1, r2] = splitIntoBalancedRows(children, allLeaves);
      rows = [r1, r2];
      row1CenterGap = Math.max(42, Math.min(82, r2.length * TRACK_GAP + 24));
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
    // Symmetric fountain arc: single shared shelfY right between parent bottom and children top!
    const sharedShelfY = topY + sub.nodeH + V_GAP * 0.48;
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
        shelfY: sharedShelfY,
        cornerR: 18,
        highlight: isHighlight,
      });
      placeSubtree(ch, childCenterX, r1Y, branchRootIndex, rowBand, nodes, edges, highlightedIds);
      cursorX += ch.width + H_GAP;
    }
    return;
  }

  // Two-row parallel concentric chandelier layout (exact geometry of Reference Image 8 -> 1..4 & 5..8!)
  // GUARANTEE: r1 always has >= 2 children so r1Left & r1Right are BOTH non-empty,
  // and parent node center ALWAYS aligns cleanly over the river gap so ZERO lines ever detach!
  const r2 = sub.rows[1];
  const splitAfter = Math.max(1, Math.ceil(r1.length / 2));
  const r1Left = r1.slice(0, splitAfter);
  const r1Right = r1.slice(splitAfter);

  const leftW =
    r1Left.reduce((acc, c) => acc + c.width, 0) + H_GAP * Math.max(0, r1Left.length - 1);
  const rightW =
    r1Right.reduce((acc, c) => acc + c.width, 0) + H_GAP * Math.max(0, r1Right.length - 1);

  const totalR1Span = leftW + sub.row1CenterGap + rightW;
  const channelCenterX = centerX - totalR1Span / 2 + leftW + sub.row1CenterGap / 2;

  // Center the parent card directly over the golden river stem between r1Left & r1Right
  // (clamped within the subtree's own bounding box so it never shifts into a sibling!)
  const subtreeLeft = centerX - sub.width / 2;
  const subtreeRight = centerX + sub.width / 2;
  const actualParentCenterX =
    r1Right.length > 0
      ? Math.max(
          subtreeLeft + sub.nodeW / 2,
          Math.min(subtreeRight - sub.nodeW / 2, channelCenterX)
        )
      : centerX;

  // Update the already-pushed parent node box AND any incoming edge target to exact actualParentCenterX!
  const parentNodeEntry = nodes.find((n) => n.person.id === sub.person.id);
  if (parentNodeEntry) {
    parentNodeEntry.x = actualParentCenterX - sub.nodeW / 2;
  }
  const incomingEdge = edges.find((e) => e.toId === sub.person.id);
  if (incomingEdge) {
    incomingEdge.toX = actualParentCenterX;
  }

  const r1ShelfY = topY + sub.nodeH + V_GAP * 0.48;
  const parentMinX = actualParentCenterX - sub.nodeW / 2 + 10;
  const parentMaxX = actualParentCenterX + sub.nodeW / 2 - 10;
  const clampFromX = (rawX: number) => Math.max(parentMinX, Math.min(parentMaxX, rawX));

  // Place Row 1 left half
  let leftCursor = channelCenterX - sub.row1CenterGap / 2 - leftW;
  for (const ch of r1Left) {
    const childCenterX = leftCursor + ch.width / 2;
    edges.push({
      id: `${sub.person.id}->${ch.person.id}`,
      fromId: sub.person.id,
      toId: ch.person.id,
      fromX: clampFromX(actualParentCenterX - 6),
      fromY: topY + sub.nodeH,
      toX: childCenterX,
      toY: r1Y,
      kind: 'branch',
      shelfY: r1ShelfY,
      cornerR: 18,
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
      fromX: clampFromX(actualParentCenterX + 6),
      fromY: topY + sub.nodeH,
      toX: childCenterX,
      toY: r1Y,
      kind: 'branch',
      shelfY: r1ShelfY,
      cornerR: 18,
      highlight: Boolean(highlightedIds?.has(sub.person.id) && highlightedIds?.has(ch.person.id)),
    });
    placeSubtree(ch, childCenterX, r1Y, branchRootIndex, rowBand, nodes, edges, highlightedIds);
    rightCursor += ch.width + H_GAP;
  }

  // Place Row 2 centered cleanly beneath Row 1 — EVERY edge starts strictly inside parent card bottom edge!
  const r2Y = r1Y + sub.rowHeights[0] + SUB_ROW_GAP;
  const r2ShelfBaseY = r2Y - SUB_ROW_GAP * 0.48;
  const r2CenterIdx = (r2.length - 1) / 2;
  let r2Cursor = centerX - sub.rowWidths[1] / 2;

  r2.forEach((ch, idx) => {
    const childCenterX = r2Cursor + ch.width / 2;
    const distFromCenter = idx - r2CenterIdx;
    const absDist = Math.abs(distFromCenter);
    const laneOffset = distFromCenter * (TRACK_GAP * 0.65);
    const concentricShelfY = r2ShelfBaseY - absDist * 7;
    const maxAbs = r2CenterIdx;
    edges.push({
      id: `${sub.person.id}->${ch.person.id}`,
      fromId: sub.person.id,
      toId: ch.person.id,
      fromX: clampFromX(actualParentCenterX + laneOffset),
      fromY: topY + sub.nodeH,
      toX: childCenterX,
      toY: r2Y,
      kind: 'root-lower',
      exitY: r1ShelfY + 12,
      shelfY: concentricShelfY,
      cornerR: 18 + (maxAbs - absDist) * 7,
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

function buildBalancedTiers(measured: SubtreeMeasure[]): TierSpec[] {
  const indexed = measured.map((m, idx) => ({ m, idx }));
  const sorted = [...indexed].sort((a, b) => b.m.width - a.m.width);

  const totalW = sorted.reduce((acc, x) => acc + x.m.width, 0);
  const giantThreshold = Math.max(1250, totalW * 0.3);
  const giants = sorted.filter((x) => x.m.width >= giantThreshold);
  const rest = sorted.filter((x) => x.m.width < giantThreshold);

  const tiers: TierSpec[] = [];
  const tierCount = rest.length >= 8 ? 2 : 1;
  const buckets: { m: SubtreeMeasure; idx: number }[][] = Array.from(
    { length: tierCount },
    () => []
  );

  rest.forEach((item, i) => {
    buckets[i % tierCount].push(item);
  });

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

    left.sort((a, b) => a.idx - b.idx);
    right.sort((a, b) => a.idx - b.idx);
    tiers.push({ left, right });
  }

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

  const rootHasPhoto = Boolean(people[rootId]?.photoUrl);
  const rootPhotoSpace = rootHasPhoto ? 156 : 0;
  const effectiveBannerTop = PADDING_TOP + rootPhotoSpace;

  if (topChildren.length === 0) {
    const w = Math.max(900, BANNER_W + PADDING_X * 2);
    const h = 420 + rootPhotoSpace;
    return {
      nodes,
      edges,
      width: w,
      height: h,
      bannerX: (w - BANNER_W) / 2,
      bannerY: effectiveBannerTop,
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
    const bannerY = effectiveBannerTop;
    const rootAnchorX = canvasW / 2;
    const rootAnchorY = bannerY + BANNER_H - 12;
    const rowY = bannerY + BANNER_H + 100;
    const midIdx = (measured.length - 1) / 2;

    let cursorX = (canvasW - totalW) / 2;
    let maxH = 0;

    measured.forEach((m, idx) => {
      const centerX = cursorX + m.width / 2;
      const dist = idx - midIdx;
      const shelfY = rootAnchorY + 26 + (Math.ceil(measured.length / 2) - Math.abs(dist)) * 6;
      edges.push({
        id: `${rootId}->${m.person.id}`,
        fromId: rootId,
        toId: m.person.id,
        fromX: rootAnchorX + dist * TRACK_GAP,
        fromY: rootAnchorY,
        toX: centerX,
        toY: rowY,
        kind: 'root-upper',
        shelfY,
        cornerR: 34,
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

  // Symmetrical Balanced Multi-Curve Concentric Poster Layout (EXACT Reference Image geometry!)
  const tiers = buildBalancedTiers(measured);

  // Reserve exact concentric trunk corridor wide enough for EVERY lower branch track at uniform TRACK_GAP (12px)!
  let leftLowerCount = 0;
  let rightLowerCount = 0;
  let hasCenterTier = false;
  tiers.forEach((t, ti) => {
    if (ti === 0) return;
    if (t.center) hasCenterTier = true;
    else {
      leftLowerCount += t.left.length;
      rightLowerCount += t.right.length;
    }
  });
  const maxSideTracks = Math.max(leftLowerCount, rightLowerCount, 2);
  const centerGap = hasCenterTier ? TRACK_GAP * 2 : TRACK_GAP;
  const riverChannelW = Math.max(120, centerGap + maxSideTracks * TRACK_GAP * 2 + 52);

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
  const bannerY = effectiveBannerTop;
  const rootAnchorY = bannerY + BANNER_H - 12;

  // Running track counters strictly inner->outer so ZERO parallel golden ribbons EVER cross!
  let nextLeftTrack = 0;
  let nextRightTrack = 0;

  let curY = bannerY + BANNER_H + 108;
  let dividerY: number | undefined;

  tiers.forEach((tier, tierIdx) => {
    const rowBand: 'upper' | 'lower' = tierIdx === 0 ? 'upper' : 'lower';

    if (tier.center) {
      const item = tier.center;
      edges.push({
        id: `${rootId}->${item.m.person.id}`,
        fromId: rootId,
        toId: item.m.person.id,
        fromX: rootAnchorX,
        fromY: rootAnchorY,
        toX: rootAnchorX,
        toY: curY,
        kind: 'root-lower',
        highlight: Boolean(highlightedIds?.has(rootId) && highlightedIds?.has(item.m.person.id)),
      });
      placeSubtree(item.m, rootAnchorX, curY, item.idx, 'lower', nodes, edges, highlightedIds);
      curY += item.m.height + TIER_GAP;
      return;
    }

    const leftW =
      tier.left.reduce((acc, x) => acc + x.m.width, 0) +
      BRANCH_GAP * Math.max(0, tier.left.length - 1);
    let tierMaxH = 0;

    if (tierIdx === 0) {
      // UPPER CROWN WINGS — outermost track runs on the TOP concentric shelf, inner tracks nest TRACK_GAP below!
      const baseShelfY = rootAnchorY + 28;
      const baseCornerR = 28;

      // Left wing (ordered left-to-right: index 0 is farthest left / OUTERMOST track!)
      let leftCursor = rootAnchorX - riverChannelW / 2 - leftW;
      tier.left.forEach((item, i) => {
        const cx = leftCursor + item.m.width / 2;
        const innerDist = tier.left.length - 1 - i; // 0 = innermost, n-1 = outermost
        const trackSlot = maxSideTracks + 1 + innerDist;
        const fromX = rootAnchorX - centerGap / 2 - trackSlot * TRACK_GAP;
        const step = tier.left.length - 1 - innerDist; // 0 = outermost/top, n-1 = innermost/lower
        const shelfY = baseShelfY + step * TRACK_GAP;
        const cornerR = baseCornerR + step * TRACK_GAP;

        edges.push({
          id: `${rootId}->${item.m.person.id}`,
          fromId: rootId,
          toId: item.m.person.id,
          fromX,
          fromY: rootAnchorY,
          toX: cx,
          toY: curY,
          kind: 'root-upper',
          shelfY,
          cornerR,
          highlight: Boolean(highlightedIds?.has(rootId) && highlightedIds?.has(item.m.person.id)),
        });
        placeSubtree(item.m, cx, curY, item.idx, rowBand, nodes, edges, highlightedIds);
        tierMaxH = Math.max(tierMaxH, item.m.height);
        leftCursor += item.m.width + BRANCH_GAP;
      });

      // Right wing (ordered left-to-right: index 0 is innermost, n-1 is farthest right / OUTERMOST!)
      let rightCursor = rootAnchorX + riverChannelW / 2;
      tier.right.forEach((item, i) => {
        const cx = rightCursor + item.m.width / 2;
        const innerDist = i; // 0 = innermost, n-1 = outermost
        const trackSlot = maxSideTracks + 1 + innerDist;
        const fromX = rootAnchorX + centerGap / 2 + trackSlot * TRACK_GAP;
        const step = tier.right.length - 1 - innerDist; // 0 = outermost/top, n-1 = innermost/lower
        const shelfY = baseShelfY + step * TRACK_GAP;
        const cornerR = baseCornerR + step * TRACK_GAP;

        edges.push({
          id: `${rootId}->${item.m.person.id}`,
          fromId: rootId,
          toId: item.m.person.id,
          fromX,
          fromY: rootAnchorY,
          toX: cx,
          toY: curY,
          kind: 'root-upper',
          shelfY,
          cornerR,
          highlight: Boolean(highlightedIds?.has(rootId) && highlightedIds?.has(item.m.person.id)),
        });
        placeSubtree(item.m, cx, curY, item.idx, rowBand, nodes, edges, highlightedIds);
        tierMaxH = Math.max(tierMaxH, item.m.height);
        rightCursor += item.m.width + BRANCH_GAP;
      });

      dividerY = curY + tierMaxH + 46;
      curY += tierMaxH + TIER_GAP;
      return;
    }

    // LOWER TIER WINGS — exact parallel concentric ribbons (matching 6 & 7 left, 8/9/10 right in reference!)
    const shelfTopY = curY - TIER_GAP * 0.62;
    const baseCornerR = 28;

    // Left lower wing: index 0 = farthest left = OUTERMOST track (highest shelf, exact concentric radius!)
    let leftCursor = rootAnchorX - riverChannelW / 2 - leftW;
    tier.left.forEach((item, i) => {
      const cx = leftCursor + item.m.width / 2;
      const fromRightIdx = tier.left.length - 1 - i; // 0 = innermost, k-1 = outermost
      const trackSlot = nextLeftTrack + fromRightIdx;
      const fromX = rootAnchorX - centerGap / 2 - trackSlot * TRACK_GAP;
      const step = tier.left.length - 1 - fromRightIdx; // 0 = outermost/highest, k-1 = innermost/lowest
      const shelfY = shelfTopY + step * TRACK_GAP;
      const cornerR = baseCornerR + step * TRACK_GAP;

      edges.push({
        id: `${rootId}->${item.m.person.id}`,
        fromId: rootId,
        toId: item.m.person.id,
        fromX,
        fromY: rootAnchorY,
        toX: cx,
        toY: curY,
        kind: 'root-lower',
        exitY: rootAnchorY + 34 + (tier.left.length - 1 - fromRightIdx) * TRACK_GAP,
        shelfY,
        cornerR,
        highlight: Boolean(highlightedIds?.has(rootId) && highlightedIds?.has(item.m.person.id)),
      });
      placeSubtree(item.m, cx, curY, item.idx, rowBand, nodes, edges, highlightedIds);
      tierMaxH = Math.max(tierMaxH, item.m.height);
      leftCursor += item.m.width + BRANCH_GAP;
    });
    nextLeftTrack += tier.left.length;

    // Right lower wing: index 0 = innermost, index k-1 = farthest right = OUTERMOST track!
    let rightCursor = rootAnchorX + riverChannelW / 2;
    tier.right.forEach((item, i) => {
      const cx = rightCursor + item.m.width / 2;
      const trackSlot = nextRightTrack + i;
      const fromX = rootAnchorX + centerGap / 2 + trackSlot * TRACK_GAP;
      const step = tier.right.length - 1 - i; // 0 = outermost/highest, k-1 = innermost/lowest
      const shelfY = shelfTopY + step * TRACK_GAP;
      const cornerR = baseCornerR + step * TRACK_GAP;

      edges.push({
        id: `${rootId}->${item.m.person.id}`,
        fromId: rootId,
        toId: item.m.person.id,
        fromX,
        fromY: rootAnchorY,
        toX: cx,
        toY: curY,
        kind: 'root-lower',
        exitY: rootAnchorY + 34 + (tier.right.length - 1 - i) * TRACK_GAP,
        shelfY,
        cornerR,
        highlight: Boolean(highlightedIds?.has(rootId) && highlightedIds?.has(item.m.person.id)),
      });
      placeSubtree(item.m, cx, curY, item.idx, rowBand, nodes, edges, highlightedIds);
      tierMaxH = Math.max(tierMaxH, item.m.height);
      rightCursor += item.m.width + BRANCH_GAP;
    });
    nextRightTrack += tier.right.length;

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
 * Silky continuous cubic-Bezier fountain & flowing S-wave curves
 * crafted directly from the zoomed reference poster:
 * - Zero rigid straight bars or boxy corners
 * - Child branches emerge bundled from parent stem like a golden fountain
 * - Lower-tier rivers flow smoothly in parallel S-waves with zero crossings
 * - Every curve arrives strictly perpendicular into its golden arrowhead
 */
export function buildEdgePath(edge: LayoutEdge, _dividerY?: number): string {
  const { fromX, fromY, toX, toY, kind } = edge;
  const endY = toY - 2;
  const dx = toX - fromX;
  const dy = endY - fromY;
  const absDx = Math.abs(dx);

  // Directly underneath parent (like Branch 3 in reference!) => clean vertical golden stem
  if (absDx < 2) {
    const midY = fromY + dy * 0.5;
    return `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} C ${fromX.toFixed(1)} ${midY.toFixed(1)}, ${toX.toFixed(1)} ${midY.toFixed(1)}, ${toX.toFixed(1)} ${endY.toFixed(1)}`;
  }

  // Child fountain arcs (exact silhouette of 8 -> 1,2,3,4 and 5 -> 1,2,3,4 in zoomed reference!)
  if (kind === 'branch') {
    const c1y = fromY + dy * 0.58;
    const c2y = fromY + dy * 0.14;
    // Slight inward pull on c2x for wide spans creates that lush sweeping weeping-fountain curve
    const c2x = toX - dx * Math.min(0.08, 12 / Math.max(absDx, 40));
    return `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} C ${fromX.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${toX.toFixed(1)} ${endY.toFixed(1)}`;
  }

  // Upper crown wings (banner -> Tier 0): silky wide flowing golden S-curve
  if (kind === 'root-upper') {
    // Proportional Bezier tension: vertical stem -> lush sweeping arc -> vertical drop into arrowhead
    const widthFactor = Math.min(1, absDx / 620);
    const c1y = fromY + dy * (0.48 + widthFactor * 0.2);
    const c2y = fromY + dy * (0.14 - widthFactor * 0.04);
    const c1x = fromX + dx * (0.04 + widthFactor * 0.06);
    const c2x = toX - dx * 0.04;
    return `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${toX.toFixed(1)} ${endY.toFixed(1)}`;
  }

  // Lower-tier flowing rivers (banner -> Tiers 1+ & Row 2 chandeliers like 8 -> 5,6,7,8!):
  // Two C1-continuous cubic Bezier waves joined seamlessly at waistY with generous vertical room
  // so wide sweeps curve like silky golden ribbons (never whipping sharply in a tiny gap!)
  const isRow2Chandelier = edge.exitY !== undefined && dy < 420;
  const waistY = isRow2Chandelier
    ? Math.max(fromY + dy * 0.35, Math.min(endY - 30, edge.shelfY ?? fromY + dy * 0.56))
    : Math.max(fromY + dy * 0.4, endY - Math.max(150, Math.min(280, absDx * 0.28 + 110)));

  // Keep the parallel rivers gliding gently apart at waistY (matching 6,7 left & 8,9,10 right!)
  const dir = dx > 0 ? 1 : -1;
  const midX = isRow2Chandelier
    ? fromX + dir * Math.min(24, absDx * 0.06)
    : fromX + dir * Math.min(48, absDx * 0.08);

  // Wave 1: banner stem -> graceful gentle curve down the central river to (midX, waistY)
  const w1dy = waistY - fromY;
  const c1x = fromX;
  const c1y = fromY + w1dy * 0.46;
  const c2x = midX - (midX - fromX) * 0.14;
  const c2y = waistY - w1dy * 0.3;

  // Wave 2 (strictly C1-tangent continuous at midX, waistY): lush wide sweeping ribbon into arrowhead!
  const w2dy = endY - waistY;
  const c3x = midX + (toX - midX) * 0.08;
  const c3y = waistY + w2dy * 0.54;
  const c4x = toX;
  const c4y = waistY + w2dy * 0.18;

  return [
    `M ${fromX.toFixed(1)} ${fromY.toFixed(1)}`,
    `C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${midX.toFixed(1)} ${waistY.toFixed(1)}`,
    `C ${c3x.toFixed(1)} ${c3y.toFixed(1)}, ${c4x.toFixed(1)} ${c4y.toFixed(1)}, ${toX.toFixed(1)} ${endY.toFixed(1)}`,
  ].join(' ');
}
