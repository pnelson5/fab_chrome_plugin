export interface DeckCard {
  count: number;
  name: string;
  pitch?: 'red' | 'yel' | 'blu';
}

export interface Decklist {
  title: string;
  event?: string;
  format?: string;
  hero: string;
  cards: DeckCard[];
}

// Matches lines like "1x Zen" or "2x Arcane Polarity (red)"
const CARD_LINE = /^(\d+)x (.+?)(?:\s+\((red|yel|blu)\))?$/;

/**
 * Parses raw article text from a fabtcg.com decklist page into a structured
 * Decklist. Returns null if the text doesn't match the expected "Import to GEM"
 * format (e.g. if fabtcg.com changes their page structure).
 */
export function parseDecklistText(rawText: string): Decklist | null {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Title is the first line containing " – " (em dash with spaces).
  // If the line has a breadcrumb prefix (e.g. "Home  Decklists  Player – Hero – Event"),
  // split on runs of 2+ spaces and take the first segment that contains " – ".
  const rawTitleLine = lines.find((l) => l.includes(' \u2013 ') || l.includes(' \u2014 '));
  if (!rawTitleLine) return null;
  const titleSegments = rawTitleLine.split(/\s{2,}/);
  const title =
    titleSegments.find((s) => s.includes(' \u2013 ') || s.includes(' \u2014 ')) ?? rawTitleLine;

  // "Import to GEM" must be present — it's Fabrary's required format marker
  const gemIndex = lines.indexOf('Import to GEM');
  if (gemIndex === -1) return null;

  // Parse metadata key-value pairs (Event, Format) then the Hero label
  let event: string | undefined;
  let format: string | undefined;
  let hero: string | undefined;
  let cardStartIndex = -1;

  let i = gemIndex + 1;
  while (i < lines.length) {
    const line = lines[i];
    if (!line) {
      i++;
      continue;
    }

    if ((line === 'Event' || line === 'Format' || line === 'Hero') && i + 1 < lines.length) {
      const value = lines[i + 1];
      if (!value) {
        i++;
        continue;
      }

      if (line === 'Event') event = value;
      else if (line === 'Format') format = value;
      else {
        hero = value;
        cardStartIndex = i + 2;
        break;
      }
      i += 2;
    } else {
      i++;
    }
  }

  if (!hero || cardStartIndex === -1) return null;

  // Collect cards, stopping at the first duplicate. The page HTML contains two
  // copies of the card list (Import to GEM section + visual card display) both
  // using "Nx" format. The first repeated card reliably marks the boundary.
  const seen = new Set<string>();
  const cards: DeckCard[] = [];

  const nextGemIndex = lines.indexOf('Import to GEM', gemIndex + 1);
  const cardEndIndex = nextGemIndex !== -1 ? nextGemIndex : lines.length;

  for (let j = cardStartIndex; j < cardEndIndex; j++) {
    const line = lines[j];
    if (!line) continue;

    const m = CARD_LINE.exec(line);
    if (m) {
      const [, rawCount, rawName, rawPitch] = m;
      if (!rawCount || !rawName) continue;
      const name = rawName.trim();
      const key = `${rawCount}|${name}|${rawPitch ?? ''}`;
      if (seen.has(key)) break;
      seen.add(key);
      cards.push({
        count: parseInt(rawCount, 10),
        name,
        pitch: rawPitch as 'red' | 'yel' | 'blu' | undefined,
      });
    }
  }

  return { title, event, format, hero, cards };
}

/**
 * Serializes a Decklist into the "Import to GEM" format that Fabrary expects.
 */
export function serializeDecklistText(deck: Decklist): string {
  const lines = [deck.title, 'Import to GEM'];

  if (deck.event) lines.push('Event', deck.event);
  if (deck.format) lines.push('Format', deck.format);

  lines.push('Hero', deck.hero);

  for (const { count, name, pitch } of deck.cards) {
    lines.push(pitch ? `${count}x ${name} (${pitch})` : `${count}x ${name}`);
  }

  return lines.join('\n');
}

/**
 * Parses raw page text into a Decklist and serializes it back to the clean
 * "Import to GEM" format. Falls back to the raw text if parsing fails.
 */
export function cleanDecklistText(rawText: string): string {
  // Decode fabtcg.com's non-standard encoding where non-ASCII characters are
  // rendered as 'u' followed by their 4-hex-digit Unicode code point
  // (e.g. "u014d" for ō, "u00ed" for í). Matches when the 'u' is preceded by
  // a letter or space (mid-word or word-start), and the decoded code point is
  // itself a Unicode letter.
  const decoded = rawText.replace(/(?<=[a-zA-Z ])u([0-9a-f]{4})/gi, (match, hex) => {
    const char = String.fromCharCode(parseInt(hex, 16));
    return /\p{L}/u.test(char) ? char : match;
  });

  // Strip diacritical marks so accented characters (ō, í, etc.) don't cause
  // matching failures regardless of how they were encoded in the source HTML.
  const stripped = decoded.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const deck = parseDecklistText(stripped);
  return deck ? serializeDecklistText(deck) : stripped;
}
