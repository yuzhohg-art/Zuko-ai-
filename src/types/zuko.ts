export type AppView =
  | 'dashboard'
  | 'new-girl'
  | 'relationship'
  | 'screenshot'
  | 'smart-reply'
  | 'coach'
  | 'generator'
  | 'history'
  | 'settings';

export type ReplyStyle =
  | 'natural'
  | 'flirty'
  | 'confident'
  | 'romantic'
  | 'funny'
  | 'serious'
  | 'cold';

export type ChatLanguage = 'en' | 'so' | 'mixed';
export type UiLanguage = 'en' | 'so';

export type NewGirlSubMode =
  | 'start'
  | 'flirt'
  | 'continue'
  | 'read'
  | 'rejection';

export type RelationshipSituation =
  | 'angry_girlfriend'
  | 'argument'
  | 'misunderstanding'
  | 'apology'
  | 'jealousy'
  | 'romantic'
  | 'distance'
  | 'trust'
  | 'disagreement'
  | 'sweet'
  | 'anniversary'
  | 'reconciliation';

export type MessagingPlatform =
  | 'whatsapp'
  | 'instagram'
  | 'messenger'
  | 'telegram'
  | 'other';

export interface CommunicationStyleProfile {
  preferredLanguage: ChatLanguage;
  uiLanguage: UiLanguage;
  messageLength: 'short' | 'medium';
  vibe: 'casual' | 'funny' | 'serious' | 'romantic';
  approach: 'direct' | 'playful';
  onboardingCompleted: boolean;
  likedTones: string[];
  dislikedTones: string[];
  styleNotes: string;
  soundOnCopy: boolean;
  soundOnReply: boolean;
}

export const DEFAULT_STYLE_PROFILE: CommunicationStyleProfile = {
  preferredLanguage: 'en',
  uiLanguage: 'en',
  messageLength: 'short',
  vibe: 'casual',
  approach: 'playful',
  onboardingCompleted: false,
  likedTones: [],
  dislikedTones: [],
  styleNotes: '',
  soundOnCopy: false,
  soundOnReply: false,
};

export interface ExtractedMessage {
  speaker: 'them' | 'you' | 'unknown';
  text: string;
  timestamp?: string;
}

export interface ReplyOption {
  id: string;
  style: ReplyStyle;
  message: string;
  whyItWorks: string;
  followUp?: string;
}

export interface SignalReading {
  label: string;
  evidence: string;
  likelihood: 'possible' | 'likely' | 'subtle';
}

export interface AnalysisResponse {
  isClear: boolean;
  clarificationNeeded?: string;
  conversationUnderstanding: string;
  emotionalContext?: string;
  honestAdvice?: string;
  responsibilityNote?: string;
  extractedTranscript?: ExtractedMessage[];
  signals?: SignalReading[];
  bestReply?: ReplyOption;
  alternatives: ReplyOption[];
  followUpQuestion?: string;
  nextStep: string;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'zuko';
  text: string;
  suggestedRewrite?: string;
  boundaryNote?: string;
  createdAt: number;
}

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
  gender: PersonGender | null;
  relationship: RelationshipStage | null;
}

export const PERSON_GENDER_OPTIONS: Array<{
  id: PersonGender;
  labelSo: string;
  labelEn: string;
}> = [
  { id: 'girl', labelSo: 'Gabar', labelEn: 'Girl' },
  { id: 'boy', labelSo: 'Wiil', labelEn: 'Boy' },
];

export const RELATIONSHIP_STAGE_OPTIONS: Array<{
  id: RelationshipStage;
  labelSo: string;
  labelEn: string;
}> = [
  { id: 'just_met', labelSo: 'Qof aan hadda bartay', labelEn: 'Someone I just met' },
  { id: 'crush', labelSo: 'Qof aan xiisaynayo', labelEn: 'Someone I like' },
  { id: 'getting_to_know', labelSo: 'Qof aan baranayo', labelEn: "Someone I'm getting to know" },
  { id: 'dating', labelSo: 'Qof aan shukaansanayo', labelEn: "Someone I'm flirting with" },
  { id: 'girlfriend', labelSo: 'Saaxiibteyda', labelEn: 'Girlfriend' },
  { id: 'boyfriend', labelSo: 'Saaxiibkayga', labelEn: 'Boyfriend' },
  { id: 'friend', labelSo: 'Saaxiib', labelEn: 'Friend' },
];

export interface ConversationProfile {
  id: string;
  ownerId: string;
  title: string;
  personName: string;
  mode: 'new-girl' | 'relationship' | 'screenshot' | 'smart-reply' | 'coach' | 'generator';
  platform: MessagingPlatform;
  language: ChatLanguage;
  recipientGender?: PersonGender;
  relationshipStage?: RelationshipStage;
  summary: string;
  lastMessagePreview: string;
  turnCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ConversationTurn {
  id: string;
  ownerId: string;
  role: 'user' | 'zuko';
  kind: 'screenshot' | 'reply' | 'coach' | 'generator' | 'note';
  text: string;
  transcriptText: string;
  replyStyle: string;
  analysisSummary: string;
  suggestedReplies: string[];
  createdAtMs: number;
}

export interface SavedResponseItem {
  id: string;
  conversationId: string | null;
  style: ReplyStyle;
  language: ChatLanguage;
  message: string;
  whyItWorks: string;
  followUp: string;
  contextPreview: string;
  createdAtMs: number;
}

export interface StorageStats {
  conversations: number;
  messages: number;
  savedResponses: number;
  feedbackEvents: number;
}

export interface FeedbackSummary {
  totalEvents: number;
  likedCount: number;
  dislikedCount: number;
  recent: Array<{
    id: string;
    replyStyle: string;
    liked: boolean;
    contextMode: string;
    createdAtMs: number;
  }>;
}

export interface UploadedScreenshot {
  id: string;
  name: string;
  mimeType: string;
  base64Data: string;
  previewUrl: string;
  sizeBytes: number;
}

export const REPLY_STYLES: { id: ReplyStyle; label: string; labelSo: string; hint: string }[] = [
  { id: 'natural', label: 'Natural', labelSo: 'Dabiici', hint: 'Real, everyday phrasing' },
  { id: 'flirty', label: 'Flirty', labelSo: 'Shukaansi', hint: 'Playful and charming' },
  { id: 'confident', label: 'Confident', labelSo: 'Kalsooni', hint: 'Calm and composed' },
  { id: 'romantic', label: 'Romantic', labelSo: 'Jacayl', hint: 'Warm and affectionate' },
  { id: 'funny', label: 'Funny', labelSo: 'Qosol', hint: 'Light humor when it fits' },
  { id: 'serious', label: 'Serious', labelSo: 'Dhab ah', hint: 'Direct and mature' },
  { id: 'cold', label: 'Cold', labelSo: 'Qabow', hint: 'Short and emotionally calm' },
];

export const RELATIONSHIP_SITUATIONS: {
  id: RelationshipSituation;
  label: string;
  labelSo: string;
  promptHint: string;
}[] = [
  { id: 'angry_girlfriend', label: 'Angry Girlfriend', labelSo: 'Gabadh Xanaaqsan', promptHint: 'They are upset and heated right now' },
  { id: 'argument', label: 'Argument', labelSo: 'Dood', promptHint: 'Active conflict going back and forth' },
  { id: 'misunderstanding', label: 'Misunderstanding', labelSo: 'Is-faham Daro', promptHint: 'Something got taken the wrong way' },
  { id: 'apology', label: 'Apology', labelSo: 'Raali Gelin', promptHint: 'Owning a real mistake sincerely' },
  { id: 'jealousy', label: 'Jealousy', labelSo: 'Masayr', promptHint: 'Reassuring or calming insecurity' },
  { id: 'romantic', label: 'Romantic Talk', labelSo: 'Wadahadal Jacayl', promptHint: 'Deepening warmth and closeness' },
  { id: 'distance', label: 'Emotional Distance', labelSo: 'Fogaansho Dareen', promptHint: 'They feel quiet or pulled back' },
  { id: 'trust', label: 'Trust Issues', labelSo: 'Kalsooni Daro', promptHint: 'Rebuilding clarity and honesty' },
  { id: 'disagreement', label: 'Disagreement', labelSo: 'Khilaaf', promptHint: 'Different opinions without fighting' },
  { id: 'sweet', label: 'Sweet Message', labelSo: 'Fariin Macaan', promptHint: 'Make them smile naturally' },
  { id: 'anniversary', label: 'Anniversary', labelSo: 'Sanad-guuro', promptHint: 'Meaningful milestone message' },
  { id: 'reconciliation', label: 'Reconciliation', labelSo: 'Heshiisiin', promptHint: 'Reconnecting after tension or silence' },
];

export const PLATFORMS: { id: MessagingPlatform; label: string }[] = [
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'messenger', label: 'Messenger' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'other', label: 'Other' },
];
