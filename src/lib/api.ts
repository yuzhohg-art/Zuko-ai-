import { getClientId } from './clientId';
import type {
  AnalysisResponse,
  ChatLanguage,
  CommunicationStyleProfile,
  ConversationProfile,
  ConversationTurn,
  FeedbackSummary,
  MessagingPlatform,
  PersonGender,
  RecipientContext,
  RelationshipStage,
  ReplyStyle,
  SavedResponseItem,
  StorageStats,
} from '../types/zuko';

class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const callerSignal = options.signal;
  let timedOut = false;

  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      throw new Error('The request took too long. Please check your connection and try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    callerSignal?.removeEventListener('abort', onCallerAbort);
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  config: { retries?: number; timeoutMs?: number } = {}
): Promise<T> {
  const retries = config.retries ?? 1;
  const timeoutMs = config.timeoutMs ?? 20_000;
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Zuko-Client-Id', getClientId());

  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetchWithTimeout(
        url,
        {
          ...options,
          headers,
          credentials: 'same-origin',
        },
        timeoutMs
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
      if (!res.ok) {
        const retryableStatus = res.status === 502 || res.status === 503 || res.status === 504;
        if (attempt < retries && retryableStatus) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
          continue;
        }
        throw new HttpError(data.error || `Request failed (${res.status})`, res.status);
      }
      return data;
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        throw err;
      }
      // Never retry non-transient HTTP 4xx/500 responses (prevents duplicate mutations & wasted quota)
      if (err instanceof HttpError) {
        throw err;
      }
      lastError =
        err instanceof Error ? err : new Error('Network error while contacting ZUKO AI.');
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
    }
  }
  throw lastError || new Error('Request failed.');
}

export interface PriorTurnInput {
  role: 'user' | 'zuko';
  text: string;
}

// ============================================================
// AI Service Endpoints
// ============================================================
export function analyzeScreenshotsApi(
  params: {
    screenshots: Array<{ mimeType: string; base64Data: string }>;
    platform: MessagingPlatform;
    mode: 'screenshot' | 'new-girl' | 'relationship';
    situation?: string;
    extraContext?: string;
    preferredStyle: ReplyStyle;
    language: ChatLanguage;
    styleProfile: CommunicationStyleProfile;
    recipientContext?: RecipientContext;
    priorContext?: PriorTurnInput[];
  },
  signal?: AbortSignal
): Promise<AnalysisResponse> {
  return requestJson<AnalysisResponse>(
    '/api/zuko/analyze-screenshot',
    { method: 'POST', body: JSON.stringify(params), signal },
    { retries: 0, timeoutMs: 70_000 }
  );
}

export function generateRepliesApi(
  params: {
    mode: 'smart-reply' | 'new-girl' | 'relationship' | 'generator';
    subMode?: string;
    situation?: string;
    inputText: string;
    rewriteThought?: boolean;
    preferredStyle: ReplyStyle;
    language: ChatLanguage;
    styleProfile: CommunicationStyleProfile;
    recipientContext?: RecipientContext;
    priorContext?: PriorTurnInput[];
    regenerateSeed?: number;
  },
  signal?: AbortSignal
): Promise<AnalysisResponse> {
  return requestJson<AnalysisResponse>(
    '/api/zuko/generate-replies',
    { method: 'POST', body: JSON.stringify(params), signal },
    { retries: 0, timeoutMs: 50_000 }
  );
}

export function restyleReplyApi(params: {
  originalMessage: string;
  conversationContext: string;
  targetStyle: ReplyStyle;
  language: ChatLanguage;
  styleProfile: CommunicationStyleProfile;
  recipientContext?: RecipientContext;
  regenerateSeed?: number;
}): Promise<{ message: string; whyItWorks: string }> {
  return requestJson<{ message: string; whyItWorks: string }>(
    '/api/zuko/restyle-reply',
    { method: 'POST', body: JSON.stringify(params) },
    { retries: 0, timeoutMs: 40_000 }
  );
}

export function askCoachApi(
  params: {
    messages: Array<{ role: 'user' | 'zuko'; text: string }>;
    language: ChatLanguage;
    styleProfile: CommunicationStyleProfile;
    recipientContext?: RecipientContext;
    conversationSummary?: string;
  },
  signal?: AbortSignal
): Promise<{ reply: string; suggestedRewrite?: string; boundaryNote?: string }> {
  return requestJson<{ reply: string; suggestedRewrite?: string; boundaryNote?: string }>(
    '/api/zuko/coach',
    { method: 'POST', body: JSON.stringify(params), signal },
    { retries: 0, timeoutMs: 45_000 }
  );
}

// ============================================================
// Persistent SQLite Database Endpoints
// ============================================================
export function fetchPreferencesApi(): Promise<{
  profile: CommunicationStyleProfile;
  theme: 'dark' | 'light';
  recipientGender: PersonGender | null;
  recipientRelationship: RelationshipStage | null;
  updatedAt: number;
  stats: StorageStats;
}> {
  return requestJson('/api/preferences', { method: 'GET' }, { retries: 1, timeoutMs: 15_000 });
}

export function savePreferencesApi(payload: {
  profile: Partial<CommunicationStyleProfile>;
  theme?: 'dark' | 'light';
  recipientGender?: PersonGender | null;
  recipientRelationship?: RelationshipStage | null;
}): Promise<{
  profile: CommunicationStyleProfile;
  theme: 'dark' | 'light';
  recipientGender: PersonGender | null;
  recipientRelationship: RelationshipStage | null;
  updatedAt: number;
}> {
  return requestJson(
    '/api/preferences',
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    { retries: 0, timeoutMs: 15_000 }
  );
}

export function fetchConversationsApi(): Promise<{ conversations: ConversationProfile[] }> {
  return requestJson('/api/conversations', { method: 'GET' }, { retries: 1, timeoutMs: 15_000 });
}

export function createConversationApi(input: {
  title: string;
  personName: string;
  mode: ConversationProfile['mode'];
  platform: MessagingPlatform;
  language: ChatLanguage;
  recipientGender?: PersonGender;
  relationshipStage?: RelationshipStage;
  summary?: string;
  lastMessagePreview?: string;
}): Promise<{ conversation: ConversationProfile }> {
  return requestJson(
    '/api/conversations',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    { retries: 0, timeoutMs: 15_000 }
  );
}

export function updateConversationApi(
  id: string,
  patch: Partial<{
    title: string;
    personName: string;
    recipientGender: PersonGender | null;
    relationshipStage: RelationshipStage | null;
    summary: string;
    lastMessagePreview: string;
    platform: MessagingPlatform;
    language: ChatLanguage;
  }>
): Promise<{ conversation: ConversationProfile }> {
  return requestJson(
    `/api/conversations/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
    { retries: 0, timeoutMs: 15_000 }
  );
}

export function deleteConversationApi(id: string): Promise<{ deleted: boolean }> {
  return requestJson(
    `/api/conversations/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    { retries: 0, timeoutMs: 15_000 }
  );
}

export function fetchConversationMessagesApi(
  conversationId: string
): Promise<{ messages: ConversationTurn[] }> {
  return requestJson(
    `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
    { method: 'GET' },
    { retries: 1, timeoutMs: 15_000 }
  );
}

export function appendTurnPairApi(
  conversationId: string,
  payload: {
    userTurn: {
      kind: ConversationTurn['kind'];
      text: string;
      transcriptText?: string;
      replyStyle?: string;
    };
    zukoTurn: {
      kind: ConversationTurn['kind'];
      text: string;
      analysisSummary?: string;
      suggestedReplies?: string[];
      replyStyle?: string;
    };
    newSummary?: string;
  }
): Promise<{ conversation: ConversationProfile; messages: ConversationTurn[] }> {
  return requestJson(
    `/api/conversations/${encodeURIComponent(conversationId)}/turns`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    { retries: 0, timeoutMs: 15_000 }
  );
}

export function fetchSavedResponsesApi(): Promise<{ savedResponses: SavedResponseItem[] }> {
  return requestJson('/api/saved-responses', { method: 'GET' }, { retries: 1, timeoutMs: 15_000 });
}

export function createSavedResponseApi(payload: {
  conversationId?: string | null;
  style: ReplyStyle;
  language: ChatLanguage;
  message: string;
  whyItWorks?: string;
  followUp?: string;
  contextPreview?: string;
}): Promise<{ savedResponse: SavedResponseItem }> {
  return requestJson(
    '/api/saved-responses',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    { retries: 0, timeoutMs: 15_000 }
  );
}

export function deleteSavedResponseApi(id: string): Promise<{ deleted: boolean }> {
  return requestJson(
    `/api/saved-responses/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    { retries: 0, timeoutMs: 15_000 }
  );
}

export function fetchFeedbackApi(): Promise<FeedbackSummary> {
  return requestJson('/api/feedback', { method: 'GET' }, { retries: 1, timeoutMs: 15_000 });
}

export function submitFeedbackApi(payload: {
  replyStyle: ReplyStyle;
  language: ChatLanguage;
  liked: boolean;
  contextMode?: string;
  messagePreview?: string;
}): Promise<FeedbackSummary> {
  return requestJson(
    '/api/feedback',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    { retries: 0, timeoutMs: 15_000 }
  );
}

export function exportUserDataApi(): Promise<Record<string, unknown>> {
  return requestJson('/api/data/export', { method: 'GET' }, { retries: 0, timeoutMs: 25_000 });
}

export function clearUserDataApi(): Promise<{ cleared: boolean }> {
  return requestJson('/api/data/clear', { method: 'DELETE' }, { retries: 0, timeoutMs: 15_000 });
}

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/**
 * Compresses an uploaded image file safely in the browser before base64 upload
 * so multi-screenshot analyses stay fast and under request limits.
 */
export async function compressImageFile(
  file: File
): Promise<{
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  base64Data: string;
  previewUrl: string;
  sizeBytes: number;
}> {
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    throw new Error(
      `Unsupported image format (${file.type || 'unknown'}). Upload PNG, JPEG, or WebP screenshots.`
    );
  }
  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty. Please choose another screenshot.`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`"${file.name}" is larger than 15 MB.`);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read that image file.'));
      el.src = objectUrl;
    });

    const maxDim = 1600;
    let width = img.naturalWidth;
    let height = img.naturalHeight;
    if (!width || !height) {
      throw new Error('This image appears corrupted or empty.');
    }
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const mimeType: 'image/jpeg' = 'image/jpeg';
    const dataUrl = canvas.toDataURL(mimeType, 0.86);
    const base64Data = dataUrl.split(',')[1] || '';
    if (base64Data.length < 40) {
      throw new Error('Could not process that image. Please try another screenshot.');
    }
    const sizeBytes = Math.round((base64Data.length * 3) / 4);
    return {
      mimeType,
      base64Data,
      previewUrl: dataUrl,
      sizeBytes,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
