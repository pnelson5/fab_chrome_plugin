import { expect, test } from 'bun:test';
import { cleanDecklistText, parseDecklistText, serializeDecklistText } from './cleanDecklist.ts';

// Realistic raw text as extracted from a fabtcg.com article.
// The Import to GEM section uses "Nx Name" card format; the visual card list uses
// plain "N Name" — so the card regex is a natural boundary between the two sections.
const SAMPLE_RAW = [
  'Home Decklists',
  'Justin Cu – Zen – Primed to Fight',
  'Import to GEM',
  'Event',
  'Primed to Fight',
  'Format',
  'Silver Age',
  'Hero',
  'Zen',
  'Hero / Weapon / Equipment', // section header — ignored by card regex
  '1x Zen',
  '1x Blood Scent',
  'Action Cards', // section header — ignored by card regex
  '2x Arcane Polarity (red)',
  '2x Deep Blue Sea (blu)',
  // Visual card list — plain "N Name" format, not matched by the "Nx" regex
  'Hero / Weapon / Equipment',
  '1 Zen',
  '1 Blood Scent',
  'Pitch 1',
  '2 Arcane Polarity (1)',
  'Pitch 3',
  '2 Deep Blue Sea (3)',
].join('\n');

// --- parseDecklistText ---

test('parses title, event, format, and hero', () => {
  const result = parseDecklistText(SAMPLE_RAW);
  expect(result?.title).toBe('Justin Cu – Zen – Primed to Fight');
  expect(result?.event).toBe('Primed to Fight');
  expect(result?.format).toBe('Silver Age');
  expect(result?.hero).toBe('Zen');
});

test('parses cards with and without pitch', () => {
  const result = parseDecklistText(SAMPLE_RAW);
  expect(result?.cards).toEqual([
    { count: 1, name: 'Zen', pitch: undefined },
    { count: 1, name: 'Blood Scent', pitch: undefined },
    { count: 2, name: 'Arcane Polarity', pitch: 'red' },
    { count: 2, name: 'Deep Blue Sea', pitch: 'blu' },
  ]);
});

test('collects only the 4 Import to GEM cards, ignoring visual section plain-format lines', () => {
  const result = parseDecklistText(SAMPLE_RAW);
  expect(result?.cards).toHaveLength(4);
});

test('ignores section headers and visual-section plain-format lines', () => {
  const raw = [
    'Justin Cu – Zen – Primed to Fight',
    'Import to GEM',
    'Hero',
    'Zen',
    'Hero / Weapon / Equipment', // section header
    'Action Cards', // section header
    'Pitch 1', // section header
    '2x Arcane Polarity (red)', // card ✓
    '2 Arcane Polarity (1)', // visual section plain format — not matched
  ].join('\n');
  const result = parseDecklistText(raw);
  expect(result?.cards).toEqual([{ count: 2, name: 'Arcane Polarity', pitch: 'red' }]);
});

test('returns null when Import to GEM marker is missing', () => {
  const raw = 'Justin Cu – Zen – Primed to Fight\nHero\nZen\n1x Zen';
  expect(parseDecklistText(raw)).toBeNull();
});

test('returns null when Hero section is missing', () => {
  const raw = 'Justin Cu – Zen – Primed to Fight\nImport to GEM\n1x Zen';
  expect(parseDecklistText(raw)).toBeNull();
});

test('returns null when title is missing', () => {
  const raw = 'Import to GEM\nHero\nZen\n1x Zen';
  expect(parseDecklistText(raw)).toBeNull();
});

test('strips breadcrumb prefix from title when on the same line', () => {
  const raw = [
    'Home  Decklists  Justin Cu \u2013 Zen \u2013 Primed to Fight',
    'Import to GEM',
    'Hero',
    'Zen',
    '1x Zen',
  ].join('\n');
  const result = parseDecklistText(raw);
  expect(result?.title).toBe('Justin Cu \u2013 Zen \u2013 Primed to Fight');
});

test('parses card names containing spaces and special characters', () => {
  const raw = [
    'Player – Hero – Event',
    'Import to GEM',
    'Hero',
    'Zen',
    '2x Tremor of íArathael (red)',
    '1x Rising Sun, Setting Moon (blu)',
  ].join('\n');
  const result = parseDecklistText(raw);
  expect(result?.cards[0]).toEqual({
    count: 2,
    name: 'Tremor of íArathael',
    pitch: 'red',
  });
  expect(result?.cards[1]).toEqual({
    count: 1,
    name: 'Rising Sun, Setting Moon',
    pitch: 'blu',
  });
});

// --- serializeDecklistText ---

test('serializes a full decklist to the Import to GEM format', () => {
  const expected = [
    'Justin Cu – Zen – Primed to Fight',
    'Import to GEM',
    'Event',
    'Primed to Fight',
    'Format',
    'Silver Age',
    'Hero',
    'Zen',
    '1x Zen',
    '2x Arcane Polarity (red)',
  ].join('\n');

  const result = serializeDecklistText({
    title: 'Justin Cu – Zen – Primed to Fight',
    event: 'Primed to Fight',
    format: 'Silver Age',
    hero: 'Zen',
    cards: [
      { count: 1, name: 'Zen' },
      { count: 2, name: 'Arcane Polarity', pitch: 'red' },
    ],
  });

  expect(result).toBe(expected);
});

test('omits optional fields when absent', () => {
  const result = serializeDecklistText({
    title: 'Player – Hero – Event',
    hero: 'Zen',
    cards: [],
  });
  expect(result).toBe('Player – Hero – Event\nImport to GEM\nHero\nZen');
});

// --- cleanDecklistText (end-to-end) ---

test('produces clean output from noisy raw page text', () => {
  const result = cleanDecklistText(SAMPLE_RAW);
  const expected = [
    'Justin Cu – Zen – Primed to Fight',
    'Import to GEM',
    'Event',
    'Primed to Fight',
    'Format',
    'Silver Age',
    'Hero',
    'Zen',
    '1x Zen',
    '1x Blood Scent',
    '2x Arcane Polarity (red)',
    '2x Deep Blue Sea (blu)',
  ].join('\n');
  expect(result).toBe(expected);
});

test('falls back to raw text when parsing fails', () => {
  const raw = 'some unrecognized format';
  expect(cleanDecklistText(raw)).toBe(raw);
});

test('decodes fabtcg.com u-hex encoding mid-word (e.g. u014d for ō) and strips diacritics', () => {
  const raw = [
    'Player \u2013 Hero \u2013 Event',
    'Import to GEM',
    'Hero',
    'Zen',
    '1x Riches of Tru014dpal-Dhani (yel)',
  ].join('\n');
  const result = cleanDecklistText(raw);
  expect(result).toContain('1x Riches of Tropal-Dhani (yel)');
});

test('decodes fabtcg.com u-hex encoding at word start (e.g. u00ed for í) and strips diacritics', () => {
  const raw = [
    'Player \u2013 Hero \u2013 Event',
    'Import to GEM',
    'Hero',
    'Zen',
    '2x Tremor of u00edArathael (red)',
  ].join('\n');
  const result = cleanDecklistText(raw);
  expect(result).toContain('2x Tremor of iArathael (red)');
});

test('does not duplicate cards when card list appears twice in raw text', () => {
  const cards = ['1x Zen', '2x Arcane Polarity (red)'].join('\n');
  const raw = [
    'Justin Cu \u2013 Zen \u2013 Primed to Fight',
    'Import to GEM',
    'Hero',
    'Zen',
    cards,
    // Visual section repeats the same cards in Nx format (no second Import to GEM marker)
    'Hero / Weapon / Equipment',
    cards,
  ].join('\n');
  const result = parseDecklistText(raw);
  expect(result?.cards).toHaveLength(2);
});
