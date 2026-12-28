import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FoldVertical,
  GitBranch,
  Maximize2,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Undo2,
  UnfoldVertical,
  Upload,
  X,
} from 'lucide-react';
import { buildInitialTreeState } from './data/initialTree';
import { CosmicTheme, FamilyTreeState, HistorySnapshot, Person, ViewMode } from './types';
import { Starfield } from './components/Starfield';
import { TreeCanvas, TreeCanvasHandle } from './components/TreeCanvas';
import { PersonInspector } from './components/PersonInspector';
import { PersonSpotlightModal } from './components/PersonSpotlightModal';
import { EntryStudio } from './components/EntryStudio';
import { computeTreeLayout } from './utils/layoutEngine';
import { exportTreeAsPng } from './utils/exportPoster';
import {
  generatePersonId,
  getAllDescendantIds,
  getAncestors,
  getChildren,
  getGenerationDepth,
  getSiblings,
  getTreeStats,
  parseOutlineText,
  recomputeCodes,
} from './utils/treeUtils';
import {
  deleteCloudPeople,
  isCloudConfigured,
  loadCloudPhotos,
  loadOrSeedCloudTree,
  replaceAllCloudTree,
  subscribeToCloudChanges,
  upsertCloudMeta,
  upsertCloudPeople,
} from './lib/supabaseSync';

type SyncStatus = 'local' | 'syncing' | 'live' | 'error';

const STORAGE_KEY = 'marni_family_tree_v3';
const LEGACY_STORAGE_KEY = 'marni_family_tree_v2';

const COSMIC_THEMES: { id: CosmicTheme; label: string; swatch: string }[] = [
  { id: 'emerald-aurora', label: 'Emerald Aurora', swatch: 'linear-gradient(135deg,#146e68,#061c20 60%,#d0c86e)' },
  { id: 'nebula-gold', label: 'Nebula Gold', swatch: 'linear-gradient(135deg,#18346e,#0b1328 60%,#d8a23c)' },
  { id: 'royal-crimson', label: 'Royal Velvet', swatch: 'linear-gradient(135deg,#7c214a,#1a0a1c 60%,#e8ae54)' },
  { id: 'obsidian', label: 'Pure Obsidian', swatch: 'linear-gradient(135deg,#172033,#04060b 65%,#b99242)' },
];

function loadInitialState(): FamilyTreeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FamilyTreeState;
      if (parsed && parsed.people && parsed.rootId && parsed.people[parsed.rootId]) {
        return {
          ...parsed,
          meta: {
            ...parsed.meta,
            theme: parsed.meta.theme ?? 'emerald-aurora',
          },
        };
      }
    }
    // If older cached state exists with fewer than the new full 5-page seed set,
    // seamlessly merge any newly added seed people while keeping user edits intact!
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as FamilyTreeState;
      const seed = buildInitialTreeState();
      if (parsed && parsed.people && parsed.rootId && parsed.people[parsed.rootId]) {
        const mergedPeople: Record<string, Person> = { ...seed.people, ...parsed.people };
        return {
          meta: {
            ...seed.meta,
            ...parsed.meta,
            theme: 'emerald-aurora',
          },
          people: recomputeCodes(mergedPeople, parsed.rootId),
          rootId: parsed.rootId,
        };
      }
    }
  } catch {
    // fallback to seed data
  }
  return buildInitialTreeState();
}

export function App() {
  const [initial] = useState<FamilyTreeState>(loadInitialState);
  const [state, setState] = useState<FamilyTreeState>(initial);
  const [history, setHistory] = useState<HistorySnapshot[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('celestial');
  // Show every single family member across all generations expanded by default on open
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [spotlightId, setSpotlightId] = useState<string | null>(null);
  const [editOnOpen, setEditOnOpen] = useState<boolean>(false);
  const [studioOpen, setStudioOpen] = useState<boolean>(false);
  const [studioParentId, setStudioParentId] = useState<string>('root');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(0.8);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isCloudConfigured ? 'syncing' : 'local'
  );

  const canvasRef = useRef<TreeCanvasHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string, durationMs = 2800) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), durationMs);
  }, []);

  const runCloudTask = useCallback(
    async (
      task: () => Promise<{ photoColumnMissing?: boolean; photoSaved?: boolean } | void>
    ) => {
      if (!isCloudConfigured) return;
      setSyncStatus('syncing');
      try {
        const res = await task();
        setSyncStatus('live');
        if (res && res.photoColumnMissing) {
          notify(
            'Photo NOT saved to cloud yet! Run: alter table public.family_people add column if not exists photo_url text; in Supabase SQL Editor.',
            9000
          );
        } else if (res && res.photoSaved) {
          notify('Photo saved & synced to cloud!', 2800);
        }
      } catch (err) {
        setSyncStatus('error');
        const msg = err instanceof Error ? err.message : 'Cloud save failed';
        notify(`Sync error: ${msg}`, 5000);
      }
    },
    [notify]
  );

  // Load shared family tree from Supabase in 2 non-blocking stages (instant tree paint + lazy photos!)
  useEffect(() => {
    if (!isCloudConfigured) return;
    let active = true;

    loadOrSeedCloudTree(initial)
      .then((cloudState) => {
        if (!active || !cloudState) return;
        setState(cloudState);
        setSyncStatus('live');
        setTimeout(() => canvasRef.current?.fitToScreen(), 90);

        // Stage 2: lazily fetch photos in background so startup feels instant on mobile data!
        // Note: only merge photo_url values (do not drop any photo uploaded during the race window)
        loadCloudPhotos().then((photos) => {
          if (!active || Object.keys(photos).length === 0) return;
          setState((cur) => {
            const nextPeople = { ...cur.people };
            let changed = false;
            for (const [id, url] of Object.entries(photos)) {
              if (nextPeople[id] && !nextPeople[id].photoUrl) {
                nextPeople[id] = { ...nextPeople[id], photoUrl: url };
                changed = true;
              }
            }
            return changed ? { ...cur, people: nextPeople } : cur;
          });
        });
      })
      .catch(() => {
        if (active) setSyncStatus('error');
      });

    const unsubscribe = subscribeToCloudChanges({
      onPersonUpsert: (person, hasPhotoField) => {
        setState((cur) => {
          const prev = cur.people[person.id];
          const merged: Person = {
            ...person,
            photoUrl: hasPhotoField ? person.photoUrl : prev?.photoUrl,
          };
          const sameTopology =
            prev && prev.parentId === merged.parentId && prev.order === merged.order;
          const nextPeople = sameTopology
            ? { ...cur.people, [merged.id]: merged }
            : recomputeCodes({ ...cur.people, [merged.id]: merged }, cur.rootId);
          return { ...cur, people: nextPeople };
        });
      },
      onPersonDelete: (id) => {
        setState((cur) => {
          if (!cur.people[id]) return cur;
          const nextPeople: Record<string, Person> = {};
          for (const [k, v] of Object.entries(cur.people)) {
            if (k !== id) nextPeople[k] = v;
          }
          return { ...cur, people: recomputeCodes(nextPeople, cur.rootId) };
        });
      },
      onMetaUpsert: (metaPatch) => {
        setState((cur) => ({
          ...cur,
          meta: { ...cur.meta, ...metaPatch },
        }));
      },
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [initial]);

  // Debounced localStorage cache — keeps clicks & typing instant even with 267+ nodes & photos!
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // If quota exceeded due to large base64 photos, store lightweight text-only backup
        try {
          const slimPeople: Record<string, Person> = {};
          for (const [k, p] of Object.entries(state.people)) {
            slimPeople[k] = p.photoUrl ? { ...p, photoUrl: undefined } : p;
          }
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ ...state, people: slimPeople })
          );
        } catch {
          // ignore
        }
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [state]);

  const pushHistory = useCallback((cur: FamilyTreeState) => {
    setHistory((prev) => [
      ...prev.slice(-29),
      { meta: { ...cur.meta }, people: JSON.parse(JSON.stringify(cur.people)) },
    ]);
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setState((cur) => {
        const next: FamilyTreeState = {
          ...cur,
          meta: last.meta,
          people: last.people,
        };
        void runCloudTask(() => replaceAllCloudTree(next));
        return next;
      });
      notify('Reverted last change');
      return prev.slice(0, -1);
    });
  }, [notify, runCloudTask]);

  // Keyboard shortcuts: Ctrl+Z undo, Escape close menus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isInput) {
        e.preventDefault();
        handleUndo();
      } else if (e.key === 'Escape') {
        setExportMenuOpen(false);
        setSearchOpen(false);
        if (!isInput) setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo]);

  // Related family focus set: selected + ancestors + all descendants + close siblings (depth >= 2)
  const { relatedIds, lineageEdgeIds, directChildIds } = useMemo(() => {
    const related = new Set<string>();
    const edges = new Set<string>();
    const directChildren = new Set<string>();

    if (!selectedId || !state.people[selectedId] || selectedId === state.rootId) {
      return {
        relatedIds: related,
        lineageEdgeIds: edges,
        directChildIds: directChildren,
      };
    }

    const ancList = getAncestors(state.people, selectedId);
    for (let i = 0; i < ancList.length; i++) {
      const a = ancList[i];
      related.add(a.id);
      if (i > 0) {
        edges.add(`${ancList[i - 1].id}->${a.id}`);
      }
    }

    const kids = getChildren(state.people, selectedId, true);
    for (const k of kids) {
      directChildren.add(k.id);
      related.add(k.id);
      edges.add(`${selectedId}->${k.id}`);
    }

    const descIds = getAllDescendantIds(state.people, selectedId);
    for (const dId of descIds) {
      related.add(dId);
      const person = state.people[dId];
      if (person?.parentId) {
        edges.add(`${person.parentId}->${dId}`);
      }
    }

    const depth = getGenerationDepth(state.people, selectedId);
    if (depth >= 2) {
      const sibs = getSiblings(state.people, selectedId, true);
      const parentId = state.people[selectedId].parentId;
      for (const s of sibs) {
        related.add(s.id);
        if (parentId) edges.add(`${parentId}->${s.id}`);
      }
    }

    return {
      relatedIds: related,
      lineageEdgeIds: edges,
      directChildIds: directChildren,
    };
  }, [selectedId, state.people, state.rootId]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return Object.values(state.people)
      .filter((p) => {
        return (
          p.name.toLowerCase().includes(q) ||
          (p.spouse?.toLowerCase().includes(q) ?? false) ||
          (p.englishName?.toLowerCase().includes(q) ?? false) ||
          p.code.toLowerCase() === q ||
          p.code.toLowerCase().startsWith(q)
        );
      })
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
      .slice(0, 12);
  }, [searchQuery, state.people]);

  const searchMatchIds = useMemo(
    () => new Set(searchQuery.trim() ? searchResults.map((p) => p.id) : []),
    [searchQuery, searchResults]
  );

  // Decoupled from selection/highlights so clicking ANY person is 350x faster (zero relayout!)
  const layout = useMemo(
    () => computeTreeLayout(state, collapsedIds, viewMode),
    [state, collapsedIds, viewMode]
  );

  const stats = useMemo(() => getTreeStats(state), [state]);

  const expandAncestorsOf = useCallback(
    (personId: string) => {
      const ancs = getAncestors(state.people, personId);
      setCollapsedIds((prev) => {
        let changed = false;
        const next = new Set(prev);
        for (const a of ancs) {
          if (next.has(a.id)) {
            next.delete(a.id);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    [state.people]
  );

  const handleSelectPerson = useCallback(
    (id: string) => {
      if (!state.people[id]) return;
      expandAncestorsOf(id);
      setEditOnOpen(false);
      setSelectedId(id);
      setStudioParentId(id);
      if (window.innerWidth <= 768) {
        setStudioOpen(false);
        setSearchOpen(false);
        setExportMenuOpen(false);
      }
      requestAnimationFrame(() => {
        canvasRef.current?.focusNode(id, id === state.rootId ? 0.65 : 0.85);
      });
    },
    [expandAncestorsOf, state.people, state.rootId]
  );

  const handleOpenSpotlight = useCallback((id: string) => {
    if (!state.people[id]) return;
    setSpotlightId(id);
  }, [state.people]);

  const handleOpenEditFromSpotlight = useCallback(
    (id: string) => {
      setSpotlightId(null);
      expandAncestorsOf(id);
      setEditOnOpen(true);
      setSelectedId(id);
      setStudioParentId(id);
      if (window.innerWidth <= 768) {
        setStudioOpen(false);
      }
      requestAnimationFrame(() => {
        canvasRef.current?.focusNode(id, id === state.rootId ? 0.65 : 0.85);
      });
    },
    [expandAncestorsOf, state.rootId]
  );

  const handleClearSelection = useCallback(() => setSelectedId(null), []);

  const handleToggleCollapse = useCallback((id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleCompactTwoGen = useCallback(() => {
    const next = new Set<string>();
    for (const p of Object.values(state.people)) {
      if (p.id === state.rootId) continue;
      const depth = getGenerationDepth(state.people, p.id);
      if (depth >= 2 && getChildren(state.people, p.id, true).length > 0) {
        next.add(p.id);
      }
    }
    setCollapsedIds(next);
    setTimeout(() => canvasRef.current?.fitToScreen(), 60);
    notify('Folded tree to poster overview');
  }, [state.people, state.rootId, notify]);

  const handleExpandAll = useCallback(() => {
    setCollapsedIds(new Set());
    setTimeout(() => canvasRef.current?.fitToScreen(), 60);
    notify('Expanded all generations');
  }, [notify]);

  const handleAddChild = useCallback(
    (
      parentId: string,
      data: { name: string; spouse?: string; englishName?: string; notes?: string }
    ): { id: string; code: string; name: string } => {
      const safeParentId = state.people[parentId] ? parentId : state.rootId;
      const newId = generatePersonId();
      let createdCode = '';

      setState((cur) => {
        pushHistory(cur);
        const siblings = getChildren(cur.people, safeParentId, true);
        const nextOrder = siblings.length + 1;
        const parent = cur.people[safeParentId];
        const code =
          safeParentId === cur.rootId ? `${nextOrder}` : `${parent.code}.${nextOrder}`;
        createdCode = code;

        const newPerson: Person = {
          id: newId,
          code,
          name: data.name,
          spouse: data.spouse,
          englishName: data.englishName,
          notes: data.notes,
          parentId: safeParentId,
          order: nextOrder,
          status: 'living',
          createdAt: Date.now(),
        };

        const recomputed = recomputeCodes(
          { ...cur.people, [newId]: newPerson },
          cur.rootId
        );
        createdCode = recomputed[newId]?.code ?? code;
        const savedPerson = recomputed[newId] ?? newPerson;
        void runCloudTask(() => upsertCloudPeople([savedPerson]));

        return {
          ...cur,
          people: recomputed,
        };
      });

      // Ensure parent branch is expanded so the new node pops right in visibly
      setCollapsedIds((prev) => {
        const next = new Set(prev);
        for (const a of getAncestors(state.people, safeParentId)) {
          next.delete(a.id);
        }
        next.delete(safeParentId);
        return next;
      });

      setJustAddedId(newId);
      window.setTimeout(() => setJustAddedId((id) => (id === newId ? null : id)), 1200);
      notify(`Added ${data.name} to tree`);

      window.setTimeout(() => {
        canvasRef.current?.focusNode(newId, 0.85);
      }, 120);

      return { id: newId, code: createdCode || 'new', name: data.name };
    },
    [pushHistory, runCloudTask, state.people, state.rootId, notify]
  );

  const handleUpdatePerson = useCallback(
    (id: string, patch: Partial<Person>) => {
      setState((cur) => {
        const existing = cur.people[id];
        if (!existing) return cur;
        pushHistory(cur);

        let nextParentId = existing.parentId;
        if (patch.parentId !== undefined && id !== cur.rootId) {
          // Guard against setting parent to self or own descendant
          const forbidden = getAllDescendantIds(cur.people, id);
          forbidden.add(id);
          if (patch.parentId && !forbidden.has(patch.parentId) && cur.people[patch.parentId]) {
            nextParentId = patch.parentId;
          }
        }

        const updated: Record<string, Person> = {
          ...cur.people,
          [id]: {
            ...existing,
            ...patch,
            parentId: nextParentId,
          },
        };
        const hasPhotoPatch = 'photoUrl' in patch;
        const recomputed = recomputeCodes(updated, cur.rootId);
        const changed =
          nextParentId !== existing.parentId
            ? Object.values(recomputed).filter((p) => {
                const prev = cur.people[p.id];
                return !prev || prev.code !== p.code || prev.order !== p.order || p.id === id;
              })
            : [recomputed[id]];
        void runCloudTask(() => upsertCloudPeople(changed, { includePhoto: hasPhotoPatch }));

        return {
          ...cur,
          people: recomputed,
        };
      });
      notify('Saved changes');
    },
    [pushHistory, runCloudTask, notify]
  );

  const handleUpdateMeta = useCallback(
    (title: string, subtitle: string) => {
      setState((cur) => {
        const nextMeta = { ...cur.meta, title, subtitle };
        void runCloudTask(() => upsertCloudMeta(nextMeta));
        return {
          ...cur,
          meta: nextMeta,
        };
      });
    },
    [runCloudTask]
  );

  const handleDeletePerson = useCallback(
    (id: string) => {
      if (id === state.rootId) return;
      setState((cur) => {
        pushHistory(cur);
        const toRemove = getAllDescendantIds(cur.people, id);
        toRemove.add(id);
        const nextPeople: Record<string, Person> = {};
        for (const [k, v] of Object.entries(cur.people)) {
          if (!toRemove.has(k)) nextPeople[k] = v;
        }
        const recomputed = recomputeCodes(nextPeople, cur.rootId);
        const shifted = Object.values(recomputed).filter((p) => {
          const prev = cur.people[p.id];
          return prev && (prev.code !== p.code || prev.order !== p.order);
        });
        void runCloudTask(async () => {
          await deleteCloudPeople(Array.from(toRemove));
          if (shifted.length > 0) await upsertCloudPeople(shifted);
        });
        return {
          ...cur,
          people: recomputed,
        };
      });
      setSelectedId(null);
      notify('Deleted person');
    },
    [pushHistory, runCloudTask, state.rootId, notify]
  );

  const handleBulkMergeOutline = useCallback(
    (rawText: string): number => {
      const items = parseOutlineText(rawText);
      if (items.length === 0) return 0;

      // Sort shallower codes first so parents exist before children
      items.sort((a, b) => a.code.split('.').length - b.code.split('.').length);
      let count = 0;

      setState((cur) => {
        pushHistory(cur);
        const nextPeople: Record<string, Person> = { ...cur.people };
        const touchedIds = new Set<string>();
        const codeMap: Record<string, string> = { root: cur.rootId };
        for (const p of Object.values(nextPeople)) {
          codeMap[p.code] = p.id;
        }

        for (const item of items) {
          const existingId = codeMap[item.code];
          if (existingId && nextPeople[existingId]) {
            const ex = nextPeople[existingId];
            if (ex.name !== item.name || (ex.spouse ?? undefined) !== item.spouse) {
              nextPeople[existingId] = { ...ex, name: item.name, spouse: item.spouse };
              touchedIds.add(existingId);
              count += 1;
            }
          } else {
            const parts = item.code.split('.');
            const parentCode = parts.length > 1 ? parts.slice(0, -1).join('.') : 'root';
            const parentId = codeMap[parentCode] ?? cur.rootId;
            const order = parseInt(parts[parts.length - 1], 10) || 1;
            const newId = generatePersonId();
            nextPeople[newId] = {
              id: newId,
              code: item.code,
              name: item.name,
              spouse: item.spouse,
              parentId,
              order,
              status: 'living',
              createdAt: Date.now() + count,
            };
            codeMap[item.code] = newId;
            touchedIds.add(newId);
            count += 1;
          }
        }

        const recomputed = recomputeCodes(nextPeople, cur.rootId);
        const toSync = Array.from(touchedIds)
          .map((id) => recomputed[id])
          .filter(Boolean);
        void runCloudTask(() => upsertCloudPeople(toSync));

        return {
          ...cur,
          people: recomputed,
        };
      });

      return count;
    },
    [pushHistory, runCloudTask]
  );

  const handleSetSpouse = useCallback(
    (personId: string, spouseName: string) => {
      const cleaned = spouseName.trim();
      setState((cur) => {
        const existing = cur.people[personId];
        if (!existing) return cur;
        pushHistory(cur);
        const updatedPerson = {
          ...existing,
          spouse: cleaned || undefined,
        };
        const updatedPeople = {
          ...cur.people,
          [personId]: updatedPerson,
        };
        const nextMeta =
          personId === cur.rootId
            ? {
                ...cur.meta,
                title: cleaned ? `${existing.name} - ${cleaned}` : existing.name,
              }
            : cur.meta;
        void runCloudTask(async () => {
          await upsertCloudPeople([updatedPerson]);
          if (personId === cur.rootId) await upsertCloudMeta(nextMeta);
        });
        return {
          ...cur,
          meta: nextMeta,
          people: updatedPeople,
        };
      });
      setJustAddedId(personId);
      window.setTimeout(() => setJustAddedId((id) => (id === personId ? null : id)), 1200);
      notify(cleaned ? `జంట పేరు "${cleaned}" సేవ్ అయింది` : 'జంట పేరు తీసివేయబడింది');
    },
    [pushHistory, runCloudTask, notify]
  );

  const handleOpenBulkStudio = useCallback((parentId: string) => {
    setStudioParentId(parentId);
    setStudioOpen(true);
    if (window.innerWidth <= 768) {
      setSelectedId(null);
    }
  }, []);

  const handleQuickAddChild = useCallback((parentId: string) => {
    setStudioParentId(parentId);
    setStudioOpen(true);
    if (window.innerWidth <= 768) {
      setSelectedId(null);
    } else {
      setSelectedId(parentId);
    }
  }, []);

  const handleChangeTheme = useCallback(
    (theme: CosmicTheme) => {
      setState((cur) => {
        const nextMeta = { ...cur.meta, theme };
        void runCloudTask(() => upsertCloudMeta(nextMeta));
        return {
          ...cur,
          meta: nextMeta,
        };
      });
    },
    [runCloudTask]
  );

  const handleExportPng = async () => {
    setExportMenuOpen(false);
    notify('Rendering golden cosmic poster...');
    try {
      await exportTreeAsPng(state, layout);
      notify('Downloaded PNG poster');
    } catch {
      notify('Poster export failed in this browser');
    }
  };

  const handleExportJson = () => {
    setExportMenuOpen(false);
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'marni-family-tree-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Downloaded JSON backup');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as FamilyTreeState;
        if (!parsed.people || !parsed.rootId || !parsed.people[parsed.rootId]) {
          notify('Invalid family tree JSON file');
          return;
        }
        pushHistory(state);
        setState(parsed);
        void runCloudTask(() => replaceAllCloudTree(parsed));
        setCollapsedIds(new Set());
        setTimeout(() => canvasRef.current?.fitToScreen(), 100);
        notify(`Imported ${Object.keys(parsed.people).length} people`);
      } catch {
        notify('Could not parse JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetSeed = () => {
    setExportMenuOpen(false);
    if (
      isCloudConfigured &&
      !window.confirm(
        'This will reset the SHARED family tree for EVERYONE back to the original 44 Sheet 1 entries. Continue?'
      )
    ) {
      return;
    }
    pushHistory(state);
    const fresh = buildInitialTreeState();
    setState(fresh);
    void runCloudTask(() => replaceAllCloudTree(fresh));
    setCollapsedIds(new Set());
    setSelectedId(null);
    setTimeout(() => canvasRef.current?.fitToScreen(), 100);
    notify('Restored full Pages 1–5 lineage');
  };

  const toggleViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    setTimeout(() => canvasRef.current?.fitToScreen(), 80);
  };

  const activeTheme: CosmicTheme = state.meta.theme ?? 'emerald-aurora';

  return (
    <div className="app-shell">
      <div className="cosmic-backdrop" />
      <Starfield theme={activeTheme} />

      {/* Ultra-fast viewport-culled Canvas 2D renderer */}
      <TreeCanvas
        ref={canvasRef}
        state={state}
        layout={layout}
        selectedId={selectedId}
        relatedIds={relatedIds}
        lineageEdgeIds={lineageEdgeIds}
        directChildIds={directChildIds}
        searchMatchIds={searchMatchIds}
        justAddedId={justAddedId}
        onSelectNode={handleSelectPerson}
        onOpenSpotlight={handleOpenSpotlight}
        onClearSelection={handleClearSelection}
        onToggleCollapse={handleToggleCollapse}
        onQuickAddChild={handleQuickAddChild}
        onScaleChange={setZoomScale}
      />

      {/* Minimal Floating Top-Left Member Counter + Live Sync Dot */}
      <div className="glass-bar topbar-left">
        <div className="stats-pill" style={{ paddingLeft: 6 }}>
          <span className="stats-primary">{stats.descendants} Members</span>
          <span className="stats-secondary">
            <span
              className={`sync-dot ${syncStatus}`}
              title={
                syncStatus === 'live'
                  ? 'Live shared sync active'
                  : syncStatus === 'syncing'
                    ? 'Syncing with Supabase...'
                    : syncStatus === 'error'
                      ? 'Cloud sync error — saved locally'
                      : 'Local browser storage only'
              }
            />
            {syncStatus === 'live'
              ? 'Live shared'
              : syncStatus === 'syncing'
                ? 'Syncing…'
                : syncStatus === 'error'
                  ? 'Offline cache'
                  : `${stats.generations} Gen`}
          </span>
        </div>
      </div>

      {/* Minimal Floating Top-Right Toolbar */}
      <div
        className={`glass-bar topbar-right ${selectedId ? 'shifted' : ''}`}
      >
        {/* Expandable Search */}
        <div style={{ position: 'relative' }}>
          {searchOpen ? (
            <div className="search-inline-wrap">
              <input
                className="field-input search-input"
                placeholder="Search name or 1.1.2..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
              <button
                type="button"
                className="btn-icon toolbar-icon-sm"
                onClick={() => {
                  setSearchQuery('');
                  setSearchOpen(false);
                }}
                aria-label="Close search"
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn-icon"
              title="Search family member or code"
              aria-label="Search family"
              onClick={() => {
                setSearchOpen(true);
                setExportMenuOpen(false);
              }}
            >
              <Search size={15} />
            </button>
          )}

          {searchOpen && searchQuery.trim() && (
            <div className="glass-panel search-dropdown">
              {searchResults.length === 0 ? (
                <div style={{ padding: 12, fontSize: 12.5, color: 'var(--ink-muted)', textAlign: 'center' }}>
                  No match for &ldquo;{searchQuery}&rdquo;
                </div>
              ) : (
                searchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      handleSelectPerson(p.id);
                      setSearchOpen(false);
                    }}
                    className="search-result-btn"
                  >
                    <span>
                      <strong style={{ color: 'var(--gold-bright)', marginRight: 5 }}>
                        {p.id === state.rootId ? 'Root' : `${p.code}.`}
                      </strong>
                      {p.name}
                    </span>
                    {(p.spouse || p.englishName) && (
                      <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        {p.spouse ? `/ ${p.spouse}` : p.englishName}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Desktop inline view / fold controls (tucked into menu on phones for zero overlap) */}
        <div className="desktop-only-controls">
          <button
            type="button"
            className={`btn-ghost ${viewMode === 'celestial' ? 'active' : ''}`}
            style={{ padding: '6px 10px', fontSize: 12 }}
            onClick={() => toggleViewMode('celestial')}
            title="Celestial 2-row poster layout"
          >
            <Sparkles size={13} /> Arc
          </button>
          <button
            type="button"
            className={`btn-ghost ${viewMode === 'cascade' ? 'active' : ''}`}
            style={{ padding: '6px 10px', fontSize: 12 }}
            onClick={() => toggleViewMode('cascade')}
            title="Wide horizontal multi-generation tree"
          >
            <GitBranch size={13} /> Wide
          </button>

          <button
            type="button"
            className="btn-icon"
            title="Fold to compact 2-generation poster view"
            onClick={handleCompactTwoGen}
          >
            <FoldVertical size={15} />
          </button>
          <button
            type="button"
            className="btn-icon"
            title="Expand all generations"
            onClick={handleExpandAll}
          >
            <UnfoldVertical size={15} />
          </button>

          <button
            type="button"
            className="btn-icon"
            title="Undo last change (Ctrl+Z)"
            disabled={history.length === 0}
            onClick={handleUndo}
          >
            <Undo2 size={15} />
          </button>
        </div>

        {/* Theme + View + Export Menu */}
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className={`btn-ghost ${exportMenuOpen ? 'active' : ''}`}
            style={{ padding: '6px 9px', fontSize: 12 }}
            aria-label="Menu and export options"
            onClick={() => {
              setExportMenuOpen((v) => !v);
              setSearchOpen(false);
            }}
          >
            <Palette size={14} className="mobile-only-inline" />
            <Download size={13} className="desktop-only-inline" />
            <ChevronDown size={12} />
          </button>

          {exportMenuOpen && (
            <div className="glass-panel menu-dropdown">
              {/* Mobile view & fold actions */}
              <div className="mobile-menu-section">
                <div className="menu-section-label">Layout</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, marginBottom: 6 }}>
                  <button
                    type="button"
                    className={`btn-ghost ${viewMode === 'celestial' ? 'active' : ''}`}
                    style={{ fontSize: 12, padding: '8px' }}
                    onClick={() => {
                      toggleViewMode('celestial');
                      setExportMenuOpen(false);
                    }}
                  >
                    <Sparkles size={13} /> Arc
                  </button>
                  <button
                    type="button"
                    className={`btn-ghost ${viewMode === 'cascade' ? 'active' : ''}`}
                    style={{ fontSize: 12, padding: '8px' }}
                    onClick={() => {
                      toggleViewMode('cascade');
                      setExportMenuOpen(false);
                    }}
                  >
                    <GitBranch size={13} /> Wide
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ fontSize: 12, padding: '8px' }}
                    onClick={() => {
                      handleCompactTwoGen();
                      setExportMenuOpen(false);
                    }}
                  >
                    <FoldVertical size={13} /> Fold
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ fontSize: 12, padding: '8px' }}
                    onClick={() => {
                      handleExpandAll();
                      setExportMenuOpen(false);
                    }}
                  >
                    <UnfoldVertical size={13} /> Expand
                  </button>
                </div>
                <div className="menu-divider" />
              </div>

              {/* Cosmic Background Theme Picker */}
              <div className="menu-section-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <Palette size={12} /> Background
              </div>
              <div className="theme-grid">
                {COSMIC_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`theme-chip ${activeTheme === t.id ? 'active' : ''}`}
                    onClick={() => handleChangeTheme(t.id)}
                  >
                    <span className="theme-swatch" style={{ background: t.swatch }} />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              <div className="menu-divider" />

              <button
                type="button"
                className="btn-ghost menu-item-btn"
                onClick={handleExportPng}
              >
                <Download size={14} color="#fae3a2" /> Save Poster (PNG)
              </button>
              <button
                type="button"
                className="btn-ghost menu-item-btn"
                onClick={handleExportJson}
              >
                <FileJson size={14} color="#fae3a2" /> Export Backup (JSON)
              </button>
              <button
                type="button"
                className="btn-ghost menu-item-btn"
                onClick={() => {
                  setExportMenuOpen(false);
                  fileInputRef.current?.click();
                }}
              >
                <Upload size={14} color="#fae3a2" /> Import Backup (JSON)
              </button>
              <button
                type="button"
                className="btn-ghost menu-item-btn"
                onClick={() => {
                  setState((cur) => {
                    const nextMeta = { ...cur.meta, showChildDeath: !cur.meta.showChildDeath };
                    void runCloudTask(() => upsertCloudMeta(nextMeta));
                    return {
                      ...cur,
                      meta: nextMeta,
                    };
                  });
                  setExportMenuOpen(false);
                }}
              >
                {state.meta.showChildDeath ? (
                  <EyeOff size={14} color="#cbc0a6" />
                ) : (
                  <Eye size={14} color="#cbc0a6" />
                )}
                {state.meta.showChildDeath ? 'Hide "Child death"' : 'Show "Child death"'}
              </button>
              <div className="menu-divider" />
              <button
                type="button"
                className="btn-ghost menu-item-btn"
                style={{ color: '#e8a87c' }}
                onClick={handleResetSeed}
              >
                <RotateCcw size={14} /> Reset to Pages 1–5
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Hidden file input for JSON import */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        style={{ display: 'none' }}
        onChange={handleImportJson}
      />

      {/* Parallel Telugu Voice & Quick Entry Studio (opens via node "+" or PersonInspector) */}
      {studioOpen && (
        <EntryStudio
          state={state}
          defaultParentId={studioParentId}
          onClose={() => setStudioOpen(false)}
          onAddChild={handleAddChild}
          onSetSpouse={handleSetSpouse}
          onBulkMergeOutline={handleBulkMergeOutline}
          onUndo={handleUndo}
          canUndo={history.length > 0}
          onFocusPerson={handleSelectPerson}
          onNotify={notify}
        />
      )}

      {/* Interactive Person Details & Children / Spouse Drawer */}
      {selectedId && state.people[selectedId] && (
        <PersonInspector
          state={state}
          personId={selectedId}
          initialEditMode={editOnOpen}
          onClose={() => {
            setEditOnOpen(false);
            setSelectedId(null);
          }}
          onSelectPerson={handleSelectPerson}
          onOpenSpotlight={handleOpenSpotlight}
          onAddChild={handleAddChild}
          onUpdatePerson={handleUpdatePerson}
          onUpdateMeta={handleUpdateMeta}
          onDeletePerson={handleDeletePerson}
          onOpenBulkStudio={handleOpenBulkStudio}
        />
      )}

      {/* Full-Screen Blurred-Backdrop Photo Spotlight Pop-Out (70% photo / 30% details) */}
      {spotlightId && state.people[spotlightId] && (
        <PersonSpotlightModal
          state={state}
          personId={spotlightId}
          onClose={() => setSpotlightId(null)}
          onOpenDetails={(id) => {
            setSpotlightId(null);
            handleSelectPerson(id);
          }}
          onOpenEdit={handleOpenEditFromSpotlight}
          onSelectPerson={(id) => {
            setSpotlightId(null);
            handleSelectPerson(id);
          }}
        />
      )}

      {/* Bottom-Left Zoom Controls (+ mobile Undo button) */}
      <div className="glass-bar zoom-bar">
        <button
          type="button"
          className="btn-icon toolbar-icon-sm"
          onClick={() => canvasRef.current?.zoomBy(0.84)}
          title="Zoom out"
          aria-label="Zoom out"
        >
          <Minus size={14} />
        </button>
        <span className="zoom-label">{Math.round(zoomScale * 100)}%</span>
        <button
          type="button"
          className="btn-icon toolbar-icon-sm"
          onClick={() => canvasRef.current?.zoomBy(1.18)}
          title="Zoom in"
          aria-label="Zoom in"
        >
          <Plus size={14} />
        </button>
        <button
          type="button"
          className="btn-icon toolbar-icon-sm"
          style={{ marginLeft: 2 }}
          onClick={() => canvasRef.current?.fitToScreen()}
          title="Fit entire tree on screen"
          aria-label="Fit entire tree"
        >
          <Maximize2 size={13} />
        </button>
        {history.length > 0 && (
          <button
            type="button"
            className="btn-icon toolbar-icon-sm mobile-only-flex"
            style={{ marginLeft: 2 }}
            onClick={handleUndo}
            title="Undo last change"
            aria-label="Undo"
          >
            <Undo2 size={13} />
          </button>
        )}
      </div>

      {/* Subtle hint pill */}
      {!studioOpen && (
        <div className="glass-bar hint-pill">
          {selectedId && selectedId !== state.rootId
            ? 'Showing related family · Click empty sky to show everyone'
            : 'Click any person to focus their family · Drag to pan · Scroll to zoom'}
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div className="toast-banner" role="status" aria-live="polite">
          <Sparkles size={14} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
