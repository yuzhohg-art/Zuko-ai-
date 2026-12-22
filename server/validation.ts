import { z } from 'zod';

export const replyStyleEnum = z.enum([
  'natural',
  'flirty',
  'confident',
  'romantic',
  'funny',
  'serious',
  'cold',
]);

export const chatLanguageEnum = z.enum(['en', 'so', 'mixed']);
export const uiLanguageEnum = z.enum(['en', 'so']);
export const platformEnum = z.enum(['whatsapp', 'instagram', 'messenger', 'telegram', 'other']);
export const personGenderEnum = z.enum(['girl', 'boy']);
export const relationshipStageEnum = z.enum([
  'just_met',
  'crush',
  'getting_to_know',
  'dating',
  'girlfriend',
  'boyfriend',
  'partner',
  'friend',
  'other',
]);
export const conversationModeEnum = z.enum([
  'new-girl',
  'relationship',
  'screenshot',
  'smart-reply',
  'coach',
  'generator',
]);

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

function matchesImageMagicBytes(mimeType: 'image/png' | 'image/jpeg' | 'image/webp', base64: string): boolean {
  try {
    const clean = base64.replace(/\s+/g, '');
    if (!clean || !BASE64_RE.test(clean.slice(0, 64))) return false;
    const head = Buffer.from(clean.slice(0, 32), 'base64');
    if (head.length < 12) return false;
    if (mimeType === 'image/png') {
      return head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    }
    if (mimeType === 'image/jpeg') {
      return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    }
    if (mimeType === 'image/webp') {
      return (
        head.subarray(0, 4).toString('ascii') === 'RIFF' &&
        head.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    return false;
  } catch {
    return false;
  }
}

export const styleProfileSchema = z
  .object({
    preferredLanguage: chatLanguageEnum.optional(),
    uiLanguage: uiLanguageEnum.optional(),
    messageLength: z.enum(['short', 'medium']).optional(),
    vibe: z.enum(['casual', 'funny', 'serious', 'romantic']).optional(),
    approach: z.enum(['direct', 'playful']).optional(),
    onboardingCompleted: z.boolean().optional(),
    likedTones: z.array(z.string().max(40)).max(10).optional(),
    dislikedTones: z.array(z.string().max(40)).max(10).optional(),
    styleNotes: z.string().max(300).optional(),
    soundOnCopy: z.boolean().optional(),
    soundOnReply: z.boolean().optional(),
  })
  .optional();

export const recipientContextSchema = z
  .object({
    gender: personGenderEnum.nullable().optional(),
    relationship: relationshipStageEnum.nullable().optional(),
  })
  .optional();

export const screenshotItemSchema = z
  .object({
    mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
    base64Data: z
      .string()
      .min(40)
      .max(7_500_000)
      .refine((s) => BASE64_RE.test(s.slice(0, 256)) && BASE64_RE.test(s.slice(-64)), 'Invalid image encoding'),
  })
  .refine(
    (item) => matchesImageMagicBytes(item.mimeType, item.base64Data),
    'Uploaded file content does not match a valid PNG, JPEG, or WebP image.'
  );

export const historyTurnSchema = z.object({
  role: z.enum(['user', 'zuko']),
  text: z.string().max(2000),
});

export const analyzeScreenshotRequestSchema = z.object({
  screenshots: z.array(screenshotItemSchema).min(1).max(5),
  platform: platformEnum.default('whatsapp'),
  mode: z.enum(['screenshot', 'new-girl', 'relationship']).default('screenshot'),
  situation: z.string().max(200).optional(),
  extraContext: z.string().max(2000).optional(),
  preferredStyle: replyStyleEnum.default('natural'),
  language: chatLanguageEnum.default('en'),
  styleProfile: styleProfileSchema,
  recipientContext: recipientContextSchema,
  priorContext: z.array(historyTurnSchema).max(16).optional(),
});

export const generateRepliesRequestSchema = z.object({
  mode: z.enum(['smart-reply', 'new-girl', 'relationship', 'generator']).default('smart-reply'),
  subMode: z.string().max(80).optional(),
  situation: z.string().max(200).optional(),
  inputText: z.string().trim().min(1).max(4000),
  rewriteThought: z.boolean().optional(),
  preferredStyle: replyStyleEnum.default('natural'),
  language: chatLanguageEnum.default('en'),
  styleProfile: styleProfileSchema,
  recipientContext: recipientContextSchema,
  priorContext: z.array(historyTurnSchema).max(16).optional(),
  regenerateSeed: z.number().int().min(0).max(1_000_000).optional(),
});

export const restyleReplyRequestSchema = z.object({
  originalMessage: z.string().trim().min(1).max(1500),
  conversationContext: z.string().max(3000),
  targetStyle: replyStyleEnum,
  language: chatLanguageEnum.default('en'),
  styleProfile: styleProfileSchema,
  recipientContext: recipientContextSchema,
  regenerateSeed: z.number().int().min(0).max(1_000_000).optional(),
});

export const coachRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'zuko']),
        text: z.string().trim().min(1).max(3000),
      })
    )
    .min(1)
    .max(24),
  language: chatLanguageEnum.default('en'),
  styleProfile: styleProfileSchema,
  recipientContext: recipientContextSchema,
  conversationSummary: z.string().max(2000).optional(),
});

export const languageCheckRequestSchema = z.object({
  text: z.string().trim().min(1).max(1500),
  targetLanguage: chatLanguageEnum,
  recipientContext: recipientContextSchema,
});

export const preferencesUpdateSchema = z.object({
  profile: styleProfileSchema.unwrap().partial().default({}),
  theme: z.enum(['dark', 'light']).optional(),
  recipientGender: personGenderEnum.nullable().optional(),
  recipientRelationship: relationshipStageEnum.nullable().optional(),
});

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(120),
  personName: z.string().trim().min(1).max(80),
  mode: conversationModeEnum.default('new-girl'),
  platform: platformEnum.default('whatsapp'),
  language: chatLanguageEnum.default('en'),
  recipientGender: personGenderEnum.optional(),
  relationshipStage: relationshipStageEnum.optional(),
  summary: z.string().max(1500).optional(),
  lastMessagePreview: z.string().max(300).optional(),
});

export const updateConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  personName: z.string().trim().min(1).max(80).optional(),
  recipientGender: personGenderEnum.nullable().optional(),
  relationshipStage: relationshipStageEnum.nullable().optional(),
  summary: z.string().max(1500).optional(),
  lastMessagePreview: z.string().max(300).optional(),
  platform: platformEnum.optional(),
  language: chatLanguageEnum.optional(),
});

export const appendTurnPairSchema = z.object({
  userTurn: z.object({
    kind: z.enum(['screenshot', 'reply', 'coach', 'generator', 'note']).default('reply'),
    text: z.string().trim().min(1).max(4000),
    transcriptText: z.string().max(6000).optional(),
    replyStyle: z.string().max(40).optional(),
  }),
  zukoTurn: z.object({
    kind: z.enum(['screenshot', 'reply', 'coach', 'generator', 'note']).default('reply'),
    text: z.string().trim().min(1).max(4000),
    analysisSummary: z.string().max(2000).optional(),
    suggestedReplies: z.array(z.string().max(1500)).max(8).optional(),
    replyStyle: z.string().max(40).optional(),
  }),
  newSummary: z.string().max(1500).optional(),
});

export const saveResponseSchema = z.object({
  conversationId: z.string().max(100).nullable().optional(),
  style: replyStyleEnum,
  language: chatLanguageEnum.default('en'),
  message: z.string().trim().min(1).max(1500),
  whyItWorks: z.string().max(600).optional(),
  followUp: z.string().max(400).optional(),
  contextPreview: z.string().max(300).optional(),
});

export const feedbackSchema = z.object({
  replyStyle: replyStyleEnum,
  language: chatLanguageEnum.default('en'),
  liked: z.boolean(),
  contextMode: z.string().max(40).optional(),
  messagePreview: z.string().max(200).optional(),
});
