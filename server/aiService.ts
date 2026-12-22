import { GoogleGenAI } from '@google/genai';
import {
  ANALYSIS_JSON_SCHEMA,
  COACH_JSON_SCHEMA,
  SINGLE_REWRITE_SCHEMA,
  buildSystemInstruction,
  type ChatLanguage,
  type RecipientContext,
  type ReplyStyle,
  type StyleContext,
} from './zukoPrompts.ts';

const MODEL = 'gemini-helium';
let geminiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
    (err as Error & { statusCode?: number }).statusCode = 500;
    throw err;
  }
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return geminiClient;
}

function isRetryableError(err: unknown): boolean {
  const e = err as { status?: number; statusCode?: number; message?: string };
  const code = e?.status || e?.statusCode;
  if (code === 429 || code === 500 || code === 502 || code === 503 || code === 504) return true;
  const msg = String(e?.message || '').toLowerCase();
  return msg.includes('overloaded') || msg.includes('unavailable') || msg.includes('econnreset');
}

async function runWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isRetryableError(err)) {
        const delayMs = 350 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 150);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error('The AI request timed out.');
          (err as Error & { statusCode?: number }).statusCode = 504;
          reject(err);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function parseJsonStrict<T extends Record<string, unknown>>(
  rawText: string | undefined,
  requiredKeys: string[] = []
): T {
  if (!rawText || !rawText.trim()) {
    throw new Error('Empty response received from AI model.');
  }
  const trimmed = rawText.trim();
  const cleaned = trimmed.startsWith('```')
    ? trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
    : trimmed;
  const parsed = JSON.parse(cleaned) as T;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Incomplete response received from AI model.');
  }
  for (const key of requiredKeys) {
    if (!(key in parsed)) {
      throw new Error('Incomplete response received from AI model.');
    }
  }
  return parsed;
}

function formatPriorContext(turns?: Array<{ role: 'user' | 'zuko'; text: string }>): string {
  if (!turns || turns.length === 0) return '';
  return (
    'PREVIOUS CONVERSATION CONTEXT (keep continuity with earlier screenshots/messages):\n' +
    turns
      .slice(-12)
      .map((t) => `${t.role === 'user' ? 'User / Situation' : 'ZUKO prior read'}: ${t.text.slice(0, 800)}`)
      .join('\n')
  );
}

/**
 * Ensures natural Somali responses never accidentally leak unwanted automatic pet names
 * when the recipient is NOT an established partner.
 */
const EARLY_STAGE_BANNED_TERMS = /\b(macaane|macaaney|macaanto|xabiibi|qalbigeyga|qalbigaaga|nafsadeyda)\b/i;

export function detectLanguageSignals(text: string): {
  likelyLanguage: ChatLanguage;
  containsEarlyPetNames: boolean;
} {
  const lower = text.toLowerCase();
  const somaliMarkers = [
    'sidee',
    'tahay',
    'maxaa',
    'waan',
    'adiga',
    'gabar',
    'wiil',
    'maanta',
    'caawa',
    'shalay',
    'haye',
    'iska',
    'warran',
    'fiicanahay',
    'qabataa',
    'jiraan',
    'fadlan',
    'xanaaq',
  ];
  const enMarkers = ['you', 'what', 'hey', 'how', 'the', 'that', 'with', 'just', 'sorry', 'want', 'going', 'today'];

  const soScore = somaliMarkers.filter((w) => lower.includes(w)).length;
  const enScore = enMarkers.filter((w) => lower.includes(` ${w} `) || lower.startsWith(`${w} `)).length;

  let likelyLanguage: ChatLanguage = 'en';
  if (soScore >= 2 && enScore >= 2) likelyLanguage = 'mixed';
  else if (soScore >= 1) likelyLanguage = 'so';

  return {
    likelyLanguage,
    containsEarlyPetNames: EARLY_STAGE_BANNED_TERMS.test(text),
  };
}

export async function analyzeConversationScreenshots(params: {
  screenshots: Array<{ mimeType: string; base64Data: string }>;
  platform: string;
  mode: 'screenshot' | 'new-girl' | 'relationship';
  situation?: string;
  extraContext?: string;
  preferredStyle: ReplyStyle;
  language: ChatLanguage;
  styleProfile?: StyleContext;
  recipientContext?: RecipientContext;
  priorContext?: Array<{ role: 'user' | 'zuko'; text: string }>;
}): Promise<Record<string, unknown>> {
  const ai = getAiClient();
  const modeFocus =
    params.mode === 'relationship'
      ? `This is a RELATIONSHIP situation (${params.situation || 'romantic relationship'}). Identify what triggered the tension strictly from evidence, assess emotional context fairly, do NOT automatically make the user apologize if they aren't at fault, and explain briefly why the best reply works.`
      : params.mode === 'new-girl'
      ? `This is NEW GIRL / FIRST CONVERSATION mode. NEVER use girlfriend-style romantic talk or pet names ("macaane", "macaaney", "macaanto", "xabiibi", "qalbigeyga") too early. Read possible signs honestly based only on visible text, and craft grounded, natural replies plus an interesting follow-up question.`
      : `This is ADVANCED SCREENSHOT ANALYZER mode for ${params.platform}. Use careful vision/OCR to transcribe every visible message in exact top-to-bottom chronological order across all screenshots (image 1 is earliest through image ${params.screenshots.length}). Identify speakers accurately: right-side/sent bubbles are "you", left-side/received bubbles are "them", ambiguous is "unknown". Capture timestamps when visible and emojis in context.`;

  const systemInstruction = buildSystemInstruction(
    params.language,
    params.styleProfile,
    modeFocus,
    params.recipientContext
  );

  const instructionText = [
    `Analyze the ${params.screenshots.length} attached ${params.platform} screenshot(s) carefully.`,
    params.screenshots.length > 1
      ? `Stitch them together chronologically in order (screenshot 1 -> ${params.screenshots.length}), removing duplicate overlapping lines cleanly.`
      : '',
    `CRITICAL ACCURACY RULE: If ANY key message is too blurry, heavily cropped, dark, or unreadable to know what was said, set isClear: false and put a short polite request in clarificationNeeded asking for a clearer screenshot instead of inventing or guessing missing text.`,
    params.extraContext?.trim() ? `Extra context from user: ${params.extraContext.trim()}` : '',
    params.situation?.trim() ? `Situation tag: ${params.situation.trim()}` : '',
    `Primary preferred reply style: ${params.preferredStyle}. Set bestReply.style to "${params.preferredStyle}" when appropriate (while still strictly obeying the relationship stage — never force pet names or relationship talk). Provide 3-4 genuinely distinct alternatives.`,
    params.language === 'so' || params.language === 'mixed'
      ? `FINAL SOMALI CHECK: Verify zero automatic pet names ("macaane", "xabiibi", "qalbigeyga", "macaaney") unless truly appropriate for an established partner in a warm moment, and verify modern WhatsApp youth Somali phrasing.`
      : '',
    formatPriorContext(params.priorContext),
    `Populate signals with 2-4 grounded, cautious observations. Populate extractedTranscript in exact chronological order.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const inputBlocks: Array<
    { type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }
  > = params.screenshots.map((shot) => ({
    type: 'image',
    mime_type: shot.mimeType,
    data: shot.base64Data,
  }));
  inputBlocks.push({ type: 'text', text: instructionText });

  return runWithRetry(async () => {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: MODEL,
        input: inputBlocks,
        system_instruction: systemInstruction,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ANALYSIS_JSON_SCHEMA as unknown as Record<string, unknown>,
        },
        generation_config: { thinking_level: 'medium' },
        store: false,
      }),
      65_000
    );
    return parseJsonStrict<Record<string, unknown>>(interaction.output_text, [
      'isClear',
      'conversationUnderstanding',
    ]);
  });
}

export async function generateSmartReplies(params: {
  mode: 'smart-reply' | 'new-girl' | 'relationship' | 'generator';
  subMode?: string;
  situation?: string;
  inputText: string;
  rewriteThought?: boolean;
  preferredStyle: ReplyStyle;
  language: ChatLanguage;
  styleProfile?: StyleContext;
  recipientContext?: RecipientContext;
  priorContext?: Array<{ role: 'user' | 'zuko'; text: string }>;
  regenerateSeed?: number;
}): Promise<Record<string, unknown>> {
  const ai = getAiClient();

  let modeFocus = '';
  if (params.mode === 'new-girl') {
    const subMap: Record<string, string> = {
      start:
        'FIRST CONVERSATION / STARTING A CHAT: Help start a natural, memorable conversation (first messages, replying to "Haye sidee tahay?", answering "Maxaad qabataa?", casual intros, natural curiosity). NEVER sound like you are already dating or in a relationship. ZERO pet names.',
      flirt:
        'NATURAL EARLY FLIRTING: Playful, teasing, relaxed, confident without desperation, cringe, or girlfriend-style pet names ("macaane", "xabiibi", "qalbigeyga").',
      continue:
        'CONVERSATION CONTINUATION: Avoid awkward silence and keep momentum naturally. Provide the best reply, distinct alternatives, one genuinely interesting follow-up question, and a realistic next step.',
      read:
        'UNDERSTANDING MESSAGES: Carefully read possible signs of interest, curiosity, playfulness, boredom, disappointment, anger, or low interest. Never claim certainty — ground every observation in what was written.',
      rejection:
        'HANDLING REJECTION / LOW INTEREST: Respond with calm dignity, maturity, and zero pressure. Never encourage guilt-tripping, chasing, or manipulation.',
    };
    modeFocus = `NEW GIRL MODE — ${subMap[params.subMode || 'continue'] || subMap.continue}`;
  } else if (params.mode === 'relationship') {
    modeFocus = `RELATIONSHIP ASSISTANT (${params.situation || 'relationship situation'}). Understand emotional nuance, avoid automatically telling the user to apologize if they are not responsible, be honest if the user made a mistake, and offer grounded, mature responses.`;
  } else if (params.mode === 'generator') {
    modeFocus = params.rewriteThought
      ? 'THOUGHT REWRITE MODE: Transform the user’s rough thoughts into clear, natural, everyday messages matching who they are talking to.'
      : 'MANUAL MESSAGE GENERATOR: Turn the described situation into realistic, natural messages ready to copy and send immediately.';
  } else {
    modeFocus =
      'SMART REPLY ENGINE: Give crisp, human-sounding replies tailored to the exact person, relationship stage, and situation.';
  }

  const systemInstruction = buildSystemInstruction(
    params.language,
    params.styleProfile,
    modeFocus,
    params.recipientContext
  );

  const prompt = [
    params.rewriteThought
      ? `What the user wants to communicate (polish this naturally):\n"${params.inputText.trim()}"`
      : `User input / message / situation:\n"${params.inputText.trim()}"`,
    params.situation ? `Selected situation: ${params.situation}` : '',
    `Primary requested tone: ${params.preferredStyle}. Set bestReply.style to "${params.preferredStyle}" unless it genuinely harms the moment (in which case adjust gently and note why).`,
    `Include 3-4 genuinely DIFFERENT alternatives across distinct styles from: natural, flirty, confident, romantic, funny, serious, cold — ALWAYS scaled to the relationship stage (never force romantic pet names if just_met, friend, or male friend!).`,
    `Leave extractedTranscript as an empty array [].`,
    `If the input is far too vague to give an accurate reply (e.g. just "help" or "they texted me"), set isClear: false and ask one short clarifying question in clarificationNeeded.`,
    params.language === 'so' || params.language === 'mixed'
      ? `FINAL SOMALI QUALITY CHECK: Re-read every single reply before returning. Remove any automatic "Macaane", "Macaaney", "Macaanto", "Xabiibi", or "Qalbigeyga" unless clearly appropriate for an established partner in a warm moment. Rewrite anything stiff, literary, dated, or essay-like into smooth modern WhatsApp Somali.`
      : '',
    formatPriorContext(params.priorContext),
    params.regenerateSeed !== undefined
      ? `Provide fresh, distinct phrasing (avoid reusing previous wording).`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return runWithRetry(async () => {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: MODEL,
        input: prompt,
        system_instruction: systemInstruction,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ANALYSIS_JSON_SCHEMA as unknown as Record<string, unknown>,
        },
        generation_config: {
          thinking_level: params.language === 'so' || params.language === 'mixed' ? 'medium' : 'low',
          ...(params.regenerateSeed !== undefined ? { seed: params.regenerateSeed } : {}),
        },
        store: false,
      }),
      45_000
    );
    return parseJsonStrict<Record<string, unknown>>(interaction.output_text, [
      'isClear',
      'conversationUnderstanding',
    ]);
  });
}

export async function restyleSingleReply(params: {
  originalMessage: string;
  conversationContext: string;
  targetStyle: ReplyStyle;
  language: ChatLanguage;
  styleProfile?: StyleContext;
  recipientContext?: RecipientContext;
  regenerateSeed?: number;
}): Promise<Record<string, unknown>> {
  const ai = getAiClient();
  const systemInstruction = buildSystemInstruction(
    params.language,
    params.styleProfile,
    `Rewrite or freshly craft a SINGLE ready-to-send reply strictly in the "${params.targetStyle}" tone — respecting the relationship stage strictly!
Never insert pet names ("macaane", "macaaney", "xabiibi", "qalbigeyga") unless the relationship is an established partner in a warm moment.
Tone guide:
- natural: everyday relaxed conversation
- flirty: playful, charming without desperation (softened or friendly if friend/just_met)
- confident: calm, composed, self-assured
- romantic: warm and genuine scaled to relationship stage (never girlfriend talk if just_met!)
- funny: light, witty, naturally humorous
- serious: direct, mature, respectful
- cold: brief, calm, emotionally reserved with dignity and zero hostility`,
    params.recipientContext
  );

  const prompt = [
    `Situation / context:\n${params.conversationContext || 'Keep the meaning and energy of the original message.'}`,
    `Original suggested reply:\n"${params.originalMessage}"`,
    `Write a fresh, distinctly different "${params.targetStyle}" version ready to copy and send immediately.`,
    params.language === 'so' || params.language === 'mixed'
      ? `Keep it short, smooth, and 100% modern everyday Somali WhatsApp style — zero stiff or old-fashioned phrasing.`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return runWithRetry(async () => {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: MODEL,
        input: prompt,
        system_instruction: systemInstruction,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SINGLE_REWRITE_SCHEMA as unknown as Record<string, unknown>,
        },
        generation_config: {
          thinking_level: 'low',
          ...(params.regenerateSeed !== undefined ? { seed: params.regenerateSeed } : {}),
        },
        store: false,
      }),
      35_000
    );
    return parseJsonStrict<Record<string, unknown>>(interaction.output_text, ['message']);
  });
}

export async function runCoachTurn(params: {
  messages: Array<{ role: 'user' | 'zuko'; text: string }>;
  language: ChatLanguage;
  styleProfile?: StyleContext;
  recipientContext?: RecipientContext;
  conversationSummary?: string;
}): Promise<Record<string, unknown>> {
  const ai = getAiClient();
  const systemInstruction = buildSystemInstruction(
    params.language,
    params.styleProfile,
    `CONVERSATION COACH MODE: Speak directly to the user like an honest, sharp, caring friend. Help them think clearly, spot blind spots, stop over-texting or over-apologizing, set healthy boundaries, or word tricky messages naturally. Keep responses crisp, grounded, and easy to read (2-5 short sentences).`,
    params.recipientContext
  );

  const transcript = params.messages
    .map((m) => `${m.role === 'user' ? 'User' : 'ZUKO'}: ${m.text}`)
    .join('\n\n');

  const prompt = [
    params.conversationSummary ? `Attached conversation profile context:\n${params.conversationSummary}` : '',
    `Coaching thread:\n${transcript}`,
    `Respond honestly and practically as ZUKO.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return runWithRetry(async () => {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: MODEL,
        input: prompt,
        system_instruction: systemInstruction,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: COACH_JSON_SCHEMA as unknown as Record<string, unknown>,
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      }),
      40_000
    );
    return parseJsonStrict<Record<string, unknown>>(interaction.output_text, ['reply']);
  });
}

export async function polishLanguageMessage(params: {
  text: string;
  targetLanguage: ChatLanguage;
  recipientContext?: RecipientContext;
}): Promise<Record<string, unknown>> {
  const ai = getAiClient();
  const systemInstruction = buildSystemInstruction(
    params.targetLanguage,
    undefined,
    `LANGUAGE POLISH MODE: Rewrite the message into natural, modern everyday ${
      params.targetLanguage === 'so'
        ? 'WhatsApp Somali (no outdated vocabulary, no automatic pet names)'
        : params.targetLanguage === 'mixed'
        ? 'Somali-English mix'
        : 'conversational English'
    } while keeping the exact intent.`,
    params.recipientContext
  );

  return runWithRetry(async () => {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: MODEL,
        input: `Polish this message naturally:\n"${params.text}"`,
        system_instruction: systemInstruction,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SINGLE_REWRITE_SCHEMA as unknown as Record<string, unknown>,
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      }),
      35_000
    );
    return parseJsonStrict<Record<string, unknown>>(interaction.output_text, ['message']);
  });
}
