# Code Review: FAB to Fabrary Chrome Extension

**Date:** 2026-02-20
**Status:** 16/16 tests passing, build succeeds

---

## Issues to Fix Before Submission

### 1. Listener leak in `openFabraryAndFill` (Medium)

`src/background.ts:155-169` — The `chrome.tabs.onUpdated` listener is never cleaned up if the tab fails to load or the user closes it before completion. This leaks the listener. If two decklists are sent quickly, multiple listeners stack up. Consider adding a timeout or using `chrome.tabs.onRemoved` to clean up.

### 2. Remove unused `activeTab` permission (Medium)

`public/manifest.json:6` requests `activeTab` but nothing in the code uses it. The extension uses `scripting` + `tabs` + explicit host_permissions instead. Remove `activeTab` to request minimal permissions — Google reviews extensions more favorably with fewer permissions.

### 3. Remove `dist/` from git tracking (Low)

The `.gitignore` correctly lists `dist/`, but git status shows `dist/` files are tracked. The Chrome Web Store accepts a zip upload, not a repo — shipping `dist/` in the repo is unnecessary. Fix with:

```sh
git rm -r --cached dist/
```

### 4. Content script match pattern is broader than needed (Low)

`public/manifest.json:14` — `"matches": ["https://fabrary.net/decks*"]` injects `content.js` on every page whose URL starts with `/decks`, including `/decks`, `/decks/123`, `/decks-something-else`, etc. The content script only needs to run on the import page. Consider narrowing to:

```json
"matches": ["https://fabrary.net/decks?tab=import*"]
```

The current pattern is acceptable since the script only acts on messages, but the broader injection is unnecessary overhead.

---

## Suggestions (Non-blocking)

### 5. Last-resort selectors are risky

`src/content.ts:34` — `waitForImportField` falls back to `document.querySelector('textarea')` (any textarea on the page), which could fill the wrong field if Fabrary's UI changes. Same for `waitForDeckNameField` falling back to `input[type="text"]`. This is a fragility risk but not a blocker.

### 6. Error messages are generic

The notifications say "Failed to extract decklist. Please try again." — there's no way for the user to report what went wrong. Consider logging the URL or adding a brief hint (e.g., "The page structure may have changed").

### 7. Regex HTML parsing is inherently fragile

`src/background.ts:94-123` — Since `DOMParser` isn't available in MV3 service workers, regex parsing is the right trade-off. The implementation is solid and handles the common cases well. Just be aware this is the most likely point of breakage if fabtcg.com changes their markup.

### 8. Store listing description could be more descriptive

`manifest.json` description is "Export FAB TCG decklists to Fabrary" — consider expanding to mention the context menu workflow for better discoverability in the store.

---

## What Looks Good

- Clean MV3 architecture with proper separation: background service worker, content script, pure logic module
- Strong test coverage on the parsing/serialization logic (16 tests)
- Handles edge cases well: breadcrumb stripping, duplicate card sections, unicode decoding, diacritics
- React controlled component workaround in `fillImportField` is correct
- Build pipeline is simple and correct
- `.gitignore` is comprehensive
- LICENSE present
