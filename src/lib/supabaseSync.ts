import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { CosmicTheme, FamilyTreeState, Person, TreeMeta } from '../types';
import { recomputeCodes } from '../utils/treeUtils';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isCloudConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    SUPABASE_URL.startsWith('http') &&
    !SUPABASE_URL.includes('YOUR_PROJECT_REF')
);

let client: SupabaseClient | null = null;
let photoColumnAvailable: boolean | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isCloudConfigured) return null;
  if (!client) {
    client = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      realtime: {
        params: { eventsPerSecond: 10 },
      },
    });
  }
  return client;
}

const BASE_COLS =
  'id,code,name,english_name,spouse,parent_id,sort_order,birth_year,location,occupation,phone,notes,gender,status,created_at,updated_at';

interface DbPersonRow {
  id: string;
  code: string;
  name: string;
  english_name: string | null;
  spouse: string | null;
  parent_id: string | null;
  sort_order: number;
  birth_year: string | null;
  location: string | null;
  occupation: string | null;
  phone: string | null;
  notes: string | null;
  gender: string | null;
  status: string | null;
  photo_url?: string | null;
  created_at: number;
  updated_at: number;
}

interface DbMetaRow {
  id: string;
  title: string;
  subtitle: string;
  show_child_death: boolean;
  theme: string;
  updated_at: number;
}

function personToRow(p: Person, includePhoto: boolean): DbPersonRow {
  const row: DbPersonRow = {
    id: p.id,
    code: p.code,
    name: p.name,
    english_name: p.englishName ?? null,
    spouse: p.spouse ?? null,
    parent_id: p.parentId,
    sort_order: p.order,
    birth_year: p.birthYear ?? null,
    location: p.location ?? null,
    occupation: p.occupation ?? null,
    phone: p.phone ?? null,
    notes: p.notes ?? null,
    gender: p.gender ?? null,
    status: p.status ?? 'living',
    created_at: Number(p.createdAt) || Date.now(),
    updated_at: Date.now(),
  };
  if (includePhoto) {
    row.photo_url = p.photoUrl ?? null;
  }
  return row;
}

function rowToPerson(r: DbPersonRow): Person {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    englishName: r.english_name ?? undefined,
    spouse: r.spouse ?? undefined,
    parentId: r.parent_id ?? null,
    order: r.sort_order ?? 1,
    birthYear: r.birth_year ?? undefined,
    location: r.location ?? undefined,
    occupation: r.occupation ?? undefined,
    phone: r.phone ?? undefined,
    notes: r.notes ?? undefined,
    gender: (r.gender as Person['gender']) ?? '',
    status: (r.status as Person['status']) ?? 'living',
    photoUrl: r.photo_url ?? undefined,
    createdAt: Number(r.created_at) || Date.now(),
  };
}

function isMissingPhotoColumnError(message?: string): boolean {
  if (!message) return false;
  const low = message.toLowerCase();
  return low.includes('photo_url') && (low.includes('column') || low.includes('schema cache'));
}

function metaToRow(meta: TreeMeta): DbMetaRow {
  return {
    id: 'main',
    title: meta.title,
    subtitle: meta.subtitle,
    show_child_death: meta.showChildDeath,
    theme: meta.theme ?? 'emerald-aurora',
    updated_at: Date.now(),
  };
}

function rowToMeta(r: DbMetaRow, fallback: TreeMeta): TreeMeta {
  return {
    title: r.title || fallback.title,
    subtitle: r.subtitle || fallback.subtitle,
    showChildDeath: r.show_child_death ?? fallback.showChildDeath,
    defaultExpandDepth: fallback.defaultExpandDepth,
    theme: (r.theme as CosmicTheme) || fallback.theme || 'emerald-aurora',
  };
}

/**
 * Fast 2-stage loader:
 * Fetches lightweight columns (no base64 photos) so the tree paints in ~80ms even on slow 3G/4G!
 */
export async function loadOrSeedCloudTree(
  seedState: FamilyTreeState
): Promise<FamilyTreeState | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const [{ data: metaRows, error: metaErr }, { data: peopleRows, error: peopleErr }] =
    await Promise.all([
      sb.from('family_meta').select('*').eq('id', 'main').limit(1),
      sb.from('family_people').select(BASE_COLS),
    ]);

  if (metaErr || peopleErr) {
    throw new Error(metaErr?.message || peopleErr?.message || 'Failed to read cloud tree');
  }

  if (!peopleRows || peopleRows.length === 0) {
    const seedRows = Object.values(seedState.people).map((p) => personToRow(p, false));
    const { error: seedPeopleErr } = await sb.from('family_people').upsert(seedRows);
    if (seedPeopleErr) throw new Error(seedPeopleErr.message);

    const { error: seedMetaErr } = await sb.from('family_meta').upsert(metaToRow(seedState.meta));
    if (seedMetaErr) throw new Error(seedMetaErr.message);

    return seedState;
  }

  const peopleMap: Record<string, Person> = {};
  for (const r of peopleRows as DbPersonRow[]) {
    const p = rowToPerson(r);
    peopleMap[p.id] = p;
  }

  // Safely merge any newly pre-loaded seed entries missing from DB (never overwrites user edits)
  const missingSeedPeople: Person[] = [];
  for (const seedPerson of Object.values(seedState.people)) {
    if (!peopleMap[seedPerson.id]) {
      peopleMap[seedPerson.id] = seedPerson;
      missingSeedPeople.push(seedPerson);
    }
  }
  if (missingSeedPeople.length > 0) {
    void sb
      .from('family_people')
      .upsert(missingSeedPeople.map((p) => personToRow(p, false)));
  }

  const rootId =
    Object.values(peopleMap).find((p) => p.parentId === null)?.id ?? seedState.rootId;
  if (!peopleMap[rootId]) {
    peopleMap[rootId] = seedState.people[seedState.rootId];
  }

  const meta =
    metaRows && metaRows[0]
      ? rowToMeta(metaRows[0] as DbMetaRow, seedState.meta)
      : seedState.meta;

  return {
    meta,
    people: recomputeCodes(peopleMap, rootId),
    rootId,
  };
}

/** Background lazy photo loader — never blocks initial tree render! */
export async function loadCloudPhotos(): Promise<Record<string, string>> {
  const sb = getSupabaseClient();
  if (!sb || photoColumnAvailable === false) return {};

  const { data, error } = await sb
    .from('family_people')
    .select('id, photo_url')
    .not('photo_url', 'is', null);

  if (error) {
    if (isMissingPhotoColumnError(error.message)) {
      photoColumnAvailable = false;
      return {};
    }
    return {};
  }

  photoColumnAvailable = true;
  const photos: Record<string, string> = {};
  for (const row of (data ?? []) as { id: string; photo_url: string | null }[]) {
    if (row.photo_url) {
      photos[row.id] = row.photo_url;
    }
  }
  return photos;
}

export async function upsertCloudPeople(
  people: Person[],
  options?: { includePhoto?: boolean }
): Promise<{ photoColumnMissing?: boolean; photoSaved?: boolean }> {
  const sb = getSupabaseClient();
  if (!sb || people.length === 0) return {};

  // Always attempt photo_url when the user explicitly changes/uploads a photo
  // so adding the column in Supabase takes effect immediately without even needing a hard refresh.
  const wantPhoto = Boolean(options?.includePhoto);
  const { error } = await sb
    .from('family_people')
    .upsert(people.map((p) => personToRow(p, wantPhoto)));

  if (error) {
    if (wantPhoto && isMissingPhotoColumnError(error.message)) {
      photoColumnAvailable = false;
      const { error: retryErr } = await sb
        .from('family_people')
        .upsert(people.map((p) => personToRow(p, false)));
      if (retryErr) throw new Error(retryErr.message);
      return { photoColumnMissing: true };
    }
    throw new Error(error.message);
  }
  if (wantPhoto) photoColumnAvailable = true;
  return { photoSaved: wantPhoto };
}

export async function deleteCloudPeople(ids: string[]): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || ids.length === 0) return;
  const { error } = await sb.from('family_people').delete().in('id', ids);
  if (error) throw new Error(error.message);
}

export async function replaceAllCloudTree(state: FamilyTreeState): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  const { data: existing } = await sb.from('family_people').select('id');
  const nextIds = new Set(Object.keys(state.people));
  const toDelete = (existing ?? [])
    .map((r: { id: string }) => r.id)
    .filter((id: string) => !nextIds.has(id));

  await upsertCloudPeople(Object.values(state.people), {
    includePhoto: photoColumnAvailable === true,
  });
  if (toDelete.length > 0) {
    await deleteCloudPeople(toDelete);
  }
  await upsertCloudMeta(state.meta);
}

export async function upsertCloudMeta(meta: TreeMeta): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  const { error } = await sb.from('family_meta').upsert(metaToRow(meta));
  if (error) throw new Error(error.message);
}

export function subscribeToCloudChanges(callbacks: {
  onPersonUpsert: (person: Person, hasPhotoField: boolean) => void;
  onPersonDelete: (id: string) => void;
  onMetaUpsert: (meta: Partial<TreeMeta>) => void;
}): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};

  const channel = sb
    .channel('marni-family-live')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'family_people' },
      (payload) => {
        const raw = payload.new as DbPersonRow;
        callbacks.onPersonUpsert(rowToPerson(raw), 'photo_url' in raw);
      }
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'family_people' },
      (payload) => {
        const raw = payload.new as DbPersonRow;
        callbacks.onPersonUpsert(rowToPerson(raw), 'photo_url' in raw);
      }
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'family_people' },
      (payload) => {
        const id = (payload.old as { id?: string })?.id;
        if (id) callbacks.onPersonDelete(id);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'family_meta' },
      (payload) => {
        if (payload.new && typeof payload.new === 'object') {
          const r = payload.new as DbMetaRow;
          callbacks.onMetaUpsert({
            title: r.title,
            subtitle: r.subtitle,
            showChildDeath: r.show_child_death,
            theme: (r.theme as CosmicTheme) || 'emerald-aurora',
          });
        }
      }
    )
    .subscribe();

  return () => {
    sb.removeChannel(channel);
  };
}
