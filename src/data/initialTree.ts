import { FamilyTreeState, Person } from '../types';

const now = Date.now();

interface SeedEntry {
  code: string;
  name: string;
  spouse?: string;
  notes?: string;
  status?: Person['status'];
  gender?: Person['gender'];
  englishName?: string;
}

const SEED_ENTRIES: SeedEntry[] = [
  // Generation 1 (1..11) transcribed from uploaded sheet 1
  { code: '1', name: 'మార్ని తాతయ్య', spouse: 'సత్తెమ్మ', englishName: 'Marni Tathayya / Sattemma', gender: 'male' },
  { code: '2', name: 'మార్ని నాగన్న', spouse: 'పాపాయమ్మ', englishName: 'Marni Naganna / Papayamma', gender: 'male' },
  { code: '3', name: 'మార్ని వీర్రాజు', spouse: 'బుల్లెమ్మ', englishName: 'Marni Veerraju / Bullemma', gender: 'male' },
  { code: '4', name: 'మార్ని వెంకట్రావు (గురువులు)', englishName: 'Marni Venkatrao (Guruvulu)', gender: 'male' },
  { code: '5', name: 'నూనె వీరమ్మ', spouse: 'వెంకన్న', englishName: 'Noone Veeramma / Venkanna', gender: 'female' },
  {
    code: '6',
    name: 'గోదమ్మన్న',
    englishName: 'Godammanna',
    notes: 'Handwritten sheet shows గోదమ్మన్న (reference image 2 lists గొంతానమ్మ). Tap Edit to confirm.',
  },
  { code: '7', name: 'గుణ్ణం సుబ్బాయమ్మ', spouse: 'సత్యం', englishName: 'Gunnam Subbayamma / Satyam', gender: 'female' },
  { code: '8', name: 'పుట్టా నరసమ్మ', spouse: 'అచ్చన్న', englishName: 'Putta Narasamma / Achanna', gender: 'female' },
  { code: '9', name: 'బొడ్డు సత్తెమ్మ', englishName: 'Boddu Sattemma', gender: 'female' },
  { code: '10', name: 'బొప్పన మాలచ్చమ్మ', spouse: 'సత్యం', englishName: 'Boppana Malachamma / Satyam', gender: 'female' },
  { code: '11', name: 'Child death', status: 'child_death', notes: 'Marked as "11. Child death" on handwritten sheet 1.' },

  // Branch 1 descendants
  { code: '1.1', name: 'మార్ని వీర్రాజు', englishName: 'Marni Veerraju', gender: 'male' },
  { code: '1.2', name: 'మార్ని సుబ్బారావు', englishName: 'Marni Subbarao', gender: 'male' },
  { code: '1.3', name: 'బొప్పన రాఘవ', englishName: 'Boppana Raghava' },
  { code: '1.4', name: 'యరమాటి అమ్మాయి', englishName: 'Yaramati Ammayi', gender: 'female' },

  { code: '1.1.1', name: 'త్సలికి వీరలక్ష్మి', englishName: 'Tsaliki Veeralakshmi', gender: 'female', notes: 'Verify surname spelling from sheet 1.' },
  { code: '1.1.2', name: 'మార్ని తాతయ్య (బాబి)', englishName: 'Marni Tathayya (Babi)', gender: 'male' },

  { code: '1.1.1.1', name: 'త్సలికి సత్య సుదర్శిని', englishName: 'Tsaliki Satya Sudarshini', gender: 'female' },
  { code: '1.1.1.2', name: 'త్సలికి శ్రీనివాస్', englishName: 'Tsaliki Srinivas', gender: 'male' },

  { code: '1.1.1.1.1', name: 'మార్ని మధులిక', englishName: 'Marni Madhulika', gender: 'female' },
  { code: '1.1.1.1.2', name: 'మార్ని నిహారిక', englishName: 'Marni Niharika', gender: 'female' },

  { code: '1.1.1.2.1', name: 'త్సలికి శ్రీ లయ', englishName: 'Tsaliki Sri Laya', gender: 'female' },
  { code: '1.1.1.2.2', name: 'త్సలికి అద్విత', englishName: 'Tsaliki Advitha', gender: 'female' },

  { code: '1.3.1', name: 'అప్పసాని అమ్మలు', englishName: 'Appasani Ammalu', gender: 'female' },
  { code: '1.3.2', name: 'వరమ్మ', englishName: 'Varamma', gender: 'female' },
  { code: '1.3.3', name: 'సత్యవేణి', englishName: 'Satyaveni', gender: 'female' },

  { code: '1.3.1.1', name: 'అప్పసాని సత్య', englishName: 'Appasani Satya' },
  { code: '1.3.1.2', name: 'అప్పసాని వెంకటేష్', englishName: 'Appasani Venkatesh', gender: 'male' },
  { code: '1.3.1.2.1', name: 'అప్పసాని సత్య కొడుకు', englishName: 'Appasani Satya son', notes: 'Listed under 1.3.1.2.1 on sheet 1.' },

  { code: '1.3.2.1', name: 'వరమ్మ కొడుకు 1', englishName: 'Varamma son 1', gender: 'male' },
  { code: '1.3.2.2', name: 'వరమ్మ కొడుకు 2', englishName: 'Varamma son 2', gender: 'male' },

  { code: '1.3.3.1', name: 'సత్యవేణి కొడుకు 1', englishName: 'Satyaveni son 1', gender: 'male' },
  { code: '1.3.3.2', name: 'సత్యవేణి కొడుకు 2', englishName: 'Satyaveni son 2', gender: 'male' },

  // Branch 2 descendants
  { code: '2.1', name: 'మార్ని వీర్రాజు', englishName: 'Marni Veerraju', gender: 'male' },
  { code: '2.2', name: 'మార్ని వెంకట్రావు', englishName: 'Marni Venkatrao', gender: 'male' },
  { code: '2.3', name: 'పుట్టా రాఘవ', englishName: 'Putta Raghava' },

  { code: '2.1.1', name: 'మార్ని నాగబాబు', englishName: 'Marni Nagababu', gender: 'male' },
  { code: '2.1.2', name: 'మార్ని వీరబాబు', englishName: 'Marni Veerababu', gender: 'male' },
  { code: '2.1.3', name: 'కంటిపూడి లక్ష్మి', englishName: 'Kantipudi Lakshmi', gender: 'female' },

  { code: '2.1.1.1', name: 'మార్ని రమేష్', englishName: 'Marni Ramesh', gender: 'male' },

  { code: '2.1.2.1', name: 'రాయుడు రమ', englishName: 'Rayudu Rama', gender: 'female' },
  { code: '2.1.2.2', name: 'యమ్మాళ్ళ మోహిని', englishName: 'Yammalla Mohini', gender: 'female', notes: 'Verify surname spelling from sheet 1.' },

  { code: '2.1.2.1.1', name: 'రాయుడు విహాన్', englishName: 'Rayudu Vihaan', notes: 'Handwritten sheet 1 looks like విహోతల్ / విహాన్ — tap Edit to confirm.' },
  { code: '2.1.2.1.2', name: 'రాయుడు జసి', englishName: 'Rayudu Jasi', notes: 'Handwritten sheet 1 reads జసి — tap Edit to confirm.' },
];

export function buildInitialTreeState(): FamilyTreeState {
  const rootId = 'root';
  const people: Record<string, Person> = {
    [rootId]: {
      id: rootId,
      code: 'root',
      name: 'మార్ని సుబ్బన్న',
      spouse: 'మార్ని మేడింటి అమ్మాయి',
      englishName: 'Marni Subbanna & Marni Medinti Ammayi',
      parentId: null,
      order: 0,
      notes: 'మూల పురుషుడు & వంశ మాత (Root founders of the Marni family lineage).',
      createdAt: now,
    },
  };

  const codeToId: Record<string, string> = { root: rootId };

  for (let i = 0; i < SEED_ENTRIES.length; i++) {
    const entry = SEED_ENTRIES[i];
    const id = `p_${entry.code.replace(/\./g, '_')}`;
    const parts = entry.code.split('.');
    const parentCode = parts.length > 1 ? parts.slice(0, -1).join('.') : 'root';
    const order = parseInt(parts[parts.length - 1], 10) || i + 1;

    codeToId[entry.code] = id;
    people[id] = {
      id,
      code: entry.code,
      name: entry.name,
      englishName: entry.englishName,
      spouse: entry.spouse,
      parentId: codeToId[parentCode] ?? rootId,
      order,
      notes: entry.notes,
      status: entry.status ?? 'living',
      gender: entry.gender ?? '',
      createdAt: now + i,
    };
  }

  return {
    meta: {
      title: 'మార్ని సుబ్బన్న - మార్ని మేడింటి అమ్మాయి',
      subtitle: 'వంశ వృక్షం',
      showChildDeath: true,
      defaultExpandDepth: 10,
      theme: 'emerald-aurora',
    },
    people,
    rootId,
  };
}
