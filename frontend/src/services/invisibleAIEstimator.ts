export type EffortTier = 'ROUTINE' | 'LOW' | 'MEDIUM' | 'HEAVY';

export interface EstimatedTaskAttributes {
  /** Canonical effort score on our 240-unit LCM scale */
  baseUnits: number;
  effortTier: EffortTier;
  /** True only when matched against critical personal physiological routines (meds, personal hydration, solo meals, personal hygiene) */
  isSurvivalEssential: boolean;
  detectedCategory: 'REST' | 'ADMIN' | 'FOCUS' | 'MEETINGS';
}

/**
 * Explicit Negative Context Guard:
 * If a task contains interpersonal, business, external object, or chore context,
 * it CANNOT be a personal survival routine.
 */
const SURVIVAL_NEGATIVE_PATTERNS: RegExp[] = [
  // Interpersonal / Social / Business
  /\b(with(\s+the)?\s+(in-laws|ceo|investors?|client|boss|manager|team|colleagues?|interviewers?|executives?|board|friends?))\b/i,
  /\b(pitch|investors?|presentation|deck|negotiat(e|ion)|client\s+dinner|business\s+lunch|dinner\s+party|gala|banquet)\b/i,
  // External targets (gardening, pets, domestic cleaning)
  /\b(plants?|garden|lawn|flowers?|crops?|soil|cat|dog|puppy|kitten|pets?|aquarium)\b/i,
  /\b(bath\s*mat|door\s*mat|rug|carpet|laundromat|dry\s*clean(ers?)?|gutter|car\s*wash)\b/i,
  // Shopping / Buying / Logistics
  /\b(buy|order|purchase|shop(\s+for)?|pick\s+up|deliver(y)?|restock)\b/i,
];

/**
 * Positive Physiological Survival Patterns:
 * Strictly solo personal biological necessities that protect health during Bad Day Mode.
 */
const SURVIVAL_POSITIVE_PATTERNS: RegExp[] = [
  // Medication / Vitamins / Physiological management (supports past/present/future verbs and modifiers)
  /\b(take|took|taking|have|had|swallow|swallowed|swallowing|administer)\s+([a-z]+\s+)*(meds?|medication|vitamins?|supplements?|pills?|dose|dosage|prescription|insulin|inhaler)\b/i,
  /\b((morning|evening|night|daily)\s+(meds?|medication|vitamins?|supplements?|pills?))\b/i,
  /\b(blood\s+sugar\s+check|glucose\s+check|nebulizer)\b/i,

  // Personal Hydration (human bodily fluid intake)
  /\b(drink|drank|drinking)\s+((a\s+glass\s+of\s+|some\s+|more\s+|my\s+)?(water|electrolytes?|herbal\s+tea))\b/i,
  /\b(stay\s+hydrated|hydrate\s+body|daily\s+water\s+intake)\b/i,

  // Simple Solo Meals & Nourishment (without external meetings/events)
  /\b(eat|ate|eating|have|had)\s+((my\s+|a\s+|some\s+)?(healthy\s+|simple\s+|quick\s+)?(breakfast|lunch|dinner|meal|snack|food))\b/i,
  /\b(make\s+(simple\s+)?lunch|prepare\s+(quick\s+)?dinner|grab\s+a\s+quick\s+bite)\b/i,

  // Personal Hygiene & Sleep
  /\b(brush(\s+my)?\s+teeth|floss(\s+teeth)?|take(\s+a)?\s+(warm\s+)?shower|take(\s+a)?\s+(relaxing\s+)?bath|wash\s+face)\b/i,
  /\b(go\s+to\s+sleep|get\s+into\s+bed|bedtime\s+routine|take(\s+a)?\s+(short\s+)?nap)\b/i,
];

interface EffortRule {
  pattern: RegExp;
  baseUnits: number;
  tier: EffortTier;
  category: EstimatedTaskAttributes['detectedCategory'];
}

const EFFORT_RULES: EffortRule[] = [
  // HEAVY EFFORT (High cognitive load: Taxes, Deep Coding, Architecture, Audits, Moving, Executive Pitch)
  {
    pattern: /\b(taxes?|audit|financial\s+report|architecture|thesis|dissertation|surgery|exam|study\s+for|moving\s+house|presentation|board\s+of\s+directors)\b/i,
    baseUnits: 120, // 50% of 240 (6 spoons / 8 drops / 10 battery)
    tier: 'HEAVY',
    category: 'FOCUS',
  },
  {
    pattern: /\b(code|coding|programming|refactor|debug|write\s+essay|write\s+paper|deep\s+work|pitch(\s+deck|\s+investors?)?)\b/i,
    baseUnits: 96,
    tier: 'HEAVY',
    category: 'FOCUS',
  },

  // MEDIUM EFFORT (Meetings, Collaborations, Chores, Social Events)
  {
    pattern: /\b(meeting|zoom|sync(\s+call)?|team\s+standup|appointment|1:1|interview|dinner\s+with|lunch\s+with)\b/i,
    baseUnits: 45,
    tier: 'MEDIUM',
    category: 'MEETINGS',
  },
  {
    pattern: /\b(laundry|dishes|groceries|grocery\s+shopping|cook(ing)?|clean(\s+room)?|organize|packing|laundromat)\b/i,
    baseUnits: 45,
    tier: 'MEDIUM',
    category: 'ADMIN',
  },
  {
    pattern: /\b(emails?|slack|invoices?|paperwork|contract\s+review)\b/i,
    baseUnits: 40,
    tier: 'MEDIUM',
    category: 'ADMIN',
  },

  // LOW EFFORT (Quick Logistics, Light Reading, Walk, Watering)
  {
    pattern: /\b(read|review\s+notes|check\s+notes|sign|pay\s+bill|text|message|reply|water(\s+the)?\s+plants?)\b/i,
    baseUnits: 30,
    tier: 'LOW',
    category: 'ADMIN',
  },
  {
    pattern: /\b(walk|stretch|yoga|light\s+exercise|fresh\s+air)\b/i,
    baseUnits: 30,
    tier: 'LOW',
    category: 'REST',
  },

  // ROUTINE EFFORT (Solo Physiological Self-Care)
  {
    pattern: /\b(meds?|water|pill|vitamins?|breathe|shower|brush\s+teeth)\b/i,
    baseUnits: 20, // 1 spoon / 1.33 drops
    tier: 'ROUTINE',
    category: 'REST',
  },
];

export class InvisibleAIEstimator {
  /**
   * Deterministic client-side task estimation.
   * Runs in sub-milliseconds on device with zero external server calls.
   */
  public static estimateTask(rawTitle: string): EstimatedTaskAttributes {
    const cleanedTitle = rawTitle.trim();

    // 1. Check for negative survival indicators first (interpersonal, business, gardening, chores)
    const hasNegativeContext = SURVIVAL_NEGATIVE_PATTERNS.some((regex) =>
      regex.test(cleanedTitle)
    );

    // 2. Evaluate positive survival patterns only if negative context is ABSENT
    const isSurvivalEssential = !hasNegativeContext && SURVIVAL_POSITIVE_PATTERNS.some((regex) =>
      regex.test(cleanedTitle)
    );

    // 3. Scan effort rules (heavy keywords take precedence)
    for (const rule of EFFORT_RULES) {
      if (rule.pattern.test(cleanedTitle)) {
        return {
          baseUnits: isSurvivalEssential ? Math.min(rule.baseUnits, 20) : rule.baseUnits,
          effortTier: isSurvivalEssential ? 'ROUTINE' : rule.tier,
          isSurvivalEssential,
          detectedCategory: isSurvivalEssential ? 'REST' : rule.category,
        };
      }
    }

    // 4. Fallback heuristic based on word count
    const wordCount = cleanedTitle.split(/\s+/).filter(Boolean).length;
    let fallbackUnits = isSurvivalEssential ? 20 : 45;
    let fallbackTier: EffortTier = isSurvivalEssential ? 'ROUTINE' : 'MEDIUM';

    if (!isSurvivalEssential) {
      if (wordCount <= 3) {
        fallbackUnits = 25;
        fallbackTier = 'LOW';
      } else if (wordCount >= 10) {
        fallbackUnits = 80;
        fallbackTier = 'HEAVY';
      }
    }

    return {
      baseUnits: fallbackUnits,
      effortTier: fallbackTier,
      isSurvivalEssential,
      detectedCategory: isSurvivalEssential ? 'REST' : 'ADMIN',
    };
  }
}
