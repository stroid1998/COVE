import { AiParsedTaskDraft, Category, Task, TimelineItem, TransitionBuffer, RamStats } from '../types';
import { METAPHOR_CONFIGS, DAILY_BASE_CAPACITY, EnergyMetaphor, toDisplayUnits } from '../utils/energyNormalization';
import { isTaskOnLogicalDay, getLogicalDateString } from '../utils/dateUtils';

/**
 * Context-Aware Survival Routine & Cognitive Weight Classifier.
 * Implements strict negative guards to prevent false positives while capturing
 * essential biological physiological maintenance routines.
 */
/**
 * Clinical Safety Net: Personal medication and vital physiological maintenance routines
 * are prioritized to prevent accidental omission in Bad Day Mode.
 */
const MEDICATION_SAFETY_NET = /\b(meds?|medication|vitamins?|supplements?|pills?|dose|dosage|prescription|insulin|inhaler|nebulizer|blood\s+sugar|glucose|dawai|dawa)\b/i;
const PRESCRIBER_NOUNS_REGEX = /\b(doctor|dr\.?|pharmacist|physician|nurse|gp|therapist|psychiatrist|pediatrician|specialist|surgeon)\b/i;
const THIRD_PARTY_ERRAND_REGEX = /\b(pick\s+up|refill|fetch|buy|order|get|give|administer(\s+to)?)\s+(the\s+|my\s+)?(mom|dad|mother|father|wife|husband|sister|brother|dog|cat|puppy|kitty|pet|baby|kids?|children|grandma|grandpa|son|daughter)'s\s+(meds?|medication|insulin|pills?|prescription)\b/i;
const FOR_THIRD_PARTY_REGEX = /\bfor\s+(mom|dad|mother|father|wife|husband|sister|brother|dog|cat|puppy|kitty|pet|baby|kids?|children|client|team)\b/i;

export function isThirdPartyErrand(text: string): boolean {
  if (PRESCRIBER_NOUNS_REGEX.test(text)) {
    return false; // Prescriber instructions ('doctor orders', 'pharmacist vitamins') are self-care, never third-party errands
  }
  return THIRD_PARTY_ERRAND_REGEX.test(text) || FOR_THIRD_PARTY_REGEX.test(text);
}

const SURVIVAL_NEGATIVE_PATTERNS: RegExp[] = [
  // Interpersonal / Social / Business companion matching (roles only, no wildcard [a-z]+)
  /\bwith\s+(the\s+|my\s+|our\s+)?(in-laws?|parents?|mom|dad|mother|father|wife|husband|partner|spouse|sister|brother|boss|ceo|cto|client|clients|team|team\s+members?|friends?|colleagues?|coworkers?|manager|candidate|investors?|family|roommates?|kids?|children|relatives?|aunt|auntie|uncle|cousin|dr\.?|mr\.?|mrs\.?|ms\.?|meena|rahul|priya|sarah|alex|john)\b/i,
  /\b(pitch|investors?|presentation|deck|negotiat(e|ion)|client\s+dinner|business\s+lunch|dinner\s+party|gala|banquet|meeting|interview)\b/i,
  // Logistics, third-party tasks, errands for others
  THIRD_PARTY_ERRAND_REGEX,
  FOR_THIRD_PARTY_REGEX,
  // Retail / logistics chores (unless food/meal/meds)
  /\b(buy|order|purchase|shop(\s+for)?|deliver(y)?|restock)\s+(paper\s+towels?|soap|groceries\s+for\s+week|supplies|furniture|clothes?|appliances?)\b/i,
  // Professional research / corporate reports (matches actions on documents, preserving words like "paper cup")
  /\b(inventory|spreadsheet|audit|analysis)\b/i,
  /\b(write|draft|prepare|review)\s+([a-z]+\s+)*(report|research|paper|article|spreadsheet|study)\b/i,
  // Domestic cleaning chores / child training
  /\b(clean(\s+the)?\s+(shower\s+drain|drain|tile|litter|aquarium)|training(\s+the)?\s+baby|curtain)\b/i,
  // External target chores (watering/tending lawn, plants, garden, cleaning mats)
  /\b(water|mow|weed|rake|fertilize|prune|tend)\s+(the\s+)?(garden|lawn|plants?|flowers?|soil|crops?)\b/i,
  /\b(hydrate\s+the\s+plants?)\b/i,
  /\b(bath\s*mat|door\s*mat|laundromat|dry\s*clean(ers?)?)\b/i
];

const SURVIVAL_POSITIVE_PATTERNS: RegExp[] = [
  // Medication / Insulin / Physiological necessities
  /\b(take|took|taking|have|had|swallow|swallowed|administer)\s+([a-z]+\s+)*(meds?|medication|vitamins?|supplements?|pills?|dose|dosage|prescription|insulin|inhaler)\b/i,
  /\b((morning|evening|night|daily)\s+(meds?|medication|vitamins?|supplements?|pills?))\b/i,
  /\b(blood\s+sugar\s+check|glucose\s+check|nebulizer)\b/i,

  // Personal Hydration
  /\b(drink|drank|drinking)\s+((a\s+glass\s+of\s+|some\s+|more\s+|my\s+)?(water|electrolytes?|herbal\s+tea))\b/i,
  /\b(stay\s+hydrated|hydrate\s+body|daily\s+water\s+intake)\b/i,

  // Solitary Meals & Nourishment (eating, preparing, or ordering food for oneself)
  /\b(eat|ate|eating|have|had|order|make|cook|prepare)\s+((my\s+|a\s+|some\s+)?(healthy\s+|simple\s+|quick\s+|plant-based\s+)?(breakfast|lunch|dinner|meal|snack|food))\b/i,
  /\b(grab\s+a\s+quick\s+bite)\b/i,

  // Personal Hygiene & Sleep
  /\b(brush(\s+my)?\s+teeth|floss(\s+teeth)?|take(\s+a)?\s+(warm\s+)?shower|take(\s+a)?\s+(relaxing\s+)?bath|wash\s+face)\b/i,
  /\b(go\s+to\s+sleep|get\s+into\s+bed|bedtime\s+routine|take(\s+a)?\s+(short\s+)?nap)\b/i,

  // Personal prescription pickup
  /\b(pick\s+up\s+(my\s+)?(prescription|meds?|medication|refill))\b/i
];

interface EffortPattern {
  regex: RegExp;
  baseUnits: number;
  category: Category;
}

const EFFORT_PATTERNS: EffortPattern[] = [
  // Heavy effort: Taxes, Deep Coding, Thesis, Architecture, Exams, Pitch Deck (50% or 40% of day)
  {
    regex: /\b(taxes?|audit|financial\s+report|architecture|thesis|dissertation|surgery|exam|study\s+for|moving\s+house|presentation|board\s+of\s+directors)\b/i,
    baseUnits: 120, // 50% of 240
    category: 'FOCUS'
  },
  {
    regex: /\b(code|coding|programming|refactor|debug|write\s+essay|write\s+paper|deep\s+work|pitch(\s+deck|\s+investors?)?|contract)\b/i,
    baseUnits: 96, // 40% of 240
    category: 'FOCUS'
  },
  // Medium effort: Meetings, Syncs, Chores, Social Engagements (approx 40-45 units)
  {
    regex: /\b(meeting|zoom|sync(\s+call)?|team\s+standup|appointment|1:1|interview|dinner\s+with|lunch\s+with|call)\b/i,
    baseUnits: 45,
    category: 'MEETINGS'
  },
  {
    regex: /\b(laundry|dishes|groceries|grocery\s+shopping|cook(ing)?|clean(\s+room|\s+the)?|organize|packing|laundromat|drain)\b/i,
    baseUnits: 45,
    category: 'ADMIN'
  },
  {
    regex: /\b(emails?|slack|invoices?|paperwork|inventory|spreadsheet|report)\b/i,
    baseUnits: 40,
    category: 'ADMIN'
  },
  // Low effort: Logistics, Watering, Walking
  {
    regex: /\b(read|review\s+notes|check\s+notes|sign|pay\s+bill|text|message|reply|water(\s+the)?\s+plants?)\b/i,
    baseUnits: 30,
    category: 'ADMIN'
  },
  {
    regex: /\b(walk|stretch|yoga|light\s+exercise|fresh\s+air)\b/i,
    baseUnits: 30,
    category: 'REST'
  }
];

/**
 * Deterministic client-side task parser for offline resilience and instant fallback.
 * Strictly derives baseUnits on the LCM(240) scale to eliminate metaphor drift at creation.
 */
export function parseTaskLocally(
  prompt: string,
  referenceDate: Date = new Date(),
  metaphor: EnergyMetaphor = 'SPOONS',
  existingOverride?: { isSurvivalTask: boolean; survivalOverrideSource?: 'auto' | 'user' }
): AiParsedTaskDraft {
  const trimmed = prompt.trim();
  const lower = trimmed.toLowerCase();

  // 1. Context-Aware Survival Routine Classification with Medication Safety Net
  let isSurvivalTask = false;
  let survivalOverrideSource: 'auto' | 'user' = 'auto';

  if (existingOverride && existingOverride.survivalOverrideSource === 'user') {
    // Explicit user override ALWAYS beats heuristics and safety nets!
    isSurvivalTask = existingOverride.isSurvivalTask;
    survivalOverrideSource = 'user';
  } else {
    const isMedicationSafetyNet = MEDICATION_SAFETY_NET.test(lower) && !isThirdPartyErrand(lower) && !/\b(inventory|spreadsheet|audit)\b/i.test(lower);
    const hasNegativeContext = SURVIVAL_NEGATIVE_PATTERNS.some((rgx) => rgx.test(lower));
    isSurvivalTask = isMedicationSafetyNet || (!hasNegativeContext && SURVIVAL_POSITIVE_PATTERNS.some((rgx) => rgx.test(lower)));
  }

  // 2. Effort & Category Matching (Token-max scanning)
  let category: Category = isSurvivalTask ? 'REST' : 'ADMIN';
  let baseUnits = isSurvivalTask ? 20 : 40; // Default: 20 for survival, 40 for standard admin

  for (const ep of EFFORT_PATTERNS) {
    if (ep.regex.test(lower)) {
      baseUnits = isSurvivalTask ? Math.min(ep.baseUnits, 20) : ep.baseUnits;
      category = isSurvivalTask ? 'REST' : ep.category;
      break;
    }
  }

  // Word count heuristic if not matched to an explicit rule
  if (!isSurvivalTask && baseUnits === 40) {
    const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
    if (wordCount <= 3) {
      baseUnits = 25;
    } else if (wordCount >= 10) {
      baseUnits = 80;
      category = 'FOCUS';
    }
  }

  // 3. Duration Extraction
  let durationMinutes = 30;
  const durationMatch =
    lower.match(/for\s+(\d+)\s*(mins?|minutes?|hours?|hrs?)/i) ||
    lower.match(/(\d+)\s*(mins?|minutes?|hours?|hrs?)/i);

  if (durationMatch) {
    const val = parseInt(durationMatch[1], 10);
    const unit = durationMatch[2].toLowerCase();
    durationMinutes = unit.startsWith('h') ? val * 60 : val;
  }

  // Adjust baseUnits slightly for extreme duration if user wrote e.g. "for 2 hours"
  if (durationMinutes >= 90 && baseUnits < 120) {
    baseUnits = Math.min(120, baseUnits + 20);
  } else if (durationMinutes <= 15 && baseUnits > 20) {
    baseUnits = Math.max(20, baseUnits - 10);
  }

  // 4. Time Extraction
  let startTime: string | null = null;
  const timeMatch = lower.match(/(?:at|from)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);

  if (timeMatch) {
    let hours = parseInt(timeMatch[1], 10);
    const minutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const meridian = timeMatch[3] ? timeMatch[3].toLowerCase() : null;

    if (meridian === 'pm' && hours < 12) {
      hours += 12;
    } else if (meridian === 'am' && hours === 12) {
      hours = 0;
    } else if (!meridian && hours >= 1 && hours <= 6) {
      hours += 12;
    }

    const d = new Date(referenceDate);
    d.setHours(hours, minutes, 0, 0);
    startTime = d.toISOString();
  }

  // 5. Clean Title Formatting
  let title = prompt
    .replace(/(?:for\s+\d+\s*(?:mins?|minutes?|hours?|hrs?))/gi, '')
    .replace(/(?:(?:at|from)\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/gi, '')
    .replace(/^(to|please|schedule|remember to|need to)\s+/i, '')
    .trim();

  if (!title) {
    title = prompt.trim();
  }
  title = title.charAt(0).toUpperCase() + title.slice(1);

  // Derive display units according to active metaphor
  const ramCost = toDisplayUnits(baseUnits, metaphor);

  return {
    title,
    startTime,
    durationMinutes,
    baseUnits,
    ramCost,
    category,
    isSurvivalTask,
    survivalOverrideSource
  };
}

/**
 * Deterministic Transition Buffer Calculation.
 * Implements the Max-Selection Rule:
 * bufferMinutes = Math.max(prevTask.exitBuffer, nextTask.entryBuffer)
 * Prevents stacking (e.g. 20m + 15m = 35m) while providing sufficient restorative decompression.
 */
export function calculateDynamicBufferMinutes(prevCategory: Category, nextCategory: Category, prevDuration: number = 30): number {
  if (prevCategory === nextCategory) return 0;

  // Determine exit requirement from previous task
  let exitBuffer = 10;
  if (prevCategory === 'FOCUS') {
    exitBuffer = prevDuration >= 45 ? 20 : 15;
  } else if (prevCategory === 'MEETINGS') {
    exitBuffer = 15;
  }

  // Determine entry requirement for next task
  let entryBuffer = 10;
  if (nextCategory === 'MEETINGS') {
    entryBuffer = 15;
  } else if (nextCategory === 'FOCUS') {
    entryBuffer = 15;
  }

  // Deterministic Max Rule: Ensures Deep Work -> Meeting yields Math.max(20, 15) = 20m (never 35m)
  return Math.max(exitBuffer, entryBuffer);
}

/**
 * Computes dynamic Transition Buffers between consecutive scheduled tasks that switch category.
 */
export function buildTimelineWithTransitionBuffers(tasks: Task[], badDayMode: boolean, targetLogicalDateStr?: string): TimelineItem[] {
  const targetDate = targetLogicalDateStr || getLogicalDateString();

  const filtered = tasks.filter((t) => {
    if (t.startTime === null) return false;
    if (!isTaskOnLogicalDay(t, targetDate)) return false;
    if (badDayMode && !t.isSurvivalTask) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const timeA = a.startTime ? new Date(a.startTime).getTime() : 0;
    const timeB = b.startTime ? new Date(b.startTime).getTime() : 0;
    return timeA - timeB;
  });

  const timeline: TimelineItem[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];
    timeline.push(current);

    const next = sorted[i + 1];
    if (next && current.startTime && next.startTime && current.category !== next.category) {
      const bufferMinutes = calculateDynamicBufferMinutes(
        current.category,
        next.category,
        current.durationMinutes ?? 30
      );

      const currentEndMs = new Date(current.startTime).getTime() + (current.durationMinutes ?? 30) * 60000;
      const buffer: TransitionBuffer = {
        id: `buffer-${current.id}-${next.id}`,
        isBuffer: true,
        startTime: new Date(currentEndMs).toISOString(),
        durationMinutes: bufferMinutes,
        previousTaskId: current.id,
        nextTaskId: next.id,
        label: `${bufferMinutes}-minute adaptive transition buffer (${current.category.toLowerCase()} → ${next.category.toLowerCase()})`
      };
      timeline.push(buffer);
    }
  }

  return timeline;
}

/**
 * Computes Cognitive Capacity statistics derived strictly from summed immutable baseUnits.
 * Base budget normalized to 240 base units (or 120 in Bad Day Mode).
 * Driving usagePercentage strictly from sum(baseUnits) / effectiveMaxBase guarantees that
 * switching between 12 Spoons and 20 Battery NEVER turns 100% capacity into 120% gentle overdrive!
 */
export function computeRamStats(
  tasks: Task[],
  baseBudget: number,
  badDayMode: boolean,
  metaphor: EnergyMetaphor = 'SPOONS',
  targetLogicalDateStr?: string
): RamStats {
  const config = METAPHOR_CONFIGS[metaphor] || METAPHOR_CONFIGS.SPOONS;
  const targetDate = targetLogicalDateStr || getLogicalDateString();

  const totalBudget = badDayMode
    ? Math.max(2, Math.floor(config.maxDisplayQuota / 2))
    : config.maxDisplayQuota;

  const scheduledToday = tasks.filter((t) => {
    if (t.startTime === null) return false;
    if (!isTaskOnLogicalDay(t, targetDate)) return false;
    if (badDayMode && !t.isSurvivalTask) return false;
    return true;
  });

  // Canonical base units calculation (lossless LCM 240)
  const totalUsedBaseUnits = scheduledToday.reduce((sum, t) => {
    const base = t.baseUnits ?? (t.ramCost * config.baseUnitsPerDisplayUnit);
    return sum + base;
  }, 0);

  const effectiveMaxBase = badDayMode
    ? DAILY_BASE_CAPACITY / 2
    : DAILY_BASE_CAPACITY;

  // Usage percentage is driven mathematically by base units (lossless)
  const rawPercentage = (totalUsedBaseUnits / effectiveMaxBase) * 100;
  const usagePercentage = Math.round(rawPercentage);

  // Display used units in active metaphor
  const usedRam = Math.round(totalUsedBaseUnits / config.baseUnitsPerDisplayUnit);
  const remainingRam = Math.max(0, totalBudget - usedRam);
  const isExceeded = totalUsedBaseUnits > effectiveMaxBase;
  const overdriveDisplayUnits = isExceeded
    ? Math.max(1, Math.round((totalUsedBaseUnits - effectiveMaxBase) / config.baseUnitsPerDisplayUnit))
    : 0;

  return {
    totalBudget,
    usedRam,
    remainingRam,
    isExceeded,
    usagePercentage: Math.min(100, Math.max(0, usagePercentage)),
    overBudgetBy: overdriveDisplayUnits,
    isGentleOverdrive: isExceeded,
    overdriveDisplayUnits
  };
}
