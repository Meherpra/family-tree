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
  // =========================================================================
  // PAGE 1 — Generation 1 (1..11) + Branch 1 + Branch 2.1
  // =========================================================================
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

  // Branch 1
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

  // Branch 2 (Page 1 + Page 2)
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

  // =========================================================================
  // PAGE 2 — Branch 2.2, 2.3 + Branch 4 + Branch 5.1, 5.2 (partial)
  // =========================================================================
  { code: '2.2.1', name: 'మేదరమాటి పద్మ', gender: 'female' },
  { code: '2.2.2', name: 'మార్ని శ్రీను', gender: 'male' },
  { code: '2.2.1.1', name: 'మేదరమాటి ముకేష్', gender: 'male' },
  { code: '2.2.1.2', name: 'ఉండవిల్లి సాయి గీత', gender: 'female' },
  { code: '2.2.1.1.1', name: 'మేదరమాటి తనుశ్రీ', gender: 'female' },
  { code: '2.2.1.2.1', name: 'ఉండవిల్లి సాత్విక్', gender: 'male' },

  { code: '2.3.1', name: 'మార్ని సత్యవేణి', gender: 'female' },
  { code: '2.3.2', name: 'పుట్టా వీరబాబు', gender: 'male' },
  { code: '2.3.2.1', name: 'పుట్టా విజయ సాయి', gender: 'male' },

  // Branch 4
  { code: '4.1', name: 'మార్ని వీరబాబు', gender: 'male' },
  { code: '4.2', name: 'మార్ని శ్రీను', gender: 'male' },
  { code: '4.3', name: 'పుట్టా కనకం', notes: 'Corrected on sheet 2 from మార్ని to పుట్టా.' },

  { code: '4.1.1', name: 'మార్ని సుజాత', gender: 'female' },
  { code: '4.1.2', name: 'మార్ని ప్రసాద్', gender: 'male' },
  { code: '4.1.1.1', name: 'సుజాత కొడుకు', gender: 'male' },
  { code: '4.1.1.2', name: 'సుజాత అమ్మాయి', gender: 'female' },
  { code: '4.1.2.1', name: 'ప్రసాద్ కూతురు 1', gender: 'female' },
  { code: '4.1.2.2', name: 'ప్రసాద్ కూతురు 2', gender: 'female' },

  { code: '4.2.1', name: 'ఈశ్వరి', gender: 'female' },
  { code: '4.2.2', name: 'విజయ', gender: 'female' },
  { code: '4.2.1.1', name: 'ఈశ్వరి కూతురు', gender: 'female' },
  { code: '4.2.2.1', name: 'విజయ కూతురు', gender: 'female' },

  { code: '4.3.1', name: 'పుట్టా మెహన్', gender: 'male' },
  { code: '4.3.2', name: 'పుట్టా కన్న అచ్యుత', notes: 'Verify spelling from sheet 2 (కన్న / సన్ని అచ్యుత).' },
  { code: '4.3.3', name: 'మార్ని సత్యవేణి', gender: 'female' },
  { code: '4.3.2.1', name: 'పుట్టా మెహర్ ప్రకాష్', englishName: 'Putta Meher Prakash', gender: 'male' },
  { code: '4.3.2.2', name: 'పుట్టా మెహర్ లక్ష్మి', englishName: 'Putta Meher Lakshmi', gender: 'female', notes: 'Sheet 2 repeats label 4.3.2.1; indexed as 4.3.2.2.' },
  { code: '4.3.3.1', name: 'మార్ని జయశ్రీ', gender: 'female' },

  // Branch 5 (Page 2 + Page 3 + Page 4)
  { code: '5.1', name: 'మార్ని సత్తెమ్మ', gender: 'female' },
  { code: '5.2', name: 'బిక్కిన సీతమ్మ', gender: 'female' },
  { code: '5.3', name: 'మాసిన మంగమ్మ', gender: 'female' },
  { code: '5.4', name: 'నూనె గోవిందు', gender: 'male' },

  { code: '5.1.1', name: 'లింక్: 1.1 → 1.4', notes: 'Cross-branch link written on sheet 2 ("5.1.1 : 1.1 to 1.4").' },

  { code: '5.2.1', name: 'గుణ్ణం తులసమ్మ', gender: 'female' },
  { code: '5.2.2', name: 'పుట్టా వీరయమ్మ', gender: 'female' },
  { code: '5.2.3', name: 'మద్దూరి సూరీడు', gender: 'male' },
  { code: '5.2.4', name: 'కంటిపూడి వీరయమ్మ', gender: 'female' },
  { code: '5.2.5', name: 'కంటిపూడి మంగయమ్మ', gender: 'female' },
  { code: '5.2.6', name: 'బిక్కిన సత్యనారాయణ', gender: 'male' },
  { code: '5.2.7', name: 'బిక్కిన సూరిబాబు', gender: 'male' },

  { code: '5.2.1.1', name: 'మాలిరెడ్డి దుర్గలక్ష్మి', gender: 'female' },
  { code: '5.2.1.2', name: 'నలమాటి పద్మ', gender: 'female' },
  { code: '5.2.1.3', name: 'గుణ్ణం శివ', gender: 'male', notes: 'Sheet 2 lists this as 5.3.1.3 right under 5.2.1.2; placed as 5.2.1.3.' },

  { code: '5.2.1.1.1', name: 'గుణ్ణం సునీత', gender: 'female' },
  { code: '5.2.1.1.2', name: 'మాలిరెడ్డి తేజు' },
  { code: '5.2.1.1.1.1', name: 'గుణ్ణం వర్షిని', gender: 'female' },
  { code: '5.2.1.1.1.2', name: 'గుణ్ణం సుశాంత్', gender: 'male' },

  // =========================================================================
  // PAGE 3 — Branch 5.2 (cont.) + Branch 5.3
  // =========================================================================
  { code: '5.2.1.2.1', name: 'నలమాటి రఘురామ్', gender: 'male' },
  { code: '5.2.1.2.2', name: 'నలమాటి ప్రసన్న', gender: 'female' },

  { code: '5.2.2.1', name: 'బిక్కిన సత్యవేణి', gender: 'female' },
  { code: '5.2.2.2', name: 'కొనదల లక్ష్మి', gender: 'female' },
  { code: '5.2.2.3', name: 'పుట్టా వీరబాబు', gender: 'male' },
  { code: '5.2.2.1.1', name: 'పుట్టా వరలక్ష్మి', gender: 'female' },
  { code: '5.2.2.1.2', name: 'బుండ్రు కృష్ణవేణి', gender: 'female' },
  { code: '5.2.2.1.1.1', name: 'పుట్టా వెంకటేష్', gender: 'male' },
  { code: '5.2.2.1.2.1', name: 'బుండ్రు అనుపమ', gender: 'female' },

  { code: '5.2.3.1', name: 'బిక్కిన మంగయమ్మ', gender: 'female' },
  { code: '5.2.3.2', name: 'వల్లూరి సాయమ్మ', gender: 'female' },
  { code: '5.2.3.3', name: 'మద్దూరి గోపాలకృష్ణ', gender: 'male' },
  { code: '5.2.3.1.1', name: 'కంటిపూడి శ్రావణి', gender: 'female' },
  { code: '5.2.3.1.2', name: 'రమ్య', gender: 'female' },
  { code: '5.2.3.1.1.1', name: 'కంటిపూడి సహస్ర', gender: 'female' },
  { code: '5.2.3.1.1.2', name: 'కంటిపూడి సమీర', gender: 'female' },
  { code: '5.2.3.2.1', name: 'వల్లూరి వినోద్', gender: 'male' },
  { code: '5.2.3.2.2', name: 'వల్లూరి రెండవ కొడుకు', gender: 'male' },
  { code: '5.2.3.2.1.1', name: 'వల్లూరి వినోద్ కొడుకు 1', gender: 'male' },
  { code: '5.2.3.2.1.2', name: 'వల్లూరి వినోద్ కొడుకు 2', gender: 'male' },
  { code: '5.2.3.3.1', name: 'జ్యోతి', gender: 'female' },
  { code: '5.2.3.3.2', name: 'మద్దూరి మణికంఠ', gender: 'male' },

  { code: '5.2.4.1', name: 'ముత్యాల శ్రీదేవి', gender: 'female' },
  { code: '5.2.4.2', name: 'కంటిపూడి హరిబాబు', gender: 'male' },
  { code: '5.2.4.1.1', name: 'వంకా లక్ష్మి అనూష', gender: 'female' },
  { code: '5.2.4.1.2', name: 'ముత్యాల శ్రీధర్', gender: 'male' },
  { code: '5.2.4.1.1.1', name: 'వంకా రిశాక్', notes: 'Verify spelling from sheet 3 (రిశాక్ / రిషాంక్).' },
  { code: '5.2.4.1.1.2', name: 'వంకా అన్విక్', gender: 'male' },
  { code: '5.2.4.2.1', name: 'కంటిపూడి కవిలక్ష్మి', gender: 'female', notes: 'Verify spelling from sheet 3.' },
  { code: '5.2.4.2.2', name: 'కంటిపూడి మోహిత', gender: 'female' },

  { code: '5.2.5.1', name: 'కంటిపూడి సతీష్', gender: 'male' },
  { code: '5.2.5.2', name: 'ఎదుళ్ళ వరలక్ష్మి', gender: 'female' },
  { code: '5.2.5.1.1', name: 'లింక్ (link)', notes: 'Marked as "link" on sheet 3.' },
  { code: '5.2.5.2.1', name: 'ఎదుళ్ళ మాధురి', gender: 'female' },
  { code: '5.2.5.2.2', name: 'ఎదుళ్ళ విజయమాత', gender: 'female', notes: 'Verify spelling from sheet 3 (విజయమ్మాత / విజయమాత).' },

  { code: '5.2.6.1', name: 'పుండువిల్లి సీతమహాలక్ష్మి', gender: 'female' },
  { code: '5.2.6.2', name: 'బిక్కిన సతీష్', gender: 'male' },
  { code: '5.2.6.1.1', name: 'పుండువిల్లి జ్యోతి', gender: 'female' },
  { code: '5.2.6.1.2', name: 'పుండువిల్లి శ్యామ్', gender: 'male' },
  { code: '5.2.6.2.1', name: 'బిక్కిన ప్రకాష్', gender: 'male' },
  { code: '5.2.6.2.2', name: 'బిక్కిన నిధి', notes: 'Verify spelling from sheet 3 (నిధి / నిశి).' },
  { code: '5.2.6.2.3', name: 'బిక్కిన సత్యకృష్ణ' },

  { code: '5.2.7.1', name: 'పుట్టా వరలక్ష్మి', gender: 'female' },

  { code: '5.3.1', name: 'మాసిన కృష్ణ', gender: 'male' },
  { code: '5.3.2', name: 'మాసిన రామతీర్థ', notes: 'Verify spelling from sheet 3.' },
  { code: '5.3.3', name: 'మాసిన నారాయణరావు', gender: 'male' },
  { code: '5.3.4', name: 'కృష్ణవేణి', gender: 'female' },
  { code: '5.3.1.1', name: 'మాసిన ప్రసాద్', gender: 'male' },
  { code: '5.3.1.1.1', name: 'మాసిన ప్రసాద్ కొడుకు', gender: 'male' },
  { code: '5.3.2.1', name: 'మాసిన దొరబాబు', gender: 'male' },
  { code: '5.3.2.2', name: 'చిన్ని' },
  { code: '5.3.2.1.1', name: 'మాసిన సాయి', gender: 'male' },
  { code: '5.3.2.2.1', name: 'చిన్ని కొడుకు', gender: 'male' },
  { code: '5.3.2.2.2', name: 'చిన్ని కూతురు', gender: 'female' },

  // =========================================================================
  // PAGE 4 — Branch 5.3 (cont.), 5.4 + Branch 6
  // =========================================================================
  { code: '5.3.3.1', name: 'మాసిన వాసు', gender: 'male' },
  { code: '5.3.3.2', name: 'మంజు', gender: 'female' },
  { code: '5.3.3.1.1', name: 'వాసు కొడుకు', gender: 'male' },
  { code: '5.3.3.1.2', name: 'వాసు కూతురు', gender: 'female' },
  { code: '5.3.3.2.1', name: 'మంజు కొడుకు', gender: 'male' },

  { code: '5.3.4.1', name: 'కృష్ణవేణి కొడుకు (KK)', gender: 'male' },
  { code: '5.3.4.2', name: 'బుజ్జి', gender: 'female' },
  { code: '5.3.4.3', name: 'శారద', gender: 'female' },
  { code: '5.3.4.1.1', name: 'KK కొడుకు', gender: 'male' },
  { code: '5.3.4.1.2', name: 'KK కూతురు', gender: 'female' },
  { code: '5.3.4.2.1', name: 'బుజ్జి కూతురు 1', gender: 'female' },
  { code: '5.3.4.2.2', name: 'బుజ్జి కూతురు 2', gender: 'female' },
  { code: '5.3.4.3.1', name: 'శారద కూతురు', gender: 'female' },
  { code: '5.3.4.3.2', name: 'శారద కొడుకు', gender: 'male' },

  { code: '5.4.1', name: 'పద్మావతి', gender: 'female' },
  { code: '5.4.2', name: 'గోలి అమ్మాయి', gender: 'female' },
  { code: '5.4.3', name: 'బిక్కిన కుమారి', gender: 'female' },
  { code: '5.4.4', name: 'నూనె బాబూరావు', gender: 'male' },
  { code: '5.4.5', name: 'నూనె రాముడు', gender: 'male' },

  { code: '5.4.2.1', name: 'గోలి జాన్', gender: 'male' },
  { code: '5.4.2.2', name: 'గోలి రాణి', gender: 'female' },
  { code: '5.4.2.3', name: 'రాయుడు విజయ', gender: 'female' },
  { code: '5.4.2.1.1', name: 'జాన్ కొడుకు', gender: 'male' },
  { code: '5.4.2.1.2', name: 'జాన్ కూతురు', gender: 'female' },
  { code: '5.4.2.2.1', name: 'బిక్కిన మాధురి', gender: 'female' },
  { code: '5.4.2.2.2', name: 'గోలి శివ', gender: 'male' },
  { code: '5.4.2.3.1', name: 'విజయ కొడుకు', gender: 'male' },
  { code: '5.4.2.3.2', name: 'విజయ కూతురు', gender: 'female' },

  // Branch 6
  { code: '6.1', name: 'కంటే ఆదమ్మ', gender: 'female' },
  { code: '6.2', name: 'యరమాటి సత్తిరాజు (గుబ్బయ్య)', gender: 'male' },
  { code: '6.3', name: 'యరమాటి వెంకట్రావు (బుండాం)', gender: 'male' },

  { code: '6.1.1', name: 'కంటే గోవిందు', spouse: 'సరోజిని', gender: 'male' },
  { code: '6.1.2', name: 'పుట్టా సీత', spouse: 'రాజు', gender: 'female' },
  { code: '6.1.1.1', name: 'యరమాటి మంగదేవి', gender: 'female' },
  { code: '6.1.2.1', name: 'పుట్టా బాబి', gender: 'male' },

  { code: '6.2.1', name: 'కంటే సరోజిని', spouse: 'గోవిందు', gender: 'female' },
  { code: '6.2.2', name: 'యరమాటి రామకృష్ణ', spouse: 'లక్ష్మి', gender: 'male' },
  { code: '6.2.3', name: 'యరమాటి సత్యనారాయణ', spouse: 'బేబి', gender: 'male' },
  { code: '6.2.1.1', name: 'లింక్: 6.1.1.1', notes: 'Cross-branch link written on sheet 4 ("6.2.1.1 : 6.1.1.1 — యరమాటి మంగదేవి").' },

  { code: '6.2.2.1', name: 'వీరవేణి', spouse: 'ప్రసాద్', gender: 'female' },
  { code: '6.2.2.2', name: 'చిన్ని', spouse: 'అర్జున' },
  { code: '6.2.2.3', name: 'తిలక్', spouse: 'శ్రీని' },
  { code: '6.2.2.4', name: 'దొరబాబు', spouse: 'మంజుల', gender: 'male' },
  { code: '6.2.2.1.1', name: 'వినయ్', gender: 'male' },
  { code: '6.2.2.1.2', name: 'కళ్యాణి', gender: 'female' },
  { code: '6.2.2.2.1', name: 'సిద్దు', gender: 'male' },
  { code: '6.2.2.2.2', name: 'చరణ్', gender: 'male' },
  { code: '6.2.2.3.1', name: 'లాస్య', gender: 'female' },
  { code: '6.2.2.3.2', name: 'రోహిత్', gender: 'male' },
  { code: '6.2.2.4.1', name: 'అభిరామ్', gender: 'male' },

  { code: '6.2.3.1', name: 'వీర రాఘవ', spouse: 'ప్రసాద్' },
  { code: '6.2.3.2', name: 'సత్య రాము', spouse: 'మణిజ్యోతి', gender: 'male' },
  { code: '6.2.3.1.1', name: 'వినయ్ సుకుమార్', gender: 'male' },
  { code: '6.2.3.1.2', name: 'మనిష్ చౌదరి', gender: 'male' },

  { code: '6.3.1', name: 'పుట్టా హైమావతి', spouse: 'శీను', gender: 'female' },
  { code: '6.3.1.1', name: 'అపర్ణ', spouse: 'విశ్వ', gender: 'female' },
  { code: '6.3.1.2', name: 'రమ', spouse: 'అమర్', gender: 'female' },
  { code: '6.3.1.3', name: 'వైదేహి', gender: 'female' },

  // =========================================================================
  // PAGE 5 — Branch 6.3 (cont.) + Branch 7 + Branch 8 (8.1..8.4)
  // =========================================================================
  { code: '6.3.1.1.1', name: 'అపర్ణ కొడుకు 1', gender: 'male' },
  { code: '6.3.1.1.2', name: 'అపర్ణ కొడుకు 2', gender: 'male' },
  { code: '6.3.1.2.1', name: 'రమ కూతురు 1', gender: 'female' },
  { code: '6.3.1.2.2', name: 'రమ కూతురు 2', gender: 'female' },
  { code: '6.3.1.3.1', name: 'వైదేహి కూతురు', gender: 'female' },

  // Branch 7
  { code: '7.1', name: 'గుణ్ణం వెంకట్రావు', spouse: 'తులసమ్మ', gender: 'male' },
  { code: '7.2', name: 'గుణ్ణం వెంకయమ్మ', gender: 'female' },
  { code: '7.3', name: 'మార్ని బుల్లెమ్మాయి', spouse: 'వీర్రాజు', gender: 'female' },
  { code: '7.2.1', name: 'భాను' },
  { code: '7.2.2', name: 'సుబ్బలక్ష్మి', gender: 'female' },
  { code: '7.2.3', name: 'వెంకయమ్మ కొడుకు', gender: 'male' },
  { code: '7.2.1.1', name: 'భాను కొడుకు', gender: 'male' },
  { code: '7.2.1.2', name: 'భాను కూతురు', gender: 'female' },
  { code: '7.2.1.1.1', name: 'భాను కొడుకు కొడుకు', gender: 'male' },
  { code: '7.2.1.1.2', name: 'భాను కొడుకు కూతురు', gender: 'female' },
  { code: '7.2.1.2.1', name: 'భాను కూతురు కొడుకు', gender: 'male' },
  { code: '7.2.1.2.2', name: 'భాను కూతురు కూతురు', gender: 'female' },
  { code: '7.2.2.1', name: 'సుబ్బలక్ష్మి కూతురు', gender: 'female' },
  { code: '7.2.2.2', name: 'సుబ్బలక్ష్మి కొడుకు', gender: 'male' },
  { code: '7.2.2.1.1', name: '?', notes: 'Name pending — listed as "?" on sheet 5.' },
  { code: '7.2.2.2.1', name: '?', notes: 'Name pending — listed as "?" on sheet 5.' },
  { code: '7.2.3.1', name: '?', notes: 'Name pending — listed as "?" on sheet 5.' },

  // Branch 8
  { code: '8.1', name: 'మార్ని సత్యవతి', gender: 'female' },
  { code: '8.2', name: 'మార్ని తులసమ్మ', gender: 'female' },
  { code: '8.3', name: 'వెండి బుల్లెమ్మాయి', gender: 'female' },
  { code: '8.4', name: 'ఆరిమిల్లి రాఘవ' },
  { code: '8.5', name: 'పుట్టా వెంకట్రావు', gender: 'male' },
  { code: '8.6', name: 'పుట్టా సుబ్బారావు', gender: 'male' },
  { code: '8.7', name: 'పుట్టా సత్తిరాజు', gender: 'male' },
  { code: '8.8', name: 'పుట్టా వీర్రాజు', gender: 'male' },

  { code: '8.1.1', name: 'లింక్ (link)', notes: 'Marked as "link" on sheet 5.' },

  { code: '8.2.1', name: 'కంటిపూడి మంగయమ్మ', gender: 'female' },
  { code: '8.2.2', name: 'మార్ని వెంకటరమణ', gender: 'male' },
  { code: '8.2.1.1', name: 'కంటిపూడి సురేష్', gender: 'male' },
  { code: '8.2.1.2', name: 'కంటిపూడి అశోక్', gender: 'male' },
  { code: '8.2.1.1.1', name: 'గనుష్క', notes: 'Verify spelling from sheet 5 (గనుష్క / తనుష్క).' },
  { code: '8.2.1.1.2', name: 'సురేష్ అమ్మాయి', gender: 'female' },
  { code: '8.2.1.2.1', name: 'భార్గవి', gender: 'female' },
  { code: '8.2.1.2.2', name: 'కౌశిక్', gender: 'male' },
  { code: '8.2.2.1', name: 'ఉమ తేజ' },

  { code: '8.3.1', name: 'గుమ్మళ్ళ మంగాదేవి', gender: 'female' },
  { code: '8.3.2', name: 'బిక్కిన రామలక్ష్మి', gender: 'female' },
  { code: '8.3.1.1', name: 'నూనె వసుంధర', gender: 'female' },
  { code: '8.3.1.2', name: 'జి. అతిమర', notes: 'Verify spelling from sheet 5.' },
  { code: '8.3.1.1.1', name: 'పవన్', gender: 'male' },
  { code: '8.3.1.2.1', name: 'లక్ష్మి అక్షిత', gender: 'female' },
  { code: '8.3.1.2.2', name: 'సాయి సాత్విక్', gender: 'male' },
  { code: '8.3.2.1', name: 'లంక సత్యవేణి', gender: 'female' },
  { code: '8.3.2.2', name: 'జానకి', gender: 'female' },
  { code: '8.3.2.1.1', name: 'సత్యవేణి కొడుకు', gender: 'male' },
  { code: '8.3.2.1.2', name: 'సత్యవేణి కూతురు', gender: 'female' },

  { code: '8.4.1', name: 'పుట్టా సత్యవేణి', gender: 'female' },
  { code: '8.4.2', name: 'ఆరిమిల్లి సత్తిబాబు', gender: 'male' },
  { code: '8.4.1.1', name: 'వీరవేణి', gender: 'female' },
  { code: '8.4.1.2', name: 'నూనె మాధురి', gender: 'female' },
  { code: '8.4.1.1.1', name: 'వీరవేణి కొడుకు', gender: 'male' },
  { code: '8.4.1.1.2', name: 'వీరవేణి కూతురు', gender: 'female' },
  { code: '8.4.1.2.1', name: 'దర్శిని', gender: 'female' },
  { code: '8.4.2.1', name: 'రమ్య పూర్ణిమ', gender: 'female' },
  { code: '8.4.2.2', name: 'ప్రసన్న తూమి', notes: 'Verify spelling from sheet 5 (ప్రసన్న తూమి / తులసి).' },
  { code: '8.4.2.1.1', name: 'సుప్రీత్', gender: 'male', notes: 'Verify spelling from sheet 5.' },
  { code: '8.4.2.1.2', name: 'తేజస్విని', gender: 'female' },
  { code: '8.4.2.2.1', name: 'వేదశ్విని', gender: 'female' },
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
