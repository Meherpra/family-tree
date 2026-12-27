import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { FamilyTreeState, LayoutEdge, LayoutNode, TreeLayout } from '../types';
import { buildEdgePath } from '../utils/layoutEngine';

export interface TreeCanvasHandle {
  fitToScreen: () => void;
  zoomBy: (factor: number) => void;
  focusNode: (nodeId: string, minScale?: number) => void;
  resetZoom: () => void;
}

interface TreeCanvasProps {
  state: FamilyTreeState;
  layout: TreeLayout;
  selectedId: string | null;
  relatedIds: Set<string>;
  lineageEdgeIds: Set<string>;
  directChildIds: Set<string>;
  searchMatchIds: Set<string>;
  justAddedId: string | null;
  onSelectNode: (id: string) => void;
  onClearSelection: () => void;
  onToggleCollapse: (id: string) => void;
  onQuickAddChild: (parentId: string) => void;
  onScaleChange?: (scale: number) => void;
}

interface MemoEdge extends LayoutEdge {
  d: string;
}

const EdgesLayer = React.memo<{
  edges: MemoEdge[];
  width: number;
  height: number;
  hasFocus: boolean;
  hasSearch: boolean;
  lineageEdgeIds: Set<string>;
  searchMatchIds: Set<string>;
}>(({ edges, width, height, hasFocus, hasSearch, lineageEdgeIds, searchMatchIds }) => {
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="tree-edges-svg"
    >
      <defs>
        <linearGradient id="branchGoldGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff2bf" />
          <stop offset="45%" stopColor="#f4c55c" />
          <stop offset="100%" stopColor="#d99c2f" />
        </linearGradient>
        <linearGradient id="branchLowerGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffefba" stopOpacity="0.96" />
          <stop offset="50%" stopColor="#f0bd52" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#ffe7a3" stopOpacity="0.96" />
        </linearGradient>
      </defs>

      {/* Zero-filter layered golden fiber glow matching reference poster */}
      <g>
        {edges.map((edge) => {
          const isLit = hasFocus
            ? lineageEdgeIds.has(edge.id)
            : hasSearch
              ? searchMatchIds.has(edge.toId) || searchMatchIds.has(edge.fromId)
              : false;
          const isDim = (hasFocus || hasSearch) && !isLit;
          if (isDim) return null;

          const isRoot = edge.kind !== 'branch';
          return (
            <React.Fragment key={`h-${edge.id}`}>
              <path
                d={edge.d}
                fill="none"
                stroke={isLit ? '#ffd666' : '#efaa32'}
                strokeWidth={isLit ? (isRoot ? 15 : 11) : isRoot ? 12 : 8.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={isLit ? 0.19 : isRoot ? 0.14 : 0.11}
              />
              <path
                d={edge.d}
                fill="none"
                stroke={isLit ? '#ffe899' : '#f5c258'}
                strokeWidth={isLit ? (isRoot ? 7.5 : 5.5) : isRoot ? 5.6 : 4}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={isLit ? 0.42 : isRoot ? 0.3 : 0.24}
              />
            </React.Fragment>
          );
        })}
      </g>

      <g>
        {edges.map((edge) => {
          const isLit = hasFocus
            ? lineageEdgeIds.has(edge.id)
            : hasSearch
              ? searchMatchIds.has(edge.toId) || searchMatchIds.has(edge.fromId)
              : false;
          const isDim = (hasFocus || hasSearch) && !isLit;

          return (
            <path
              key={edge.id}
              d={edge.d}
              fill="none"
              stroke={
                isLit
                  ? '#fff9dc'
                  : edge.kind === 'root-lower'
                    ? 'url(#branchLowerGrad)'
                    : 'url(#branchGoldGrad)'
              }
              strokeWidth={isLit ? 2.6 : edge.kind === 'branch' ? 1.7 : 2.3}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={isDim ? 0.08 : isLit ? 1 : 0.96}
            />
          );
        })}
      </g>

      {/* Crisp luminous golden arrowheads entering each card perpendicular */}
      <g>
        {edges.map((edge) => {
          const isLit = hasFocus
            ? lineageEdgeIds.has(edge.id)
            : hasSearch
              ? searchMatchIds.has(edge.toId)
              : false;
          const isDim = (hasFocus || hasSearch) && !isLit;
          const aw = edge.kind === 'branch' ? 4.2 : 5.2;
          const ah = edge.kind === 'branch' ? 6.8 : 8.5;
          const tx = edge.toX;
          const ty = edge.toY - 0.5;
          return (
            <polygon
              key={`arr-${edge.id}`}
              points={`${tx},${ty} ${tx - aw},${ty - ah} ${tx + aw},${ty - ah}`}
              fill={isLit ? '#fffbe6' : '#ffe9a8'}
              opacity={isDim ? 0.08 : 0.98}
            />
          );
        })}
      </g>
    </svg>
  );
});

EdgesLayer.displayName = 'EdgesLayer';

const TreeNodeCard = React.memo<{
  node: LayoutNode;
  isSelected: boolean;
  isChild: boolean;
  isRelated: boolean;
  isMatch: boolean;
  isDimmed: boolean;
  isJustAdded: boolean;
  onSelect: (id: string) => void;
  onToggleCollapse: (id: string) => void;
  onQuickAddChild: (parentId: string) => void;
}>(
  ({
    node,
    isSelected,
    isChild,
    isRelated,
    isMatch,
    isDimmed,
    isJustAdded,
    onSelect,
    onToggleCollapse,
    onQuickAddChild,
  }) => {
    const p = node.person;
    const isDeceasedChild = p.status === 'child_death';

    const classes = [
      'tree-node',
      node.depth === 1 ? 'depth-1' : '',
      isSelected ? 'selected' : '',
      isChild ? 'is-child' : '',
      isRelated && !isSelected && !isChild ? 'on-path' : '',
      isMatch ? 'search-match' : '',
      isDimmed ? 'dimmed' : '',
      isDeceasedChild ? 'child-death' : '',
      isJustAdded ? 'just-added' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div
        className={classes}
        style={{
          left: node.x,
          top: node.y,
          width: node.width,
          height: node.height,
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(p.id);
        }}
        title={`${p.code}. ${p.name}${p.spouse ? ` / ${p.spouse}` : ''}${
          node.hasChildren ? ` • ${node.childCount} direct children` : ''
        }`}
      >
        <div className="node-text">
          <span className="node-code">{p.code}.</span>
          {p.name}
          {p.spouse ? <span className="node-spouse"> / {p.spouse}</span> : null}
        </div>

        <button
          type="button"
          className="node-quick-add"
          aria-label={`Add child under ${p.code}. ${p.name}`}
          title={`Add child under ${p.code}. ${p.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onQuickAddChild(p.id);
          }}
        >
          <Plus size={13} strokeWidth={2.8} />
        </button>

        {node.hasChildren && (
          <button
            type="button"
            className="node-toggle-pill"
            aria-label={node.isCollapsed ? 'Expand branch' : 'Collapse branch'}
            title={
              node.isCollapsed
                ? `Expand ${node.descendantCount} descendants`
                : 'Collapse branch'
            }
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(p.id);
            }}
          >
            {node.isCollapsed ? (
              <>
                <ChevronDown size={11} style={{ marginRight: 2 }} />
                {node.descendantCount}
              </>
            ) : (
              <ChevronUp size={11} />
            )}
          </button>
        )}
      </div>
    );
  }
);

TreeNodeCard.displayName = 'TreeNodeCard';

function getPinchGeometry(pts: Map<number, { x: number; y: number }>) {
  const [a, b] = Array.from(pts.values());
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    dist: Math.max(10, Math.hypot(dx, dy)),
    midX: (a.x + b.x) / 2,
    midY: (a.y + b.y) / 2,
  };
}

export const TreeCanvas = React.forwardRef<TreeCanvasHandle, TreeCanvasProps>(
  (
    {
      state,
      layout,
      selectedId,
      relatedIds,
      lineageEdgeIds,
      directChildIds,
      searchMatchIds,
      justAddedId,
      onSelectNode,
      onClearSelection,
      onToggleCollapse,
      onQuickAddChild,
      onScaleChange,
    },
    ref
  ) => {
    const viewportRef = useRef<HTMLDivElement | null>(null);
    const worldRef = useRef<HTMLDivElement | null>(null);

    const transformRef = useRef({ x: 0, y: 0, scale: 0.85 });
    const rafRef = useRef<number | null>(null);
    const scaleDebounceRef = useRef<number | null>(null);

    // Multi-touch pointer tracking for silky 1-finger pan + 2-finger pinch-zoom on phones!
    const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
    const gestureRef = useRef<{
      mode: 'pan' | 'pinch';
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      origScale: number;
      startDist: number;
      moved: boolean;
    } | null>(null);
    const lastTapRef = useRef<number>(0);

    const didFitOnce = useRef(false);
    const onScaleChangeRef = useRef(onScaleChange);
    onScaleChangeRef.current = onScaleChange;

    const memoEdges = useMemo<MemoEdge[]>(
      () =>
        layout.edges.map((e) => ({
          ...e,
          d: buildEdgePath(e, layout.dividerY),
        })),
      [layout.edges, layout.dividerY]
    );

    const scheduleScaleNotify = useCallback((scale: number, immediate = false) => {
      if (scaleDebounceRef.current) {
        window.clearTimeout(scaleDebounceRef.current);
        scaleDebounceRef.current = null;
      }
      if (immediate) {
        onScaleChangeRef.current?.(scale);
        return;
      }
      scaleDebounceRef.current = window.setTimeout(() => {
        onScaleChangeRef.current?.(scale);
      }, 100);
    }, []);

    const applyTransformDOM = useCallback((animate = false) => {
      const world = worldRef.current;
      if (!world) return;
      const { x, y, scale } = transformRef.current;
      world.style.transition = animate
        ? 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)'
        : 'none';
      world.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
    }, []);

    const setTransform = useCallback(
      (next: { x: number; y: number; scale: number }, animate = false) => {
        const clampedScale = Math.max(0.06, Math.min(2.6, next.scale));
        transformRef.current = { x: next.x, y: next.y, scale: clampedScale };
        if (animate) {
          if (rafRef.current) cancelAnimationFrame(rafRef.current);
          applyTransformDOM(true);
          scheduleScaleNotify(clampedScale, true);
        } else if (!rafRef.current) {
          rafRef.current = requestAnimationFrame(() => {
            rafRef.current = null;
            applyTransformDOM(false);
          });
          scheduleScaleNotify(clampedScale, false);
        }
      },
      [applyTransformDOM, scheduleScaleNotify]
    );

    const fitToScreen = useCallback(() => {
      const el = viewportRef.current;
      if (!el) return;
      const vw = el.clientWidth;
      const vh = el.clientHeight;
      const isMobile = vw <= 768;
      const padX = isMobile ? 16 : 42;
      const padTop = isMobile ? 66 : 42;
      const padBottom = isMobile ? 76 : 42;
      const sx = (vw - padX * 2) / Math.max(layout.width, 1);
      const sy = (vh - padTop - padBottom) / Math.max(layout.height, 1);
      const scale = Math.max(0.06, Math.min(1.05, Math.min(sx, sy)));
      const x = (vw - layout.width * scale) / 2;
      const y = padTop + Math.max(0, (vh - padTop - padBottom - layout.height * scale) / 2);
      setTransform({ x, y, scale }, true);
    }, [layout.height, layout.width, setTransform]);

    const zoomBy = useCallback(
      (factor: number) => {
        const el = viewportRef.current;
        if (!el) return;
        const cx = el.clientWidth / 2;
        const cy = el.clientHeight / 2;
        const cur = transformRef.current;
        const nextScale = Math.max(0.06, Math.min(2.6, cur.scale * factor));
        const ratio = nextScale / cur.scale;
        setTransform(
          {
            scale: nextScale,
            x: cx - (cx - cur.x) * ratio,
            y: cy - (cy - cur.y) * ratio,
          },
          true
        );
      },
      [setTransform]
    );

    const focusNode = useCallback(
      (nodeId: string, minScale = 0.85) => {
        const el = viewportRef.current;
        if (!el) return;
        const vw = el.clientWidth;
        const vh = el.clientHeight;
        const isMobile = vw <= 768;
        // On desktop, offset slightly left for right drawer.
        // On phones, position target node in the upper visible third above the bottom sheet!
        const rightReserve = isMobile ? 0 : vw > 900 ? 185 : 0;
        const visibleCenterY = isMobile ? vh * 0.22 : vh / 2;
        let targetX = layout.bannerX + layout.bannerW / 2;
        let targetY = layout.bannerY + layout.bannerH / 2;

        if (nodeId !== state.rootId) {
          const node = layout.nodes.find((n) => n.person.id === nodeId);
          if (!node) return;
          targetX = node.x + node.width / 2;
          targetY = node.y + node.height / 2;
        }

        const scale = Math.max(
          isMobile ? Math.min(0.88, minScale) : minScale,
          Math.min(1.25, transformRef.current.scale)
        );
        setTransform(
          {
            scale,
            x: (vw - rightReserve) / 2 - targetX * scale,
            y: visibleCenterY - targetY * scale,
          },
          true
        );
      },
      [
        layout.bannerH,
        layout.bannerW,
        layout.bannerX,
        layout.bannerY,
        layout.nodes,
        setTransform,
        state.rootId,
      ]
    );

    const resetZoom = useCallback(() => {
      const el = viewportRef.current;
      if (!el) return;
      setTransform(
        {
          scale: 1,
          x: (el.clientWidth - layout.width) / 2,
          y: 28,
        },
        true
      );
    }, [layout.width, setTransform]);

    useImperativeHandle(ref, () => ({ fitToScreen, zoomBy, focusNode, resetZoom }), [
      fitToScreen,
      zoomBy,
      focusNode,
      resetZoom,
    ]);

    useEffect(() => {
      if (!didFitOnce.current && viewportRef.current) {
        didFitOnce.current = true;
        requestAnimationFrame(() => fitToScreen());
      }
    }, [fitToScreen]);

    useEffect(() => {
      return () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        if (scaleDebounceRef.current) window.clearTimeout(scaleDebounceRef.current);
      };
    }, []);

    // Desktop trackpad/mouse wheel zoom
    useEffect(() => {
      const el = viewportRef.current;
      if (!el) return;
      const handleWheel = (e: WheelEvent) => {
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const cur = transformRef.current;
        const zoomStep = e.ctrlKey ? -e.deltaY * 0.01 : -e.deltaY * 0.0014;
        const factor = Math.exp(Math.max(-0.28, Math.min(0.28, zoomStep)));
        const nextScale = Math.max(0.06, Math.min(2.6, cur.scale * factor));
        const ratio = nextScale / cur.scale;
        setTransform(
          {
            scale: nextScale,
            x: px - (px - cur.x) * ratio,
            y: py - (py - cur.y) * ratio,
          },
          false
        );
      };
      el.addEventListener('wheel', handleWheel, { passive: false });
      return () => el.removeEventListener('wheel', handleWheel);
    }, [setTransform]);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      // Allow buttons/cards to handle clicks cleanly on single finger
      if (
        pointersRef.current.size === 0 &&
        (e.target as HTMLElement).closest('button, .tree-node, .royal-banner')
      ) {
        return;
      }

      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      e.currentTarget.setPointerCapture(e.pointerId);
      viewportRef.current?.classList.add('is-dragging');

      if (pointersRef.current.size === 1) {
        gestureRef.current = {
          mode: 'pan',
          startX: e.clientX,
          startY: e.clientY,
          origX: transformRef.current.x,
          origY: transformRef.current.y,
          origScale: transformRef.current.scale,
          startDist: 0,
          moved: false,
        };
      } else if (pointersRef.current.size >= 2) {
        const g = getPinchGeometry(pointersRef.current);
        gestureRef.current = {
          mode: 'pinch',
          startX: g.midX,
          startY: g.midY,
          origX: transformRef.current.x,
          origY: transformRef.current.y,
          origScale: transformRef.current.scale,
          startDist: g.dist,
          moved: true,
        };
      }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!pointersRef.current.has(e.pointerId)) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const gest = gestureRef.current;
      if (!gest) return;

      if (gest.mode === 'pinch' && pointersRef.current.size >= 2) {
        const g = getPinchGeometry(pointersRef.current);
        const factor = g.dist / gest.startDist;
        const nextScale = Math.max(0.06, Math.min(2.6, gest.origScale * factor));
        const ratio = nextScale / gest.origScale;
        setTransform(
          {
            scale: nextScale,
            x: g.midX - (gest.startX - gest.origX) * ratio,
            y: g.midY - (gest.startY - gest.origY) * ratio,
          },
          false
        );
      } else if (gest.mode === 'pan') {
        const dx = e.clientX - gest.startX;
        const dy = e.clientY - gest.startY;
        if (!gest.moved && Math.abs(dx) + Math.abs(dy) > 6) {
          gest.moved = true;
        }
        setTransform(
          {
            scale: transformRef.current.scale,
            x: gest.origX + dx,
            y: gest.origY + dy,
          },
          false
        );
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      const wasTracked = pointersRef.current.has(e.pointerId);
      pointersRef.current.delete(e.pointerId);
      if (!wasTracked) return;

      const gest = gestureRef.current;

      // Transition smoothly back to single-finger pan when lifting one finger from pinch
      if (pointersRef.current.size === 1) {
        const [pt] = Array.from(pointersRef.current.values());
        gestureRef.current = {
          mode: 'pan',
          startX: pt.x,
          startY: pt.y,
          origX: transformRef.current.x,
          origY: transformRef.current.y,
          origScale: transformRef.current.scale,
          startDist: 0,
          moved: true,
        };
        return;
      }

      if (pointersRef.current.size === 0) {
        gestureRef.current = null;
        viewportRef.current?.classList.remove('is-dragging');

        if (gest && !gest.moved) {
          const now = Date.now();
          if (now - lastTapRef.current < 280) {
            // Double-tap empty sky => fit full tree cleanly!
            lastTapRef.current = 0;
            fitToScreen();
          } else {
            lastTapRef.current = now;
            if (selectedId) onClearSelection();
          }
        }
      }
    };

    const hasSearch = searchMatchIds.size > 0;
    const hasFocus = Boolean(selectedId && selectedId !== state.rootId && relatedIds.size > 0);
    const bannerDimmed = hasSearch && !searchMatchIds.has(state.rootId);

    return (
      <div
        ref={viewportRef}
        className="tree-viewport"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div
          ref={worldRef}
          className="tree-world"
          style={{
            width: layout.width,
            height: layout.height,
          }}
        >
          <EdgesLayer
            edges={memoEdges}
            width={layout.width}
            height={layout.height}
            hasFocus={hasFocus}
            hasSearch={hasSearch}
            lineageEdgeIds={lineageEdgeIds}
            searchMatchIds={searchMatchIds}
          />

          <div
            className={`royal-banner ${bannerDimmed ? 'dimmed' : ''}`}
            style={{
              left: layout.bannerX,
              top: layout.bannerY,
              width: layout.bannerW,
            }}
            onClick={() => onSelectNode(state.rootId)}
            title="Click to inspect root founders or show everyone"
          >
            <div className="royal-ribbon-wrap">
              <div className="ribbon-tail ribbon-tail-left" />
              <div className="royal-ribbon">
                <div className="royal-ribbon-title">{state.meta.title}</div>
              </div>
              <div className="ribbon-tail ribbon-tail-right" />
            </div>
            <div className="royal-plaque">
              <div className="royal-plaque-text">{state.meta.subtitle}</div>
            </div>
          </div>

          {layout.nodes.map((node) => {
            const id = node.person.id;
            const isSelected = selectedId === id;
            const isChild = hasFocus && directChildIds.has(id);
            const isRelated = hasFocus && relatedIds.has(id);
            const isMatch = searchMatchIds.has(id);
            const isDimmed = hasFocus ? !isRelated : hasSearch ? !isMatch : false;

            return (
              <TreeNodeCard
                key={id}
                node={node}
                isSelected={isSelected}
                isChild={isChild}
                isRelated={isRelated}
                isMatch={isMatch}
                isDimmed={isDimmed}
                isJustAdded={justAddedId === id}
                onSelect={onSelectNode}
                onToggleCollapse={onToggleCollapse}
                onQuickAddChild={onQuickAddChild}
              />
            );
          })}
        </div>
      </div>
    );
  }
);

TreeCanvas.displayName = 'TreeCanvas';
