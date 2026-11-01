import { Router, Request, Response } from 'express';
import prisma from '../db/prisma.js';
import { authenticate, requireAccount, AuthenticatedRequest } from '../middleware/auth.js';
import { z } from 'zod';

const router = Router();

const updateRamBudgetSchema = z.object({
  ram: z.number().int().positive().optional(),
  totalMentalRam: z.number().int().positive().optional(),
  capacityBaseUnits: z.number().int().positive().max(480).optional()
});

const badDayToggleSchema = z.object({
  enabled: z.boolean()
});

const upgradeSchema = z.object({
  tier: z.enum(['FREE', 'PREMIUM', 'LIFETIME'])
});

router.use(authenticate);
router.use(requireAccount);

/**
 * GET /api/user
 * Fetch authenticated user profile
 */
router.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id }
    });
    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }
    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch user' });
  }
});

/**
 * PATCH /api/user/ram
 * Update daily capacity budget
 */
router.patch('/ram', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parsed = updateRamBudgetSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: parsed.error.format() });
      return;
    }

    const newRam = parsed.data.totalMentalRam ?? parsed.data.ram ?? 16;
    const capacityBaseUnits = parsed.data.capacityBaseUnits ?? 240;

    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        totalMentalRam: newRam,
        capacityBaseUnits
      }
    });

    res.json({
      success: true,
      message: `Energy budget updated to ${updated.totalMentalRam}`,
      data: updated
    });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to update capacity budget' });
  }
});

/**
 * POST /api/user/bad-day-toggle
 * Halves current budget for survival routines
 */
router.post('/bad-day-toggle', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parsed = badDayToggleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: parsed.error.format() });
      return;
    }

    const { enabled } = parsed.data;
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }

    const effectiveRam = enabled ? Math.max(4, Math.floor(user.totalMentalRam / 2)) : user.totalMentalRam;

    res.json({
      success: true,
      badDayActive: enabled,
      effectiveRam,
      originalRam: user.totalMentalRam,
      message: enabled
        ? 'Bad Day Mode Active: Schedule halved to protect your energy.'
        : 'Bad Day Mode Deactivated: Standard pace restored.'
    });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to toggle Bad Day mode' });
  }
});

/**
 * POST /api/user/upgrade
 * Webhook-only subscription verification endpoint.
 * Direct client self-upgrades are disabled (HTTP 501) pending StoreKit 2 / Google Play Billing webhooks.
 */
router.post('/upgrade', (_req: Request, res: Response) => {
  res.status(501).json({
    success: false,
    error: 'Direct client upgrades disabled. Subscriptions require verified Apple StoreKit 2 or Google Play Billing receipts.'
  });
});

/**
 * POST /api/user/referral-claim
 * Atomic, concurrency-safe referral XP claim.
 * Eliminates TOCTOU race condition via atomic DB conditional update.
 */
router.post('/referral-claim', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const now = new Date();
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Atomic conditional update: strictly match if lastReferralShareTime is null OR older than 24 hours
    const result = await prisma.user.updateMany({
      where: {
        id: userId,
        OR: [
          { lastReferralShareTime: null },
          { lastReferralShareTime: { lte: twentyFourHoursAgo } }
        ]
      },
      data: {
        xpPoints: { increment: 250 },
        lastReferralShareTime: now
      }
    });

    if (result.count === 0) {
      // Race condition or cooldown active: fetch user's current timestamp to compute exact remaining cooldown
      const currentUser = await prisma.user.findUnique({ where: { id: userId } });
      const lastTime = currentUser?.lastReferralShareTime?.getTime() || 0;
      const elapsed = Date.now() - lastTime;
      const remainingHours = Math.max(1, Math.ceil((24 * 60 * 60 * 1000 - elapsed) / (60 * 60 * 1000)));

      res.status(429).json({
        success: false,
        cooldownRemainingHours: remainingHours,
        error: `Referral XP already claimed today. Next reward available in ${remainingHours}h.`
      });
      return;
    }

    const updated = await prisma.user.findUnique({ where: { id: userId } });

    res.json({
      success: true,
      xpAwarded: 250,
      totalXp: updated?.xpPoints ?? 0,
      message: '🎁 +250 XP • Thank you for sharing Cove with a fellow warrior!'
    });
  } catch (error) {
    console.error('[POST /api/user/referral-claim] error:', error);
    res.status(500).json({ success: false, error: 'Failed to process referral claim' });
  }
});

/**
 * DELETE /api/user
 * Apple-mandated Account Erasure (Guideline 5.1.1(v)):
 * Permanently deletes user account, cascading delete to all personal tasks.
 */
router.delete('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    await prisma.$transaction([
      prisma.task.deleteMany({ where: { userId } }),
      prisma.user.delete({ where: { id: userId } })
    ]);
    res.json({
      success: true,
      message: 'Account and all schedule data have been permanently erased.'
    });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      // Idempotent deletion: record was already erased
      res.json({
        success: true,
        message: 'Account was already erased.'
      });
      return;
    }
    console.error('[DELETE /user] Error erasing account:', error);
    res.status(500).json({ success: false, error: 'Failed to delete account' });
  }
});

export default router;
