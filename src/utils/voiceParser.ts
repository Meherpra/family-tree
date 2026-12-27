export interface VoiceParseResult {
  code?: string;
  parentCode?: string;
  name: string;
  spouse?: string;
  isUndoCommand?: boolean;
  /** When user explicitly says "1.2 భార్య సత్తెమ్మ" or "భర్త సత్యం" */
  intent?: 'child' | 'spouse';
}

const TELUGU_NUMBER_WORDS: Record<string, string> = {
  సున్నా: '0',
  ఒకటి: '1',
  ఒక: '1',
  రెండు: '2',
  మూడు: '3',
  నాలుగు: '4',
  ఐదు: '5',
  ఆరు: '6',
  ఏడు: '7',
  ఎనిమిది: '8',
  తొమ్మిది: '9',
  పది: '10',
  పదకొండు: '11',
  పన్నెండు: '12',
  పదమూడు: '13',
  పద్నాలుగు: '14',
  పదిహేను: '15',
  పదహారు: '16',
  పదిహేడు: '17',
  పద్దెనిమిది: '18',
  పంతొమ్మిది: '19',
  ఇరవై: '20',
};

function normalizeSpokenNumbers(input: string): string {
  let s = input.trim();
  // Replace Telugu / numeric spoken dots ("ఒకటి పాయింట్ రెండు" -> "1.2")
  s = s.replace(/\s+(పాయింట్|డాట్|point|dot)\s+/gi, '.');
  const tokens = s.split(/(\s+|\.)/);
  const converted = tokens.map((tok) => TELUGU_NUMBER_WORDS[tok] ?? tok);
  return converted.join('').replace(/\s*\.\s*/g, '.');
}

/**
 * Telugu-first voice parser for family tree dictation.
 * Examples:
 * - "మార్ని రమేష్" -> { name: "మార్ని రమేష్", intent: "child" }
 * - "1.1.3 మార్ని లక్ష్మి" -> { code: "1.1.3", parentCode: "1.1", name: "మార్ని లక్ష్మి" }
 * - "1.2 కి రాజు" -> { parentCode: "1.2", name: "రాజు", intent: "child" }
 * - "1.2 భార్య సత్తెమ్మ" -> { parentCode: "1.2", name: "సత్తెమ్మ", intent: "spouse" }
 * - "భార్య సత్తెమ్మ" -> { name: "సత్తెమ్మ", intent: "spouse" }
 * - "మార్ని రాజు భార్య లక్ష్మి" -> { name: "మార్ని రాజు", spouse: "లక్ష్మి", intent: "child" }
 * - "రద్దు" -> { isUndoCommand: true }
 */
export function parseVoiceUtterance(raw: string): VoiceParseResult {
  const cleaned = raw.trim().replace(/[।.,;]+$/g, '').trim();

  if (cleaned === 'రద్దు' || cleaned === 'వెనక్కి' || cleaned.toLowerCase() === 'undo') {
    return { name: '', isUndoCommand: true };
  }

  let working = normalizeSpokenNumbers(cleaned);
  let code: string | undefined;
  let parentCode: string | undefined;
  let intent: 'child' | 'spouse' | undefined;

  // Pattern 1: "1.2 భార్య సత్తెమ్మ" / "1.2 భర్త సత్యం" (attach spouse to code)
  const codeSpouseMatch = working.match(
    /^(\d+(?:\.\d+)*)\s+(?:భార్య|భర్త|జంట|పెళ్ళాం|మొగుడు|జీవిత\s+భాగస్వామి)\s+(.+)$/
  );
  // Pattern 2: "1.2 కి రాజు" / "1.2 కొడుకు రాజు" / "1.2 కూతురు లక్ష్మి"
  const codeChildMatch = working.match(
    /^(\d+(?:\.\d+)*)\s+(?:కి|కు|కొడుకు|కూతురు|పిల్లవాడు|పిల్ల|వద్ద|లో|సంతానం)\s+(.+)$/
  );
  // Pattern 3: Standalone spouse prefix "భార్య సత్తెమ్మ" / "భర్త సత్యం"
  const directSpouseMatch = working.match(
    /^(?:భార్య|భర్త|జంట|పెళ్ళాం|మొగుడు)\s+(.+)$/
  );

  if (codeSpouseMatch) {
    parentCode = codeSpouseMatch[1];
    working = codeSpouseMatch[2].trim();
    intent = 'spouse';
  } else if (codeChildMatch) {
    parentCode = codeChildMatch[1];
    working = codeChildMatch[2].trim();
    intent = 'child';
  } else if (directSpouseMatch) {
    working = directSpouseMatch[1].trim();
    intent = 'spouse';
  } else {
    // Pattern 4: "1.2.1 మార్ని లక్ష్మి"
    const codeMatch = working.match(/^(\d+(?:\.\d+)*)[.)\s:\-]+\s*(.+)$/);
    if (codeMatch) {
      code = codeMatch[1];
      const parts = code.split('.');
      parentCode = parts.length > 1 ? parts.slice(0, -1).join('.') : 'root';
      working = codeMatch[2].trim();
      intent = 'child';
    }
  }

  // Split inline spouse ("మార్ని రాజు / లక్ష్మి" or "మార్ని రాజు భార్య లక్ష్మి")
  let name = working;
  let spouse: string | undefined;
  if (intent !== 'spouse') {
    const spouseSplit = working.split(
      /\s*(?:\/|భార్య|భర్త|జంట|మరియు)\s*/
    );
    if (spouseSplit.length >= 2 && spouseSplit[0].trim() && spouseSplit[1].trim()) {
      name = spouseSplit[0].trim();
      spouse = spouseSplit.slice(1).join(' / ').trim();
    }
  }

  return {
    code,
    parentCode,
    name: name.trim(),
    spouse,
    intent,
  };
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition
  );
}
