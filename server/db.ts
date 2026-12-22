import path from 'node:path';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import type {
  ChatLanguage,
  CommunicationStyleProfile,
  ConversationProfile,
  ConversationTurn,
  MessagingPlatform,
  PersonGender,
  RelationshipStage,
  ReplyStyle,
  UiLanguage,
} from '../src/types/zuko.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
const DB_PATH = path.join(DATA_DIR, 'zuko.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  const db = new DatabaseSync(DB_PATH);
  db.exec(`PRAGMA journal_mode = WAL;`);
  db.exec(`PRAGMA busy_timeout = 5000;`);
  db.exec(`PRAGMA foreign_keys = ON;`);
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_preferences (
      owner_id TEXT PRIMARY KEY,
      preferred_language TEXT NOT NULL DEFAULT 'en',
      ui_language TEXT NOT NULL DEFAULT 'en',
      message_length TEXT NOT NULL DEFAULT 'short',
      vibe TEXT NOT NULL DEFAULT 'casual',
      approach TEXT NOT NULL DEFAULT 'playful',
      theme TEXT NOT NULL DEFAULT 'dark',
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      liked_tones_json TEXT NOT NULL DEFAULT '[]',
      disliked_tones_json TEXT NOT NULL DEFAULT '[]',
      style_notes TEXT NOT NULL DEFAULT '',
      recipient_gender TEXT,
      recipient_relationship TEXT,
      sound_on_copy INTEGER NOT NULL DEFAULT 0,
      sound_on_reply INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      title TEXT NOT NULL,
      person_name TEXT NOT NULL,
      mode TEXT NOT NULL,
      platform TEXT NOT NULL,
      language TEXT NOT NULL,
      recipient_gender TEXT,
      relationship_stage TEXT,
      summary TEXT NOT NULL DEFAULT '',
      last_message_preview TEXT NOT NULL DEFAULT '',
      turn_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_conversations_owner_updated
      ON conversations (owner_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS conversation_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      role TEXT NOT NULL,
      kind TEXT NOT NULL,
      text TEXT NOT NULL,
      transcript_text TEXT NOT NULL DEFAULT '',
      reply_style TEXT NOT NULL DEFAULT '',
      analysis_summary TEXT NOT NULL DEFAULT '',
      suggested_replies_json TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_messages_conv_created
      ON conversation_messages (conversation_id, created_at ASC);

    CREATE TABLE IF NOT EXISTS saved_responses (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      conversation_id TEXT,
      style TEXT NOT NULL,
      language TEXT NOT NULL,
      message TEXT NOT NULL,
      why_it_works TEXT NOT NULL DEFAULT '',
      follow_up TEXT NOT NULL DEFAULT '',
      context_preview TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_saved_responses_owner_created
      ON saved_responses (owner_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS feedback_events (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      reply_style TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      liked INTEGER NOT NULL,
      context_mode TEXT NOT NULL DEFAULT 'general',
      message_preview TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_feedback_owner_created
      ON feedback_events (owner_id, created_at DESC);
  `);

  const prefCols = db.prepare(`PRAGMA table_info(user_preferences)`).all() as Array<{
    name?: string;
  }>;
  const colNames = new Set(prefCols.map((c) => c.name));
  if (!colNames.has('sound_on_copy')) {
    db.exec(`ALTER TABLE user_preferences ADD COLUMN sound_on_copy INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!colNames.has('sound_on_reply')) {
    db.exec(`ALTER TABLE user_preferences ADD COLUMN sound_on_reply INTEGER NOT NULL DEFAULT 0;`);
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_messages_owner_conv_created
      ON conversation_messages (owner_id, conversation_id, created_at ASC);
  `);

  dbInstance = db;
  return db;
}

export function closeDb(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore close errors during shutdown
    }
    dbInstance = null;
  }
}

function runInTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore rollback error
    }
    throw err;
  }
}

export interface StoredPreferencesRecord {
  profile: CommunicationStyleProfile;
  theme: 'dark' | 'light';
  recipientGender: PersonGender | null;
  recipientRelationship: RelationshipStage | null;
  updatedAt: number;
}

export interface SavedResponseRecord {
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

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getPreferences(ownerId: string): StoredPreferencesRecord {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT preferred_language, ui_language, message_length, vibe, approach, theme,
              onboarding_completed, liked_tones_json, disliked_tones_json, style_notes,
              recipient_gender, recipient_relationship, sound_on_copy, sound_on_reply, updated_at
       FROM user_preferences WHERE owner_id = ?`
    )
    .get(ownerId) as Record<string, unknown> | undefined;

  if (!row) {
    return {
      profile: {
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
      },
      theme: 'dark',
      recipientGender: null,
      recipientRelationship: null,
      updatedAt: 0,
    };
  }

  return {
    profile: {
      preferredLanguage: (row.preferred_language as ChatLanguage) || 'en',
      uiLanguage: (row.ui_language as UiLanguage) || 'en',
      messageLength: (row.message_length as 'short' | 'medium') || 'short',
      vibe: (row.vibe as CommunicationStyleProfile['vibe']) || 'casual',
      approach: (row.approach as CommunicationStyleProfile['approach']) || 'playful',
      onboardingCompleted: Boolean(row.onboarding_completed),
      likedTones: safeJsonParse<string[]>(row.liked_tones_json, []),
      dislikedTones: safeJsonParse<string[]>(row.disliked_tones_json, []),
      styleNotes: String(row.style_notes || ''),
      soundOnCopy: Boolean(row.sound_on_copy),
      soundOnReply: Boolean(row.sound_on_reply),
    },
    theme: row.theme === 'light' ? 'light' : 'dark',
    recipientGender: (row.recipient_gender as PersonGender | null) || null,
    recipientRelationship: (row.recipient_relationship as RelationshipStage | null) || null,
    updatedAt: Number(row.updated_at || 0),
  };
}

export function upsertPreferences(
  ownerId: string,
  input: {
    profile: Partial<CommunicationStyleProfile>;
    theme?: 'dark' | 'light';
    recipientGender?: PersonGender | null;
    recipientRelationship?: RelationshipStage | null;
  }
): StoredPreferencesRecord {
  const db = getDb();
  const current = getPreferences(ownerId);
  const mergedProfile: CommunicationStyleProfile = {
    preferredLanguage: input.profile.preferredLanguage ?? current.profile.preferredLanguage,
    uiLanguage: input.profile.uiLanguage ?? current.profile.uiLanguage,
    messageLength: input.profile.messageLength ?? current.profile.messageLength,
    vibe: input.profile.vibe ?? current.profile.vibe,
    approach: input.profile.approach ?? current.profile.approach,
    onboardingCompleted:
      input.profile.onboardingCompleted ?? current.profile.onboardingCompleted,
    likedTones: (input.profile.likedTones ?? current.profile.likedTones).slice(0, 10),
    dislikedTones: (input.profile.dislikedTones ?? current.profile.dislikedTones).slice(0, 10),
    styleNotes: (input.profile.styleNotes ?? current.profile.styleNotes).slice(0, 300),
    soundOnCopy: input.profile.soundOnCopy ?? current.profile.soundOnCopy,
    soundOnReply: input.profile.soundOnReply ?? current.profile.soundOnReply,
  };
  const nextTheme = input.theme ?? current.theme;
  const nextGender =
    input.recipientGender !== undefined ? input.recipientGender : current.recipientGender;
  const nextRel =
    input.recipientRelationship !== undefined
      ? input.recipientRelationship
      : current.recipientRelationship;
  const now = Date.now();

  db.prepare(
    `INSERT INTO user_preferences (
      owner_id, preferred_language, ui_language, message_length, vibe, approach, theme,
      onboarding_completed, liked_tones_json, disliked_tones_json, style_notes,
      recipient_gender, recipient_relationship, sound_on_copy, sound_on_reply, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(owner_id) DO UPDATE SET
      preferred_language = excluded.preferred_language,
      ui_language = excluded.ui_language,
      message_length = excluded.message_length,
      vibe = excluded.vibe,
      approach = excluded.approach,
      theme = excluded.theme,
      onboarding_completed = excluded.onboarding_completed,
      liked_tones_json = excluded.liked_tones_json,
      disliked_tones_json = excluded.disliked_tones_json,
      style_notes = excluded.style_notes,
      recipient_gender = excluded.recipient_gender,
      recipient_relationship = excluded.recipient_relationship,
      sound_on_copy = excluded.sound_on_copy,
      sound_on_reply = excluded.sound_on_reply,
      updated_at = excluded.updated_at`
  ).run(
    ownerId,
    mergedProfile.preferredLanguage,
    mergedProfile.uiLanguage,
    mergedProfile.messageLength,
    mergedProfile.vibe,
    mergedProfile.approach,
    nextTheme,
    mergedProfile.onboardingCompleted ? 1 : 0,
    JSON.stringify(mergedProfile.likedTones),
    JSON.stringify(mergedProfile.dislikedTones),
    mergedProfile.styleNotes,
    nextGender,
    nextRel,
    mergedProfile.soundOnCopy ? 1 : 0,
    mergedProfile.soundOnReply ? 1 : 0,
    now
  );

  return getPreferences(ownerId);
}

function mapConversationRow(row: Record<string, unknown>): ConversationProfile {
  return {
    id: String(row.id),
    ownerId: String(row.owner_id),
    title: String(row.title),
    personName: String(row.person_name),
    mode: row.mode as ConversationProfile['mode'],
    platform: row.platform as MessagingPlatform,
    language: row.language as ChatLanguage,
    recipientGender: (row.recipient_gender as PersonGender) || undefined,
    relationshipStage: (row.relationship_stage as RelationshipStage) || undefined,
    summary: String(row.summary || ''),
    lastMessagePreview: String(row.last_message_preview || ''),
    turnCount: Number(row.turn_count || 0),
    createdAtMs: Number(row.created_at || 0),
    updatedAtMs: Number(row.updated_at || 0),
  };
}

export function listConversations(ownerId: string): ConversationProfile[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, owner_id, title, person_name, mode, platform, language,
              recipient_gender, relationship_stage, summary, last_message_preview,
              turn_count, created_at, updated_at
       FROM conversations WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 120`
    )
    .all(ownerId) as Record<string, unknown>[];
  return rows.map(mapConversationRow);
}

export function getConversation(ownerId: string, id: string): ConversationProfile | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, owner_id, title, person_name, mode, platform, language,
              recipient_gender, relationship_stage, summary, last_message_preview,
              turn_count, created_at, updated_at
       FROM conversations WHERE owner_id = ? AND id = ?`
    )
    .get(ownerId, id) as Record<string, unknown> | undefined;
  return row ? mapConversationRow(row) : null;
}

export function createConversation(
  ownerId: string,
  input: {
    title: string;
    personName: string;
    mode: ConversationProfile['mode'];
    platform: MessagingPlatform;
    language: ChatLanguage;
    recipientGender?: PersonGender;
    relationshipStage?: RelationshipStage;
    summary?: string;
    lastMessagePreview?: string;
  }
): ConversationProfile {
  const db = getDb();
  const id = `conv-${crypto.randomUUID()}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO conversations (
      id, owner_id, title, person_name, mode, platform, language,
      recipient_gender, relationship_stage, summary, last_message_preview,
      turn_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(
    id,
    ownerId,
    input.title.trim().slice(0, 120) || 'New conversation',
    input.personName.trim().slice(0, 80) || 'Someone',
    input.mode,
    input.platform,
    input.language,
    input.recipientGender || null,
    input.relationshipStage || null,
    (input.summary || '').slice(0, 1500),
    (input.lastMessagePreview || '').slice(0, 300),
    now,
    now
  );
  return getConversation(ownerId, id)!;
}

export function updateConversation(
  ownerId: string,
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
): ConversationProfile | null {
  const db = getDb();
  const existing = getConversation(ownerId, id);
  if (!existing) return null;

  db.prepare(
    `UPDATE conversations
     SET title = ?, person_name = ?, recipient_gender = ?, relationship_stage = ?,
         summary = ?, last_message_preview = ?, platform = ?, language = ?, updated_at = ?
     WHERE owner_id = ? AND id = ?`
  ).run(
    (patch.title ?? existing.title).trim().slice(0, 120),
    (patch.personName ?? existing.personName).trim().slice(0, 80),
    patch.recipientGender !== undefined
      ? patch.recipientGender
      : existing.recipientGender || null,
    patch.relationshipStage !== undefined
      ? patch.relationshipStage
      : existing.relationshipStage || null,
    (patch.summary ?? existing.summary).slice(0, 1500),
    (patch.lastMessagePreview ?? existing.lastMessagePreview).slice(0, 300),
    patch.platform ?? existing.platform,
    patch.language ?? existing.language,
    Date.now(),
    ownerId,
    id
  );
  return getConversation(ownerId, id);
}

export function deleteConversation(ownerId: string, id: string): boolean {
  const db = getDb();
  const result = db
    .prepare(`DELETE FROM conversations WHERE owner_id = ? AND id = ?`)
    .run(ownerId, id);
  return Number(result.changes) > 0;
}

export function listMessages(ownerId: string, conversationId: string): ConversationTurn[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, owner_id, role, kind, text, transcript_text, reply_style,
              analysis_summary, suggested_replies_json, created_at
       FROM conversation_messages
       WHERE owner_id = ? AND conversation_id = ?
       ORDER BY created_at ASC LIMIT 200`
    )
    .all(ownerId, conversationId) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    ownerId: String(r.owner_id),
    role: r.role as ConversationTurn['role'],
    kind: r.kind as ConversationTurn['kind'],
    text: String(r.text),
    transcriptText: String(r.transcript_text || ''),
    replyStyle: String(r.reply_style || ''),
    analysisSummary: String(r.analysis_summary || ''),
    suggestedReplies: safeJsonParse<string[]>(r.suggested_replies_json, []),
    createdAtMs: Number(r.created_at || 0),
  }));
}

export function appendTurnPair(
  ownerId: string,
  conversationId: string,
  userTurn: {
    kind: ConversationTurn['kind'];
    text: string;
    transcriptText?: string;
    replyStyle?: string;
  },
  zukoTurn: {
    kind: ConversationTurn['kind'];
    text: string;
    analysisSummary?: string;
    suggestedReplies?: string[];
    replyStyle?: string;
  },
  newSummary?: string
): { conversation: ConversationProfile; messages: ConversationTurn[] } | null {
  const db = getDb();
  const conv = getConversation(ownerId, conversationId);
  if (!conv) return null;

  const now = Date.now();
  const uId = `msg-${crypto.randomUUID()}`;
  const zId = `msg-${crypto.randomUUID()}`;

  return runInTransaction(db, () => {
    const insertStmt = db.prepare(
      `INSERT INTO conversation_messages (
        id, conversation_id, owner_id, role, kind, text, transcript_text,
        reply_style, analysis_summary, suggested_replies_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    insertStmt.run(
      uId,
      conversationId,
      ownerId,
      'user',
      userTurn.kind,
      userTurn.text.slice(0, 4000),
      (userTurn.transcriptText || '').slice(0, 6000),
      (userTurn.replyStyle || '').slice(0, 40),
      '',
      '[]',
      now
    );

    insertStmt.run(
      zId,
      conversationId,
      ownerId,
      'zuko',
      zukoTurn.kind,
      zukoTurn.text.slice(0, 4000),
      '',
      (zukoTurn.replyStyle || '').slice(0, 40),
      (zukoTurn.analysisSummary || '').slice(0, 2000),
      JSON.stringify((zukoTurn.suggestedReplies || []).slice(0, 8)),
      now + 1
    );

    const countRow = db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM conversation_messages WHERE owner_id = ? AND conversation_id = ?`
      )
      .get(ownerId, conversationId) as { cnt: number };

    db.prepare(
      `UPDATE conversations
       SET turn_count = ?, last_message_preview = ?, summary = ?, updated_at = ?
       WHERE owner_id = ? AND id = ?`
    ).run(
      Number(countRow.cnt || 0),
      (zukoTurn.text || userTurn.text).slice(0, 300),
      (newSummary || conv.summary).slice(0, 1500),
      now + 1,
      ownerId,
      conversationId
    );

    return {
      conversation: getConversation(ownerId, conversationId)!,
      messages: listMessages(ownerId, conversationId),
    };
  });
}

export function listSavedResponses(ownerId: string): SavedResponseRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, conversation_id, style, language, message, why_it_works,
              follow_up, context_preview, created_at
       FROM saved_responses WHERE owner_id = ? ORDER BY created_at DESC LIMIT 150`
    )
    .all(ownerId) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    conversationId: r.conversation_id ? String(r.conversation_id) : null,
    style: r.style as ReplyStyle,
    language: r.language as ChatLanguage,
    message: String(r.message),
    whyItWorks: String(r.why_it_works || ''),
    followUp: String(r.follow_up || ''),
    contextPreview: String(r.context_preview || ''),
    createdAtMs: Number(r.created_at || 0),
  }));
}

export function createSavedResponse(
  ownerId: string,
  input: {
    conversationId?: string | null;
    style: ReplyStyle;
    language: ChatLanguage;
    message: string;
    whyItWorks?: string;
    followUp?: string;
    contextPreview?: string;
  }
): SavedResponseRecord {
  const db = getDb();
  const safeConversationId =
    input.conversationId && getConversation(ownerId, input.conversationId)
      ? input.conversationId
      : null;
  const id = `sr-${crypto.randomUUID()}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO saved_responses (
      id, owner_id, conversation_id, style, language, message, why_it_works,
      follow_up, context_preview, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    ownerId,
    safeConversationId,
    input.style,
    input.language,
    input.message.trim().slice(0, 1500),
    (input.whyItWorks || '').slice(0, 600),
    (input.followUp || '').slice(0, 400),
    (input.contextPreview || '').slice(0, 300),
    now
  );

  return {
    id,
    conversationId: safeConversationId,
    style: input.style,
    language: input.language,
    message: input.message.trim().slice(0, 1500),
    whyItWorks: (input.whyItWorks || '').slice(0, 600),
    followUp: (input.followUp || '').slice(0, 400),
    contextPreview: (input.contextPreview || '').slice(0, 300),
    createdAtMs: now,
  };
}

export function deleteSavedResponse(ownerId: string, id: string): boolean {
  const db = getDb();
  const result = db
    .prepare(`DELETE FROM saved_responses WHERE owner_id = ? AND id = ?`)
    .run(ownerId, id);
  return Number(result.changes) > 0;
}

export function recordFeedback(
  ownerId: string,
  input: {
    replyStyle: ReplyStyle;
    language?: ChatLanguage;
    liked: boolean;
    contextMode?: string;
    messagePreview?: string;
  }
): FeedbackSummary {
  const db = getDb();
  const id = `fb-${crypto.randomUUID()}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO feedback_events (
      id, owner_id, reply_style, language, liked, context_mode, message_preview, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    ownerId,
    input.replyStyle,
    input.language || 'en',
    input.liked ? 1 : 0,
    (input.contextMode || 'general').slice(0, 40),
    (input.messagePreview || '').slice(0, 200),
    now
  );
  return getFeedbackSummary(ownerId);
}

export function getFeedbackSummary(ownerId: string): FeedbackSummary {
  const db = getDb();
  const totals = db
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN liked = 1 THEN 1 ELSE 0 END) AS liked_cnt,
              SUM(CASE WHEN liked = 0 THEN 1 ELSE 0 END) AS disliked_cnt
       FROM feedback_events WHERE owner_id = ?`
    )
    .get(ownerId) as { total: number; liked_cnt: number | null; disliked_cnt: number | null };

  const recentRows = db
    .prepare(
      `SELECT id, reply_style, liked, context_mode, created_at
       FROM feedback_events WHERE owner_id = ?
       ORDER BY created_at DESC LIMIT 20`
    )
    .all(ownerId) as Record<string, unknown>[];

  return {
    totalEvents: Number(totals.total || 0),
    likedCount: Number(totals.liked_cnt || 0),
    dislikedCount: Number(totals.disliked_cnt || 0),
    recent: recentRows.map((r) => ({
      id: String(r.id),
      replyStyle: String(r.reply_style),
      liked: Boolean(r.liked),
      contextMode: String(r.context_mode),
      createdAtMs: Number(r.created_at || 0),
    })),
  };
}

export function getStorageStats(ownerId: string): {
  conversations: number;
  messages: number;
  savedResponses: number;
  feedbackEvents: number;
} {
  const db = getDb();
  const conv = db
    .prepare(`SELECT COUNT(*) AS c FROM conversations WHERE owner_id = ?`)
    .get(ownerId) as { c: number };
  const msgs = db
    .prepare(`SELECT COUNT(*) AS c FROM conversation_messages WHERE owner_id = ?`)
    .get(ownerId) as { c: number };
  const sr = db
    .prepare(`SELECT COUNT(*) AS c FROM saved_responses WHERE owner_id = ?`)
    .get(ownerId) as { c: number };
  const fb = db
    .prepare(`SELECT COUNT(*) AS c FROM feedback_events WHERE owner_id = ?`)
    .get(ownerId) as { c: number };

  return {
    conversations: Number(conv.c || 0),
    messages: Number(msgs.c || 0),
    savedResponses: Number(sr.c || 0),
    feedbackEvents: Number(fb.c || 0),
  };
}

export function clearOwnerData(ownerId: string): void {
  const db = getDb();
  runInTransaction(db, () => {
    db.prepare(`DELETE FROM conversation_messages WHERE owner_id = ?`).run(ownerId);
    db.prepare(`DELETE FROM conversations WHERE owner_id = ?`).run(ownerId);
    db.prepare(`DELETE FROM saved_responses WHERE owner_id = ?`).run(ownerId);
    db.prepare(`DELETE FROM feedback_events WHERE owner_id = ?`).run(ownerId);
    db.prepare(`DELETE FROM user_preferences WHERE owner_id = ?`).run(ownerId);
  });
}
