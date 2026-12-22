import { Router } from 'express';
import {
  appendTurnPair,
  clearOwnerData,
  createConversation,
  createSavedResponse,
  deleteConversation,
  deleteSavedResponse,
  getConversation,
  getFeedbackSummary,
  getPreferences,
  getStorageStats,
  listConversations,
  listMessages,
  listSavedResponses,
  recordFeedback,
  updateConversation,
  upsertPreferences,
} from '../db.ts';
import {
  appendTurnPairSchema,
  createConversationSchema,
  feedbackSchema,
  preferencesUpdateSchema,
  saveResponseSchema,
  updateConversationSchema,
} from '../validation.ts';
import { createRateLimiter, handleApiError, type ScopedRequest } from '../security.ts';

export const dataRouter = Router();

const dataLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 120 });
dataRouter.use(dataLimiter);

// Preferences & Theme
dataRouter.get('/preferences', (req: ScopedRequest, res) => {
  try {
    const prefs = getPreferences(req.ownerId!);
    const stats = getStorageStats(req.ownerId!);
    res.json({ ...prefs, stats });
  } catch (error) {
    handleApiError(res, error);
  }
});

dataRouter.put('/preferences', (req: ScopedRequest, res) => {
  const parsed = preferencesUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid preferences data.' });
    return;
  }
  try {
    const updated = upsertPreferences(req.ownerId!, parsed.data);
    res.json(updated);
  } catch (error) {
    handleApiError(res, error);
  }
});

// Conversations CRUD
dataRouter.get('/conversations', (req: ScopedRequest, res) => {
  try {
    res.json({ conversations: listConversations(req.ownerId!) });
  } catch (error) {
    handleApiError(res, error);
  }
});

dataRouter.post('/conversations', (req: ScopedRequest, res) => {
  const parsed = createConversationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid conversation profile details.' });
    return;
  }
  try {
    const conversation = createConversation(req.ownerId!, parsed.data);
    res.status(201).json({ conversation });
  } catch (error) {
    handleApiError(res, error);
  }
});

dataRouter.get('/conversations/:id', (req: ScopedRequest, res) => {
  try {
    const conversation = getConversation(req.ownerId!, req.params.id);
    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ conversation, messages: listMessages(req.ownerId!, req.params.id) });
  } catch (error) {
    handleApiError(res, error);
  }
});

dataRouter.patch('/conversations/:id', (req: ScopedRequest, res) => {
  const parsed = updateConversationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid update data.' });
    return;
  }
  try {
    const updated = updateConversation(req.ownerId!, req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ conversation: updated });
  } catch (error) {
    handleApiError(res, error);
  }
});

dataRouter.delete('/conversations/:id', (req: ScopedRequest, res) => {
  try {
    const ok = deleteConversation(req.ownerId!, req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    handleApiError(res, error);
  }
});

// Conversation Messages
dataRouter.get('/conversations/:id/messages', (req: ScopedRequest, res) => {
  try {
    const conv = getConversation(req.ownerId!, req.params.id);
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ messages: listMessages(req.ownerId!, req.params.id) });
  } catch (error) {
    handleApiError(res, error);
  }
});

dataRouter.post('/conversations/:id/turns', (req: ScopedRequest, res) => {
  const parsed = appendTurnPairSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid conversation turn payload.' });
    return;
  }
  try {
    const result = appendTurnPair(
      req.ownerId!,
      req.params.id,
      parsed.data.userTurn,
      parsed.data.zukoTurn,
      parsed.data.newSummary
    );
    if (!result) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.status(201).json(result);
  } catch (error) {
    handleApiError(res, error);
  }
});

// Saved Individual Responses
dataRouter.get('/saved-responses', (req: ScopedRequest, res) => {
  try {
    res.json({ savedResponses: listSavedResponses(req.ownerId!) });
  } catch (error) {
    handleApiError(res, error);
  }
});

dataRouter.post('/saved-responses', (req: ScopedRequest, res) => {
  const parsed = saveResponseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid saved response payload.' });
    return;
  }
  try {
    const saved = createSavedResponse(req.ownerId!, parsed.data);
    res.status(201).json({ savedResponse: saved });
  } catch (error) {
    handleApiError(res, error);
  }
});

dataRouter.delete('/saved-responses/:id', (req: ScopedRequest, res) => {
  try {
    const ok = deleteSavedResponse(req.ownerId!, req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Saved response not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    handleApiError(res, error);
  }
});

// Feedback Collection
dataRouter.get('/feedback', (req: ScopedRequest, res) => {
  try {
    res.json(getFeedbackSummary(req.ownerId!));
  } catch (error) {
    handleApiError(res, error);
  }
});

dataRouter.post('/feedback', (req: ScopedRequest, res) => {
  const parsed = feedbackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid feedback payload.' });
    return;
  }
  try {
    const summary = recordFeedback(req.ownerId!, parsed.data);
    res.status(201).json(summary);
  } catch (error) {
    handleApiError(res, error);
  }
});

// Privacy: Export & Clear Data
dataRouter.get('/data/export', (req: ScopedRequest, res) => {
  try {
    const ownerId = req.ownerId!;
    const conversations = listConversations(ownerId).map((conv) => ({
      ...conv,
      messages: listMessages(ownerId, conv.id),
    }));
    res.json({
      exportedAt: new Date().toISOString(),
      preferences: getPreferences(ownerId),
      conversations,
      savedResponses: listSavedResponses(ownerId),
      feedback: getFeedbackSummary(ownerId),
    });
  } catch (error) {
    handleApiError(res, error);
  }
});

dataRouter.delete('/data/clear', (req: ScopedRequest, res) => {
  try {
    clearOwnerData(req.ownerId!);
    res.json({ cleared: true });
  } catch (error) {
    handleApiError(res, error);
  }
});
