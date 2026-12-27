export type ViewMode = 'celestial' | 'cascade';

export type CosmicTheme = 'nebula-gold' | 'emerald-aurora' | 'royal-crimson' | 'obsidian';

export interface Person {
  id: string;
  /** Dotted lineage code like "1", "1.1", "1.1.2" (root uses "root") */
  code: string;
  name: string;
  englishName?: string;
  spouse?: string;
  parentId: string | null;
  order: number;
  birthYear?: string;
  location?: string;
  occupation?: string;
  phone?: string;
  notes?: string;
  gender?: 'male' | 'female' | 'other' | '';
  status?: 'living' | 'deceased' | 'child_death';
  /** Custom label displayed above children row (e.g. "చదివిన అబ్బాయిలు:") */
  childrenLabel?: string;
  createdAt: number;
}

export interface TreeMeta {
  title: string;
  subtitle: string;
  showChildDeath: boolean;
  defaultExpandDepth: number;
  theme?: CosmicTheme;
}

export interface FamilyTreeState {
  meta: TreeMeta;
  people: Record<string, Person>;
  rootId: string;
}

export interface LayoutNode {
  person: Person;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  branchRootIndex: number; // 0-based index of top-level ancestor (for celestial row placement)
  hasChildren: boolean;
  isCollapsed: boolean;
  childCount: number;
  descendantCount: number;
  /** Whether node belongs to upper row (1..5) or lower row (6..11) in Celestial View */
  rowBand?: 'root' | 'upper' | 'lower';
}

export interface LayoutEdge {
  id: string;
  fromId: string;
  toId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  kind: 'root-upper' | 'root-lower' | 'branch';
  highlight?: boolean;
}

export interface TreeLayout {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  width: number;
  height: number;
  bannerX: number;
  bannerY: number;
  bannerW: number;
  bannerH: number;
  dividerY?: number;
}

export interface HistorySnapshot {
  meta: TreeMeta;
  people: Record<string, Person>;
}
