// backend/src/services/ai.ts

/**
 * Hybrid AI service for task suggestions.
 *   1️⃣ Deterministic rule‑engine fallback (local only).
 *   2️⃣ Gemini integration for richer suggestions.
 * The exported function returns an array of suggested task titles.
 */
import prisma from '../db/prisma.js';

// Simple deterministic fallback – suggest a short‑break every 2 h of work.
function fallbackSuggestions(userId: string) {
  return ['Take a 5‑minute stretch', 'Grab a glass of water', 'Do a quick breathing exercise'];
}

export async function getTaskSuggestions(userId: string): Promise<string[]> {
  // Try Gemini first (if API key present)
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const response = await fetch('https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=' + geminiKey, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `Suggest three short tasks for a user with ID ${userId} that help reset mental RAM.` }] }],
          generationConfig: { temperature: 0.2, topK: 1, maxOutputTokens: 100 },
        }),
      });
      const data = await response.json();
      // Extract simple text suggestions – this is a very naive parser
      const suggestions = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text?.trim()).filter(Boolean);
      if (suggestions && suggestions.length) return suggestions;
    } catch (e) {
      console.warn('Gemini request failed, falling back:', e);
    }
  }
  // Fallback to deterministic suggestions
  return fallbackSuggestions(userId);
}
