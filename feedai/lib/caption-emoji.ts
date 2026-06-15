const EMOJI_BY_CATEGORY: Record<string, string[]> = {
  portrait: ['✨', '🤍', '📸'],
  selfie: ['😊', '✨', '📸'],
  landscape: ['🌅', '🌊', '🏔️'],
  lifestyle: ['☀️', '✨', '🌿'],
  sport: ['💪', '⚡', '🏃'],
  animal: ['🐾', '🤍', '✨'],
  detail: ['✨', '🤍', '📷'],
};

const DEFAULT_EMOJIS = ['✨', '📸', '🌿', '☀️', '🤍'];

const HAS_EMOJI = /\p{Extended_Pictographic}/u;

function pickEmoji(category: string, variant: number): string {
  const pool = EMOJI_BY_CATEGORY[category.toLowerCase()] ?? DEFAULT_EMOJIS;
  return pool[variant % pool.length]!;
}

function emojiTargets(count: number): { minimum: number; target: number } {
  if (count <= 0) return { minimum: 0, target: 0 };
  const minimum = Math.max(1, Math.ceil(count / 3));
  const target = Math.min(count, Math.max(minimum, Math.ceil((2 * count) / 3)));
  return { minimum, target };
}

function ensureCaptionEmoji(text: string, category: string, variant: number): string {
  const line = text.trim();
  if (!line || HAS_EMOJI.test(line)) return line;
  return `${line} ${pickEmoji(category, variant)}`;
}

function voiceEmojiTargets(voice: string): { minimum: number; target: number } {
  switch (voice) {
    case 'minimal':
    case 'quote':
      return { minimum: 0, target: 0 };
    case 'decale':
      return { minimum: 0, target: 1 };
    default:
      return emojiTargets(3);
  }
}

/** Sur 3 propositions — emoji selon voix + type de photo (pool). */
export function ensureCaptionsWithEmoji(
  captions: string[],
  photoCategory = 'lifestyle',
  captionCategory = 'ambiance',
): string[] {
  if (!captions.length) return captions;

  const result = captions.map((c) => c.trim());
  const { minimum, target } = voiceEmojiTargets(captionCategory);
  let current = result.filter((line) => line && HAS_EMOJI.test(line)).length;

  if (current >= target) return result;

  let want = Math.max(minimum, target) - current;
  const without = result
    .map((line, i) => ({ line, i }))
    .filter(({ line }) => line && !HAS_EMOJI.test(line))
    .map(({ i }) => i);

  const spreadOrder = (i: number) => {
    const mod = i % 3;
    if (mod === 0) return 0;
    if (mod === 2) return 1;
    return 2;
  };
  without.sort((a, b) => spreadOrder(a) - spreadOrder(b));

  for (const idx of without) {
    if (want <= 0) break;
    result[idx] = ensureCaptionEmoji(result[idx]!, photoCategory, idx);
    want -= 1;
    current += 1;
  }

  return result;
}
