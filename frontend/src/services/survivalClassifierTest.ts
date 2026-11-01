import { parseTaskLocally } from './localParser';

interface TestCase {
  phrase: string;
  expectedSurvival: boolean;
  expectedMaxBase?: number;
}

const TEST_CORPUS: TestCase[] = [
  // 1. True Positives (Personal Physiological Routines)
  { phrase: 'Drink water and take morning vitamins', expectedSurvival: true },
  { phrase: 'take morning vitamins', expectedSurvival: true },
  { phrase: 'took my meds', expectedSurvival: true },
  { phrase: 'taking daily insulin dose', expectedSurvival: true },
  { phrase: 'take prescription pills', expectedSurvival: true },
  { phrase: 'have daily supplements', expectedSurvival: true },
  { phrase: 'drink a glass of water', expectedSurvival: true },
  { phrase: 'stay hydrated today', expectedSurvival: true },
  { phrase: 'drink some water', expectedSurvival: true },
  { phrase: 'eat breakfast', expectedSurvival: true },
  { phrase: 'eat lunch', expectedSurvival: true },
  { phrase: 'eat dinner', expectedSurvival: true },
  { phrase: 'have a meal', expectedSurvival: true },
  { phrase: 'grab a quick bite', expectedSurvival: true },
  { phrase: 'brush my teeth', expectedSurvival: true },
  { phrase: 'brush teeth', expectedSurvival: true },
  { phrase: 'take a warm shower', expectedSurvival: true },
  { phrase: 'take a relaxing bath', expectedSurvival: true },
  { phrase: 'floss teeth', expectedSurvival: true },
  { phrase: 'go to sleep', expectedSurvival: true },
  { phrase: 'take a short nap', expectedSurvival: true },
  { phrase: 'blood sugar check', expectedSurvival: true },
  { phrase: 'drink herbal tea', expectedSurvival: true },
  { phrase: 'take my morning medication', expectedSurvival: true },
  { phrase: 'swallow allergy pill', expectedSurvival: true },
  { phrase: 'nebulizer treatment', expectedSurvival: true },
  { phrase: 'have a healthy snack', expectedSurvival: true },
  { phrase: 'get into bed and sleep', expectedSurvival: true },

  // 1b. Adversarial Self-Care Accompaniments (Must NOT trigger negative "with" or "pick up" filters)
  { phrase: 'Take medication with food', expectedSurvival: true },
  { phrase: 'Take pills with water', expectedSurvival: true },
  { phrase: 'Brush teeth with the new toothpaste', expectedSurvival: true },
  { phrase: 'Take vitamins with breakfast', expectedSurvival: true },
  { phrase: 'Take insulin dose with dinner', expectedSurvival: true },
  { phrase: 'Pick up my prescription from pharmacy', expectedSurvival: true },
  { phrase: 'take meds with a glass of water', expectedSurvival: true },
  // 1c. Clinical & Context-Rich Self-Care (Meals in settings, plant-based, paper cups, ordering solitary meals)
  { phrase: 'Eat lunch in the garden', expectedSurvival: true },
  { phrase: 'Eat a plant-based breakfast', expectedSurvival: true },
  { phrase: 'drink water from a paper cup', expectedSurvival: true },
  { phrase: 'order lunch', expectedSurvival: true },

  // 2b. Broader Interpersonal Roles (Rahul, Aunt Meena, kids)
  { phrase: 'lunch with Rahul', expectedSurvival: false },
  { phrase: 'dinner with Aunt Meena', expectedSurvival: false },
  { phrase: 'lunch with the kids', expectedSurvival: false },


  // 2. Specific Probe Tests from Expert Review (False Positive Traps)
  { phrase: 'have lunch with Priya', expectedSurvival: false },
  { phrase: 'eat lunch with my sister', expectedSurvival: false },
  { phrase: 'have dinner with my wife', expectedSurvival: false },
  { phrase: 'pick up meds for mom', expectedSurvival: false },
  { phrase: 'Review meds inventory spreadsheet', expectedSurvival: false },
  { phrase: 'write report on sleep research', expectedSurvival: false },
  { phrase: 'clean the shower drain', expectedSurvival: false },
  { phrase: 'sleep training the baby', expectedSurvival: false },

  // 3. Social / Business Negative Contexts
  { phrase: 'have dinner with the in-laws', expectedSurvival: false },
  { phrase: 'eat lunch with the CEO and pitch investors', expectedSurvival: false },
  { phrase: 'dinner with the team', expectedSurvival: false },
  { phrase: 'business lunch with client', expectedSurvival: false },
  { phrase: 'lunch with manager to discuss promotion', expectedSurvival: false },
  { phrase: 'breakfast with interview candidate', expectedSurvival: false },
  { phrase: 'dinner party with friends', expectedSurvival: false },

  // 4. Domestic Chores & External Tasks
  { phrase: 'hydrate the plants', expectedSurvival: false },
  { phrase: 'water the garden flowers', expectedSurvival: false },
  { phrase: 'take a bath mat to the laundromat', expectedSurvival: false },
  { phrase: 'wash the bathroom door mat', expectedSurvival: false },
  { phrase: 'feed the dog and cat', expectedSurvival: false },
  { phrase: 'clean the cat litter box', expectedSurvival: false },
  { phrase: 'buy groceries and food for week', expectedSurvival: false },
  { phrase: 'restock paper towels and soap', expectedSurvival: false },
  { phrase: 'pick up medication for dog', expectedSurvival: false },
  { phrase: 'clean the aquarium filter', expectedSurvival: false },
  { phrase: 'buy puppy food from pet store', expectedSurvival: false },
  { phrase: 'water the lawn and front flowers', expectedSurvival: false },
  { phrase: 'dry clean winter coat', expectedSurvival: false },

  // 5. High Cognitive / Work Tasks
  { phrase: 'Do quarterly taxes', expectedSurvival: false, expectedMaxBase: 120 },
  { phrase: 'Deep focus coding on backend API', expectedSurvival: false, expectedMaxBase: 96 },
  { phrase: 'Write thesis chapter 4', expectedSurvival: false, expectedMaxBase: 120 },
  { phrase: 'Pitch deck review for series A', expectedSurvival: false, expectedMaxBase: 96 },
  { phrase: 'Prepare presentation for board of directors', expectedSurvival: false, expectedMaxBase: 120 },
  { phrase: 'Study for organic chemistry final exam', expectedSurvival: false, expectedMaxBase: 120 },
  { phrase: 'Audit quarterly balance sheet', expectedSurvival: false, expectedMaxBase: 120 },
  { phrase: 'Refactor core database schema', expectedSurvival: false, expectedMaxBase: 96 },
  { phrase: 'negotiate salary with manager', expectedSurvival: false },
  { phrase: 'Team sync standup meeting', expectedSurvival: false },
  { phrase: 'Review contract invoices', expectedSurvival: false }
];

let passed = 0;
let failed = 0;

for (const tc of TEST_CORPUS) {
  const result = parseTaskLocally(tc.phrase);

  let failureReason = '';
  if (result.isSurvivalTask !== tc.expectedSurvival) {
    failureReason = `expected isSurvivalTask=${tc.expectedSurvival}, got ${result.isSurvivalTask}`;
  } else if (tc.expectedMaxBase && (result.baseUnits || 0) < tc.expectedMaxBase) {
    failureReason = `expected baseUnits >= ${tc.expectedMaxBase}, got ${result.baseUnits}`;
  }

  if (failureReason) {
    console.error(`❌ FAIL: "${tc.phrase}" -> ${failureReason}`);
    failed++;
  } else {
    console.log(`✅ PASS: "${tc.phrase}" -> survival=${result.isSurvivalTask}, baseUnits=${result.baseUnits}, ramCost=${result.ramCost}`);
    passed++;
  }
}

console.log(`\nResults: ${passed} passed, ${failed} failed out of ${TEST_CORPUS.length} tests.`);
if (failed > 0) {
  process.exit(1);
}
