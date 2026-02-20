# Updated Format for Fabrary Import

## Key Change

Based on Fabrary's documentation: **"Import deck lists from FaBTCG by copying the deck text starting from the Player Name - Hero - Deck Name to the end of the cards."**

## Required Format

The exported decklist MUST include a header line in this exact format:

```
Player Name - Hero - Event Name
1 Kano
1 Crucible of Aetherweave
...
```

## Example

**FaBTCG Source:**
- Page title: `Ryan Brown – Kano – Sunday Showdown: San Diego - Flesh and Blood TCG`
- Uses en-dash (–) character

**Fabrary Export:**
```
Ryan Brown - Kano - Sunday Showdown: San Diego
1 Aetherstorm Wellingtons
1 Blade Beckoner Boots
1 Blade Beckoner Plating
1 Crucible of Aetherweave
1 Kano
1 Nullrune Gloves
1 Spellfire Cloak
1 Talismanic Lens
1 Unflinching Foothold
1 Unyielding Grip
2 Absorb in Aether (red)
2 Aether Quickening (red)
2 Aether Spindle (red)
2 Arcane Polarity (red)
...
```

## Important Notes

1. **Header Line is REQUIRED** - Fabrary's import tool expects this format
2. **Convert en-dashes to hyphens** - FaBTCG uses `–` (en-dash), Fabrary expects `-` (regular hyphen)
3. **Clean up title** - Remove " - Flesh and Blood TCG" suffix from page title if using that source
4. **Header format** - `{Player Name} - {Hero} - {Event Name}` (NOT "Deck Name" - FaBTCG uses event name)

## Extraction Sources (in priority order)

1. **Primary:** `<h2>` tag in player info section
2. **Fallback 1:** `<title>` tag (clean up suffix)
3. **Fallback 2:** `og:title` meta tag (clean up suffix)
4. **Fallback 3:** Breadcrumb span with class `breadcrumb_last`

## Implementation Updated

All code examples in SPEC.md have been updated to:
- Extract the deck title from the page
- Convert en-dashes to regular hyphens
- Add the header line as the first line of the export
- Maintain the card list format as before
