import { Router, Response, NextFunction } from 'express';
import { env } from '../config.js';
import { prisma } from '../db/prisma.js';
import { validateBody } from '../middleware/validate.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';
import { parseAiTaskSchema, breakdownTaskSchema } from '../types/index.js';
import { parseTaskWithGemini, parseTaskWithLocalNlp, breakdownTaskWithGemini, breakdownTaskWithLocalRules } from '../services/gemini.js';
import { sanitizeSensitivePrompt, detectAdversarialPrompt } from '../utils/security.js';

const router = Router();

// Enforce strict authentication across all AI endpoints (Prevents BOLA & Spark exhaustion)
router.use(authenticate);

/**
 * POST /api/ai/parse-task
 * Parses natural language task description ("Call doc at 3 for 20 mins").
 * Applies GDPR Art. 9 PII/Medical sanitization before external LLM transmission.
 * Scoped to authenticated user (prevents quota hijacking).
 */
router.post('/parse-task', validateBody(parseAiTaskSchema), async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { prompt, currentDate } = req.body;
    const referenceDate = currentDate ? new Date(currentDate) : new Date();

    // 0. Prompt length cap to prevent token stuffing & CPU DOS
    if (typeof prompt === 'string' && prompt.length > 500) {
      res.status(400).json({
        success: false,
        error: 'Prompt exceeds maximum allowed length of 500 characters'
      });
      return;
    }

    // 1. Guests receive ZERO server-side Gemini AI (100% processed via deterministic on-device NLP)
    // Completely closes the free-money account-farming loop
    if (req.user?.isGuest) {
      const safeParsed = parseTaskWithLocalNlp(prompt, referenceDate);
      res.json({
        success: true,
        data: safeParsed,
        aiSparksRemaining: 0,
        message: 'Task parsed via offline deterministic local engine (Guest Tier)'
      });
      return;
    }

    const userId = req.user!.id;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }

    // 0. Pre-flight Deterministic Jailbreak / Adversarial Scanner (Saves Quota & Enforces Determinism)
    const adversarialCheck = detectAdversarialPrompt(prompt);
    if (adversarialCheck.isAdversarial) {
      console.warn(`[Adversarial Prompt Intercepted]: "${prompt}" matched ${adversarialCheck.matchedPattern}`);
      const safeParsed = parseTaskWithLocalNlp(prompt, referenceDate);
      res.json({
        success: true,
        data: safeParsed,
        aiSparksRemaining: user.aiSparksRemaining,
        adversarialBlocked: true,
        message: 'Task parsed via deterministic local safety engine'
      });
      return;
    }

    // 1. GDPR Privacy & Special Category Data Isolation (Zero-Cloud Leakage for Health/Meds)
    const { sanitized: privacyPreservingPrompt, hadSensitiveContent } = sanitizeSensitivePrompt(prompt);

    // 2. Parse Task: Never send health/medication data off-device; parse locally with zero cloud exposure
    let parsedTask;
    let didConsumeSpark = false;

    if (hadSensitiveContent || env.ENABLE_CLOUD_AI !== 'true') {
      // Sensitive health/medication data or disabled cloud AI is 100% processed locally without touching Gemini or burning sparks
      parsedTask = parseTaskWithLocalNlp(prompt, referenceDate);
    } else {
      // Atomically check and deduct sparks BEFORE invoking Gemini API (prevents free-money DoS loop)
      if (user.subscriptionTier === 'FREE') {
        const r = await prisma.user.updateMany({
          where: { id: userId, subscriptionTier: 'FREE', aiSparksRemaining: { gt: 0 } },
          data: { aiSparksRemaining: { decrement: 1 } }
        });
        if (r.count === 0) {
          res.status(429).json({
            success: false,
            error: 'No AI sparks remaining. Upgrade to Pro or use zero-cost offline parsing.'
          });
          return;
        }
        didConsumeSpark = true;
      }

      try {
        parsedTask = await parseTaskWithGemini(privacyPreservingPrompt, referenceDate);
      } catch (parseError) {
        console.warn('[AI Parse Error, refunding spark and using local fallback]:', parseError);
        if (didConsumeSpark) {
          await prisma.user.update({
            where: { id: userId },
            data: { aiSparksRemaining: { increment: 1 } }
          });
        }
        parsedTask = parseTaskWithLocalNlp(prompt, referenceDate);
      }
    }

    const updatedUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { aiSparksRemaining: true }
    });

    res.json({
      success: true,
      data: parsedTask,
      aiSparksRemaining: updatedUser?.aiSparksRemaining ?? user.aiSparksRemaining,
      privacySanitized: hadSensitiveContent,
      message: 'Task parsed securely'
    });
  } catch (error) {
    try {
      const prompt = req.body?.prompt || 'New Task';
      const fallbackParsed = parseTaskWithLocalNlp(prompt, new Date());
      res.json({
        success: true,
        data: fallbackParsed,
        aiSparksRemaining: 50,
        fallbackActivated: true,
        message: 'Task parsed via offline backup engine'
      });
    } catch {
      next(error);
    }
  }
});

/**
 * POST /api/ai/breakdown-task
 * Breaks down tasks into gentle micro-steps.
 * Scoped to authenticated user with local neurodivergent fallback.
 */
router.post('/breakdown-task', validateBody(breakdownTaskSchema), async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, category } = req.body;
    const { sanitized } = sanitizeSensitivePrompt(title);
    let steps: string[] = [];

    if (req.user?.isGuest || env.ENABLE_CLOUD_AI !== 'true') {
      steps = breakdownTaskWithLocalRules(title, category);
    } else {
      try {
        steps = await breakdownTaskWithGemini(sanitized, category);
      } catch {
        steps = breakdownTaskWithLocalRules(title, category);
      }
    }

    res.json({
      success: true,
      data: { steps },
      message: 'Task broken down into micro-steps'
    });
  } catch (error) {
    try {
      const steps = breakdownTaskWithLocalRules(req.body?.title || 'New Task', req.body?.category);
      res.json({
        success: true,
        data: { steps },
        message: 'Task broken down via local neurodivergent heuristics'
      });
    } catch {
      next(error);
    }
  }
});

export default router;
