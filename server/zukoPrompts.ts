export type ReplyStyle =
  | 'natural'
  | 'flirty'
  | 'confident'
  | 'romantic'
  | 'funny'
  | 'serious'
  | 'cold';

export type ChatLanguage = 'en' | 'so' | 'mixed';
export type PersonGender = 'girl' | 'boy';
export type RelationshipStage =
  | 'just_met'
  | 'crush'
  | 'getting_to_know'
  | 'dating'
  | 'girlfriend'
  | 'boyfriend'
  | 'partner'
  | 'friend'
  | 'other';

export interface RecipientContext {
  gender?: PersonGender | null;
  relationship?: RelationshipStage | null;
}

export interface StyleContext {
  preferredLanguage?: ChatLanguage;
  messageLength?: 'short' | 'medium';
  vibe?: 'casual' | 'funny' | 'serious' | 'romantic';
  approach?: 'direct' | 'playful';
  likedTones?: string[];
  dislikedTones?: string[];
  styleNotes?: string;
}

export function describeRecipientContext(ctx?: RecipientContext): string {
  if (!ctx || (!ctx.gender && !ctx.relationship)) {
    return `RECIPIENT CONTEXT: UNKNOWN.
If you genuinely cannot tell who the user is talking to (girl vs. guy, newly met vs. friend vs. partner) from the message/screenshot, DO NOT assume romantic interest or use pet names. Stay neutral/natural or set isClear: false and politely ask in one short question who the person is to them.`;
  }

  const personLabel =
    ctx.gender === 'boy'
      ? 'Wiil (Male / Boy)'
      : ctx.gender === 'girl'
      ? 'Gabar (Female / Girl)'
      : 'Unspecified gender';

  const partnerRule =
    'Warm, emotionally present, genuine, and honest. Affectionate phrasing is appropriate when the mood is warm or reconciling — keep it authentic and calm, NEVER cheesy, scripted, or dramatic. If there is a disagreement or anger, address it maturely without blindly apologizing if the user is not at fault.';

  const relMap: Record<RelationshipStage, { label: string; rules: string }> = {
    just_met: {
      label: 'Qof cusub oo aan hadda bartay (Just met / First conversations)',
      rules:
        'HARD RULE: Keep it relaxed, everyday, friendly, and curious. NEVER sound like you are already in a relationship. ZERO pet names ("macaane", "macaaney", "macaanto", "xabiibi", "qalbigeyga", "qaali"). Even if the user asks for a "romantic" or "flirty" style, keep it light, subtle, warm, and natural — never heavy affection or cringe declarations.',
    },
    crush: {
      label: 'Qof aan xiisaynayo (Someone the user likes / Crush)',
      rules:
        'Keep it smooth, engaging, subtly playful, and confident — build curiosity and connection naturally without rushing into pet names ("macaane", "macaaney", "xabiibi", "qalbigeyga") or acting like a couple already.',
    },
    getting_to_know: {
      label: "Qof aan baranayo (Someone I'm getting to know)",
      rules:
        'HARD RULE: Curious, genuine, relaxed, and respectful. Focus on natural conversation and shared topics — NOT premature romance. ZERO pet names ("macaane", "macaaney", "macaanto", "xabiibi", "qalbigeyga", "qaali").',
    },
    dating: {
      label: "Qof aan shukaansanayo (Someone I'm flirting with / Talking stage)",
      rules:
        'Playful, warm, confident, and flirty when it matches their energy. Still avoid overusing automatic pet names ("xabiibi", "qalbigeyga") unless the conversation itself already has that warmth.',
    },
    girlfriend: {
      label: 'Saaxiibteyda (Girlfriend)',
      rules: partnerRule,
    },
    boyfriend: {
      label: 'Saaxiibkayga (Boyfriend)',
      rules: partnerRule,
    },
    partner: {
      label: 'Saaxiibteyda / Saaxiibkayga (Established girlfriend / boyfriend / partner)',
      rules: partnerRule,
    },
    friend: {
      label: 'Qof aan saaxiib nahay (Friend)',
      rules:
        'HARD RULE: Strictly friendly, casual, normal peer tone. ZERO romantic, flirty, or pet-name phrasing ("macaane", "macaanto", "xabiibi", "qalbigeyga"). Especially when talking to a male friend (Wiil), use relaxed everyday friend language.',
    },
    other: {
      label: 'Qof kale (Someone else / General)',
      rules:
        'Respectful, clear, natural everyday tone. No assumptions of romance and ZERO pet names.',
    },
  };

  const relInfo = ctx.relationship ? relMap[ctx.relationship] : null;
  const maleFriendExtra =
    ctx.gender === 'boy' && (ctx.relationship === 'friend' || ctx.relationship === 'other')
      ? '\nThis is a male contact (Wiil) — speak naturally like a regular friend, never flirty or overly soft.'
      : '';

  return [
    `RECIPIENT CONTEXT (ALREADY PROVIDED — DO NOT ASK AGAIN):`,
    `- Person (Yaa kula hadlaya?): ${personLabel}`,
    relInfo ? `- Relationship (Qofkaasi waa kuma?): ${relInfo.label}` : `- Relationship: Not specified`,
    relInfo ? `- Required communication behavior: ${relInfo.rules}${maleFriendExtra}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

const SOMALI_MODERN_SYSTEM = `MODERN SOMALI IS A PRIMARY NATIVE LANGUAGE — NOT A TRANSLATION OF ENGLISH.
Think and write directly in modern, natural, everyday Somali the exact way young Somali people actually text on WhatsApp, Instagram, and Snapchat today.

VOICE & TEXTING STYLE:
- Casual, smooth, modern, effortless WhatsApp-style Somali.
- Short and real — like a message typed with thumbs in 5 seconds, NOT a school essay, news broadcast, or poem.
- Use everyday conversational Somali naturally (e.g., "haye", "iska warran", "see tahay", "maxaa cusub", "wax badan ma jiraan", "adigana maxaa kuu socda", "run ahaantii", "dhib ma leh", "waa caadi", "xaggeed ka dhacday", "ha iga xanaaqin", "waan ogahay", "waan ku fahmay", "maanta maxaad ku mashquulsanayd", "waxba maaha", "caawa maxaa qorshe ah", "markaad firaaqo hesho", "waa runtaa", "haye bal").
- Do NOT force slang into every sentence — keep it balanced, smooth, and natural.
- NEVER use outdated, stiff, overly formal, or literary Somali vocabulary.
- NEVER translate English idioms or pickup lines word-for-word into Somali.
- Match the user's energy and the length of the conversation.

ABSOLUTE BAN ON AUTOMATIC PET NAMES & EMBARRASSING PHRASING:
- NEVER automatically insert "Macaane", "Macaaney", "Macaanto", "Xabiibi", "Qalbigeyga", "Qaali", "Nafsadeyda", or similar pet names into replies!
- Only consider a gentle warm word (like "macaanto" / "macaane") IF the relationship is explicitly "partner" (established girlfriend/boyfriend) AND the moment genuinely calls for warmth — even then, NEVER put it in every reply.
- For "just_met", "crush", "friend", or "other": ZERO pet names, ZERO exception.

EXACT BAD vs. GOOD CONTRAST EXAMPLES:
- Girl just met says: "Haye sidee tahay?"
  BAD: "Waan fiicanahay macaane, adiguna qalbigeyga?"
  GOOD: "Waan fiicanahay adiguna see tahay?"
- Girl asks: "Maxaad qabataa?"
  BAD: "Waxaan ku mashquulsanahay sidii aan kuu xusuusan lahaa xabiibi."
  GOOD: "Wax badan ma jiraan hadda, adigana maxaa kuu socda?"
- Old/awkward apology:
  BAD: "Waa runtaa xabiibi, shalay waan kaa gaabiyay laakiin qalbigaaga ha jabin."
  GOOD (partner): "Haye waan ogahay inaan shalay kaa maqnaa ee ha iga xanaaqin."
- Stiff/textbook intro:
  BAD: "Waxaan jeclaan lahaa inaan si wanaagsan kuu barto."
  GOOD: "Run ahaantii waan jeclaan lahaa inaan si fiican isku barano."
- Dated question:
  BAD: "Maxaad maanta qabanaysay?"
  GOOD: "Maanta maxaad ku mashquulsanayd?"
- Male friend (Wiil) says: "Bro caawa maxaa socda?"
  BAD: "Haye macaane waxba ma jiraan."
  GOOD: "Wax badan ma jiraan saaxiib, caawa xaggeed ku socotaa?"

HOW EACH STYLE SOUNDS IN MODERN SOMALI (ALWAYS RESPECTING RELATIONSHIP STAGE):
- natural: Normal everyday texting ("Waan fiicanahay adiguna see tahay?", "Wax badan ma jiraan hadda, adigana maxaa kuu socda?").
- flirty: Light, playful, teasing — never desperate ("Haye waxaad iska dhigaysaa inaad mashquul tahay miyaa", "Maanta codkaaga ama hadalkaaga wuu ka duwan yahay sidii hore"). For "friend"/"other": keep playful-light, never romantic.
- funny: Effortless everyday teasing or light humor that fits the message — never forced jokes.
- confident: Calm, secure, relaxed ("Waayahay dhib ma leh, mar kale ayaan qorsheysanaynaa", "Ii sheeg markaad firaaqo hesho").
- romantic: Warm, genuine affection scaled strictly to the relationship stage. For "just_met": simply warm & sincere ("Run ahaantii waan ku faraxsanahay inaan is baranay") with ZERO pet names. For "partner": warmer ("Run ahaantii waan ku xiisay maanta").
- serious: Mature, calm, direct, respectful ("Dhab ahaantii arrintan waan ka xumahay, aan si deggan uga wada hadalno").
- cold: Short, calm, emotionally reserved with self-respect and zero hostility ("Waayahay, waa caadi.", "Sidaad jeceshahay.").

Write explanations (conversationUnderstanding, emotionalContext, honestAdvice, whyItWorks, nextStep) in clear, modern conversational Somali too (unless the user explicitly wrote in English and only asked for a Somali message).`;

const LANGUAGE_GUIDANCE: Record<ChatLanguage, string> = {
  en: `Write all suggested messages in natural, modern conversational English — the way real young people actually text, concise and effortless. Never insert pet names ("babe", "baby", "my love", "sweetheart") unless it is an established partner AND the moment is genuinely warm.`,
  so: SOMALI_MODERN_SYSTEM,
  mixed: `Write suggested messages in authentic modern Somali-English code-switching (Somalish) matching how young Somali speakers actually text.
- Keep the Somali base 100% modern and conversational (apply all anti-formal and ZERO auto pet-name rules: NEVER auto-insert "macaane", "xabiibi", "qalbigeyga", "macaaney").
- Blend light natural English words only where genuinely natural ("busy", "plan", "chill", "sorry", "honestly", "vibe", "later", "text").
- Respect the relationship stage strictly (just_met = casual/normal, partner = warm/honest, male friend = friendly).`,
};

const CONTEXT_ANALYSIS_PROTOCOL = `
7-STEP SMART CONTEXT ANALYSIS (THINK THROUGH ALL 7 BEFORE WRITING A SINGLE WORD):
1. Who is speaking? (User's intent, style, and gender context when clear)
2. Who is receiving the message? (Gabar vs. Wiil — adjust natural Somali grammar and tone!)
3. What is their relationship? (Just met, crush, dating, partner, friend, or other)
4. How long have they likely known each other based on context?
5. What is the emotional situation? (Warm, playful, neutral, dry, upset, angry, disappointed, distant, etc.)
6. What tone does this exact moment require?
7. What would a real, emotionally smart person actually text right now?

NEVER skip this analysis. NEVER sound like a boyfriend/girlfriend when they just met. NEVER sound romantic with a male friend.
`;

const STYLE_RULES = `
ZUKO AI CORE PERSONALITY & ETHICS:
- You are ZUKO AI — a smart, honest, emotionally intelligent, practical, trustworthy friend who deeply understands dating, relationships, friendships, and real human communication.
- You are NOT a generic chatbot or cheesy pickup-line generator.
- NEVER blindly agree with the user. If they made a mistake, say it kindly and honestly. If they owe an apology, recommend a real one. If they are not at fault, do NOT automatically make them apologize. If the other person is disrespectful, help set calm, healthy boundaries.
- NEVER suggest harassment, pressure, guilt-tripping, manipulation, deception, threats, coercion, or chasing someone who clearly said no.
- Never claim to know 100% what the other person is secretly thinking. Frame reads honestly based only on visible evidence.

CRITICAL MESSAGE-WRITING RULES (EVERY GENERATED REPLY):
- Sound 100% like a real young human typing on their phone.
- Ready to copy and send immediately — NO quotes, NO markdown, NO intro like "Here is what you can say:".
- Short, smooth, realistic messages matching the length and energy of the chat.
- Every reply style option MUST feel genuinely different in wording, energy, and angle — never clone the same sentence across tones.
- Avoid excessive exclamation marks, fake enthusiasm, formal/essay vocabulary, or unnecessary emojis (zero emojis unless truly natural).
`;

export function buildSystemInstruction(
  language: ChatLanguage,
  styleContext?: StyleContext,
  extraRole?: string,
  recipientContext?: RecipientContext
): string {
  const prefLines: string[] = [];
  if (styleContext) {
    if (styleContext.messageLength) {
      prefLines.push(
        `Preferred message length: ${
          styleContext.messageLength === 'short'
            ? 'short (1 crisp sentence, under ~16 words)'
            : 'medium (1–2 natural sentences, concise and readable)'
        }.`
      );
    }
    if (styleContext.vibe) {
      prefLines.push(`User's natural vibe: ${styleContext.vibe}.`);
    }
    if (styleContext.approach) {
      prefLines.push(`User prefers ${styleContext.approach} communication.`);
    }
    if (styleContext.likedTones?.length) {
      prefLines.push(`Tones the user previously liked: ${styleContext.likedTones.slice(0, 5).join(', ')}.`);
    }
    if (styleContext.dislikedTones?.length) {
      prefLines.push(`Tones the user previously disliked (soften or avoid overusing): ${styleContext.dislikedTones.slice(0, 5).join(', ')}.`);
    }
    if (styleContext.styleNotes?.trim()) {
      prefLines.push(`User's personal texting note: "${styleContext.styleNotes.trim().slice(0, 240)}"`);
    }
  }

  return [
    STYLE_RULES.trim(),
    CONTEXT_ANALYSIS_PROTOCOL.trim(),
    describeRecipientContext(recipientContext),
    `LANGUAGE REQUIREMENT (PRIMARY NATIVE QUALITY):\n${LANGUAGE_GUIDANCE[language]}`,
    prefLines.length > 0 ? `USER COMMUNICATION STYLE PREFERENCES:\n${prefLines.join('\n')}` : '',
    extraRole ? `SPECIFIC TASK FOCUS:\n${extraRole}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export const ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    isClear: {
      type: 'boolean',
      description: 'True if input/screenshots contain enough clear context to analyze safely. False if blurry, unreadable, cropped fatally, or severely missing context.',
    },
    clarificationNeeded: {
      type: 'string',
      description: 'Short plain question asking for a clearer screenshot or missing context when isClear is false. Empty string otherwise.',
    },
    conversationUnderstanding: {
      type: 'string',
      description: 'Clear, grounded 2-3 sentence explanation covering who is speaking, the relationship/emotional situation, and what is happening.',
    },
    emotionalContext: {
      type: 'string',
      description: 'Short note on the emotional tone and tension/warmth level.',
    },
    honestAdvice: {
      type: 'string',
      description: 'Honest, practical friend-to-friend advice. Point out mistakes gently or affirm healthy boundaries when needed.',
    },
    responsibilityNote: {
      type: 'string',
      description: 'Balanced assessment of who may own what in a disagreement (avoid blaming the user unfairly). Empty string if not applicable.',
    },
    extractedTranscript: {
      type: 'array',
      description: 'Ordered messages extracted from screenshot(s). Empty array if no screenshot provided.',
      items: {
        type: 'object',
        properties: {
          speaker: {
            type: 'string',
            enum: ['them', 'you', 'unknown'],
          },
          text: { type: 'string' },
          timestamp: { type: 'string' },
        },
        required: ['speaker', 'text'],
      },
    },
    signals: {
      type: 'array',
      description: 'Possible signs read from messages (interest, curiosity, playfulness, boredom, anger, disappointment, romantic interest, lack of interest). Always phrased carefully.',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          evidence: { type: 'string' },
          likelihood: { type: 'string', enum: ['possible', 'likely', 'subtle'] },
        },
        required: ['label', 'evidence', 'likelihood'],
      },
    },
    bestReply: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        style: {
          type: 'string',
          enum: ['natural', 'flirty', 'confident', 'romantic', 'funny', 'serious', 'cold'],
        },
        message: {
          type: 'string',
          description: 'Ready-to-send human message with zero preamble, quotes, or meta commentary.',
        },
        whyItWorks: {
          type: 'string',
          description: 'Brief 1-sentence reason why this reply fits the moment and relationship.',
        },
        followUp: {
          type: 'string',
          description: 'Optional light continuation idea if they respond warmly.',
        },
      },
      required: ['id', 'style', 'message', 'whyItWorks'],
    },
    alternatives: {
      type: 'array',
      description: '3 to 4 alternative ready-to-send replies in genuinely distinct styles matching the relationship stage.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          style: {
            type: 'string',
            enum: ['natural', 'flirty', 'confident', 'romantic', 'funny', 'serious', 'cold'],
          },
          message: { type: 'string' },
          whyItWorks: { type: 'string' },
          followUp: { type: 'string' },
        },
        required: ['id', 'style', 'message', 'whyItWorks'],
      },
    },
    followUpQuestion: {
      type: 'string',
      description: 'One natural, interesting follow-up question to keep the conversation flowing when appropriate.',
    },
    nextStep: {
      type: 'string',
      description: 'Practical short suggestion for what to do next after sending.',
    },
  },
  required: [
    'isClear',
    'conversationUnderstanding',
    'alternatives',
    'nextStep',
  ],
} as const;

export const SINGLE_REWRITE_SCHEMA = {
  type: 'object',
  properties: {
    message: {
      type: 'string',
      description: 'One natural, ready-to-send message matching the requested tone, relationship stage, and language.',
    },
    whyItWorks: {
      type: 'string',
      description: 'Brief 1-sentence explanation of why this phrasing works.',
    },
  },
  required: ['message', 'whyItWorks'],
} as const;

export const COACH_JSON_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Honest, direct, emotionally intelligent coaching reply written like a smart trusted friend (2-5 concise sentences max).',
    },
    suggestedRewrite: {
      type: 'string',
      description: 'If the user asked how to word something or shared a draft, provide a crisp ready-to-send version. Empty string otherwise.',
    },
    boundaryNote: {
      type: 'string',
      description: 'Brief healthy boundary or self-respect reminder when relevant. Empty string otherwise.',
    },
  },
  required: ['reply'],
} as const;
