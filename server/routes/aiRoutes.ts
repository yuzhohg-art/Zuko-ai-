import { Router } from 'express';
import {
  analyzeConversationScreenshots,
  detectLanguageSignals,
  generateSmartReplies,
  polishLanguageMessage,
  restyleSingleReply,
  runCoachTurn,
} from '../aiService.ts';
import {
  analyzeScreenshotRequestSchema,
  coachRequestSchema,
  generateRepliesRequestSchema,
  languageCheckRequestSchema,
  restyleReplyRequestSchema,
} from '../validation.ts';
import { createRateLimiter, handleApiError } from '../security.ts';

export const aiRouter = Router();

const aiLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30 });
aiRouter.use(aiLimiter);

aiRouter.post('/analyze-screenshot', async (req, res) => {
  const parsed = analyzeScreenshotRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid screenshot payload. Upload 1–5 clear PNG, JPEG, or WebP screenshots.',
    });
    return;
  }

  try {
    const data = await analyzeConversationScreenshots(parsed.data);
    res.json(data);
  } catch (error) {
    handleApiError(res, error);
  }
});

aiRouter.post('/generate-replies', async (req, res) => {
  const parsed = generateRepliesRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please enter a message or situation description (up to 4,000 characters).',
    });
    return;
  }

  try {
    const data = await generateSmartReplies(parsed.data);
    res.json(data);
  } catch (error) {
    handleApiError(res, error);
  }
});

aiRouter.post('/restyle-reply', async (req, res) => {
  const parsed = restyleReplyRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid tone-change request.' });
    return;
  }

  try {
    const data = await restyleSingleReply(parsed.data);
    res.json(data);
  } catch (error) {
    handleApiError(res, error);
  }
});

aiRouter.post('/coach', async (req, res) => {
  const parsed = coachRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please type a message for your coach.' });
    return;
  }

  try {
    const data = await runCoachTurn(parsed.data);
    res.json(data);
  } catch (error) {
    handleApiError(res, error);
  }
});

aiRouter.post('/language-check', async (req, res) => {
  const parsed = languageCheckRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid language polish request.' });
    return;
  }

  try {
    const detected = detectLanguageSignals(parsed.data.text);
    const polished = await polishLanguageMessage(parsed.data);
    res.json({ detected, ...polished });
  } catch (error) {
    handleApiError(res, error);
  }
});
