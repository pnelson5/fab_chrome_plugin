# FAB to Fabrary Chrome Plugin Specification

## Overview
A Chrome extension that enables users to easily export decklists from fabtcg.com and import them into fabrary.net's deck import tool.

## Problem Statement
Users currently need to manually copy card lists from fabtcg.com decklists and reformat them for import into fabrary.net. This plugin automates this process.

## User Flow

### Option 1: Right-Click on Decklist Link
1. User is on https://fabtcg.com/decklists/ (or any page with decklist links)
2. User right-clicks on a decklist link (e.g., "Ryan Brown - Kano - Sunday Showdown")
3. Context menu shows "Send to Fabrary" option
4. User clicks "Send to Fabrary"
5. Plugin:
   - Fetches the decklist page
   - Extracts the decklist data
   - Opens https://fabrary.net/decks?tab=import in a new tab
   - Auto-fills the import form with the decklist data

### Option 2: Right-Click on Decklist Page
1. User is viewing a specific decklist page (e.g., https://fabtcg.com/decklists/ryan-brown-kano-sunday-9am-showdown/)
2. User right-clicks anywhere on the page
3. Context menu shows "Send to Fabrary" option
4. User clicks "Send to Fabrary"
5. Plugin:
   - Extracts the decklist data from the current page
   - Opens https://fabrary.net/decks?tab=import in a new tab
   - Auto-fills the import form with the decklist data

## Technical Implementation

### Context Menu Registration

**Manifest v3 Configuration:**
```json
{
  "name": "FAB to Fabrary",
  "version": "1.0.0",
  "manifest_version": 3,
  "description": "Export FAB TCG decklists to Fabrary",
  "permissions": [
    "contextMenus",
    "activeTab",
    "scripting",
    "tabs"
  ],
  "host_permissions": [
    "https://fabtcg.com/*",
    "https://fabrary.net/*"
  ],
  "background": {
    "service_worker": "background.js"
  },
  "content_scripts": [
    {
      "matches": ["https://fabrary.net/decks*"],
      "js": ["content.js"]
    }
  ],
  "icons": {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  }
}
```

**Context Menu Items:**

1. **For Decklist Links:**
   - ID: `send-link-to-fabrary`
   - Title: `Send to Fabrary`
   - Contexts: `["link"]`
   - URL Pattern: `https://fabtcg.com/decklists/*` (excluding the main listing page)

2. **For Decklist Pages:**
   - ID: `send-page-to-fabrary`
   - Title: `Send to Fabrary`
   - Contexts: `["page"]`
   - URL Pattern: `https://fabtcg.com/decklists/*` (excluding the main listing page)

### Data Extraction from fabtcg.com

**Source:** The decklist data is stored in the `og:description` meta tag as HTML-encoded JSON.

**Extraction Steps:**

1. **Locate the meta tag:**
   ```html
   <meta property="og:description" content="{...JSON data...}" />
   ```

2. **Decode HTML entities:**
   - `&#8220;` → `"`
   - `&#8221;` → `"`
   - Other standard HTML entities as needed

3. **Parse JSON structure:**
   ```javascript
   {
     "equipment": [
       {
         "display_string": "1 x Kano",
         "image_url": "https://..."
       }
     ],
     "pitch1": [
       {
         "display_string": "2 x Absorb in Aether (red)",
         "image_url": "https://..."
       }
     ],
     "pitch2": [...],
     "pitch3": [...]
   }
   ```

4. **Extract card information:**
   - Parse `display_string` format: `"{quantity} x {card_name}"`
   - Example: `"2 x Absorb in Aether (red)"` → quantity: 2, name: "Absorb in Aether (red)"

**Fallback Method:**
If meta tag extraction fails, parse the HTML list view:
```html
<li class="card-item group">
    <div class="card-name"><span>2x</span> Absorb in Aether (red)</div>
</li>
```

### Data Format for Fabrary

**Expected Format:** FaBTCG format starting with header line
```
Ryan Brown - Kano - Sunday Showdown: San Diego
1 Kano
1 Crucible of Aetherweave
1 Talismanic Lens
1 Nullrune Gloves
1 Spellfire Cloak
1 Blade Beckoner Plating
1 Aetherstorm Wellingtons
1 Blade Beckoner Boots
1 Unflinching Foothold
1 Unyielding Grip
2 Absorb in Aether (red)
2 Aether Quickening (red)
2 Aether Spindle (red)
```

**Format Rules:**
- **First line MUST be:** `{Player Name} - {Hero} - {Event Name}` (using regular hyphen, not en-dash)
- Following lines are the card list
- One card per line
- Format: `{quantity} {card_name}`
- Equipment/Hero section first (typically 1x items)
- Then main deck cards (can be 1x, 2x, 3x, etc.)
- Card name includes pitch color in parentheses: `(red)`, `(yellow)`, `(blue)`
- No section headers needed (Fabrary's import tool handles this automatically)

**Note:** Fabrary's import tool specifically states: "Import deck lists from FaBTCG by copying the deck text starting from the Player Name - Hero - Deck Name to the end of the cards." This header line is REQUIRED for proper import.

**Transformation Logic:**
```javascript
function formatDecklistForFabrary(jsonData, deckTitle) {
  const lines = [];
  
  // IMPORTANT: First line must be the deck header in format:
  // "Player Name - Hero - Event Name"
  // Convert en-dashes (–) to regular hyphens (-)
  const headerLine = deckTitle.replace(/–/g, '-').replace(/&#8211;/g, '-');
  lines.push(headerLine);
  
  // Process equipment first (includes hero)
  if (jsonData.equipment) {
    jsonData.equipment.forEach(card => {
      const [quantity, ...nameParts] = card.display_string.split(' x ');
      lines.push(`${quantity} ${nameParts.join(' x ')}`);
    });
  }
  
  // Process pitch 1, 2, 3 (main deck)
  ['pitch1', 'pitch2', 'pitch3'].forEach(section => {
    if (jsonData[section]) {
      jsonData[section].forEach(card => {
        const [quantity, ...nameParts] = card.display_string.split(' x ');
        lines.push(`${quantity} ${nameParts.join(' x ')}`);
      });
    }
  });
  
  return lines.join('\n');
}
```

**Extracting the Deck Title:**
The deck title (Player Name – Hero – Event Name) can be found in multiple places:
1. **Primary source:** `<h2>` tag in the player info section (e.g., line 449)
2. **Fallback 1:** `<title>` tag (line 10), but needs cleanup (remove " - Flesh and Blood TCG" suffix)
3. **Fallback 2:** `og:title` meta tag (line 14), same cleanup needed
4. **Fallback 3:** Breadcrumb `<span class="breadcrumb_last">` (line 442)

```javascript
function extractDeckTitle(doc) {
  // Try to find the H2 header (most reliable)
  const h2 = doc.querySelector('.player-info h2, article h2');
  if (h2 && h2.textContent) {
    return h2.textContent.trim();
  }
  
  // Fallback to title tag
  const titleTag = doc.querySelector('title');
  if (titleTag) {
    // Remove " - Flesh and Blood TCG" suffix
    return titleTag.textContent
      .replace(/ - Flesh and Blood TCG$/, '')
      .trim();
  }
  
  // Last resort: og:title meta tag
  const ogTitle = doc.querySelector('meta[property="og:title"]');
  if (ogTitle) {
    return ogTitle.getAttribute('content')
      .replace(/ - Flesh and Blood TCG$/, '')
      .trim();
  }
  
  throw new Error('Could not extract deck title');
}
```

### Auto-Fill on Fabrary

**Target Page:** `https://fabrary.net/decks?tab=import`

**Analysis of Import Page:**
The Fabrary import page is a React single-page application (SPA). The import form fields need to be identified by:
1. Inspecting the DOM for textarea or input elements
2. Finding the field that accepts decklist text
3. Using JavaScript to populate the field

**Implementation Approach:**

Since Fabrary is a React app, we need to:

1. **Content Script** (`content.js`) runs on `fabrary.net/decks*`
2. **Listen for messages** from the background script containing decklist data
3. **Wait for the page to load** (React components to mount)
4. **Find the import input field** using selectors
5. **Populate the field** using React-compatible methods

**Content Script Example:**
```javascript
// Listen for decklist data from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'fillDecklist') {
    waitForImportField().then(field => {
      fillImportField(field, message.decklistText);
      sendResponse({ success: true });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true; // Keep message channel open
  }
});

function waitForImportField(maxAttempts = 20, interval = 500) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    
    const checkForField = () => {
      // Try multiple selectors to find the import textarea
      const field = document.querySelector('textarea[placeholder*="import"]') ||
                    document.querySelector('textarea[name="decklist"]') ||
                    document.querySelector('textarea[id*="import"]') ||
                    document.querySelector('div[contenteditable="true"]');
      
      if (field) {
        resolve(field);
      } else if (attempts >= maxAttempts) {
        reject(new Error('Import field not found'));
      } else {
        attempts++;
        setTimeout(checkForField, interval);
      }
    };
    
    checkForField();
  });
}

function fillImportField(field, text) {
  // For React controlled components, we need to:
  // 1. Set the value
  // 2. Trigger React's onChange event
  
  if (field.tagName === 'TEXTAREA' || field.tagName === 'INPUT') {
    // Set the native value
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype, 
      'value'
    ).set;
    nativeInputValueSetter.call(field, text);
    
    // Trigger React onChange
    const event = new Event('input', { bubbles: true });
    field.dispatchEvent(event);
  } else if (field.contentEditable === 'true') {
    // For contenteditable divs
    field.textContent = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
  
  // Focus the field to make it visible to user
  field.focus();
}
```

### Background Script Flow

**background.js:**

```javascript
// Create context menu items when extension is installed
chrome.runtime.onInstalled.addListener(() => {
  // For right-clicking decklist links
  chrome.contextMenus.create({
    id: 'send-link-to-fabrary',
    title: 'Send to Fabrary',
    contexts: ['link'],
    targetUrlPatterns: ['https://fabtcg.com/decklists/*']
  });
  
  // For right-clicking on a decklist page
  chrome.contextMenus.create({
    id: 'send-page-to-fabrary',
    title: 'Send to Fabrary',
    contexts: ['page'],
    documentUrlPatterns: ['https://fabtcg.com/decklists/*']
  });
});

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'send-link-to-fabrary') {
    handleLinkClick(info.linkUrl);
  } else if (info.menuItemId === 'send-page-to-fabrary') {
    handlePageClick(tab);
  }
});

async function handleLinkClick(url) {
  try {
    // Fetch the decklist page
    const response = await fetch(url);
    const html = await response.text();
    
    // Extract decklist data
    const decklistText = extractDecklistFromHTML(html);
    
    // Open Fabrary and send data
    openFabraryAndFill(decklistText);
  } catch (error) {
    console.error('Error processing decklist link:', error);
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'FAB to Fabrary',
      message: 'Failed to extract decklist. Please try again.'
    });
  }
}

async function handlePageClick(tab) {
  try {
    // Inject script to extract data from current page
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractDecklistFromPage
    });
    
    const decklistText = results[0].result;
    
    if (!decklistText) {
      throw new Error('Could not extract decklist from page');
    }
    
    // Open Fabrary and send data
    openFabraryAndFill(decklistText);
  } catch (error) {
    console.error('Error processing decklist page:', error);
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'FAB to Fabrary',
      message: 'Failed to extract decklist. Please try again.'
    });
  }
}

function extractDecklistFromHTML(html) {
  // Parse HTML
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  
  // Extract deck title (Player Name - Hero - Event Name)
  const deckTitle = extractDeckTitle(doc);
  
  // Find og:description meta tag containing card data
  const metaTag = doc.querySelector('meta[property="og:description"]');
  if (!metaTag) {
    throw new Error('Decklist meta tag not found');
  }
  
  // Get content and decode HTML entities
  let content = metaTag.getAttribute('content');
  content = decodeHTMLEntities(content);
  
  // Parse JSON
  const data = JSON.parse(content);
  
  // Format for Fabrary (includes header line)
  return formatDecklistForFabrary(data, deckTitle);
}

function extractDeckTitle(doc) {
  // Try to find the H2 header (most reliable)
  const h2 = doc.querySelector('.player-info h2, article h2, h2');
  if (h2 && h2.textContent) {
    return h2.textContent.trim();
  }
  
  // Fallback to title tag
  const titleTag = doc.querySelector('title');
  if (titleTag) {
    // Remove " - Flesh and Blood TCG" suffix
    return titleTag.textContent
      .replace(/ - Flesh and Blood TCG$/, '')
      .trim();
  }
  
  // Last resort: og:title meta tag
  const ogTitle = doc.querySelector('meta[property="og:title"]');
  if (ogTitle) {
    return ogTitle.getAttribute('content')
      .replace(/ - Flesh and Blood TCG$/, '')
      .trim();
  }
  
  throw new Error('Could not extract deck title');
}

function extractDecklistFromPage() {
  // This function runs in the page context
  
  // Extract deck title first
  let deckTitle = '';
  const h2 = document.querySelector('.player-info h2, article h2, h2');
  if (h2 && h2.textContent) {
    deckTitle = h2.textContent.trim();
  } else {
    // Fallback to title tag
    const titleTag = document.querySelector('title');
    if (titleTag) {
      deckTitle = titleTag.textContent
        .replace(/ - Flesh and Blood TCG$/, '')
        .trim();
    }
  }
  
  if (!deckTitle) {
    return null;
  }
  
  // Convert en-dashes to regular hyphens for Fabrary
  deckTitle = deckTitle.replace(/–/g, '-').replace(/&#8211;/g, '-');
  
  // Extract card data
  const metaTag = document.querySelector('meta[property="og:description"]');
  if (!metaTag) {
    return null;
  }
  
  let content = metaTag.getAttribute('content');
  
  // Decode HTML entities
  const textarea = document.createElement('textarea');
  textarea.innerHTML = content;
  content = textarea.value;
  
  // Parse JSON
  const data = JSON.parse(content);
  
  // Format decklist with header
  const lines = [];
  
  // Add header line (REQUIRED for Fabrary import)
  lines.push(deckTitle);
  
  if (data.equipment) {
    data.equipment.forEach(card => {
      const parts = card.display_string.split(' x ');
      const quantity = parts[0];
      const name = parts.slice(1).join(' x ');
      lines.push(`${quantity} ${name}`);
    });
  }
  
  ['pitch1', 'pitch2', 'pitch3'].forEach(section => {
    if (data[section]) {
      data[section].forEach(card => {
        const parts = card.display_string.split(' x ');
        const quantity = parts[0];
        const name = parts.slice(1).join(' x ');
        lines.push(`${quantity} ${name}`);
      });
    }
  });
  
  return lines.join('\n');
}

function decodeHTMLEntities(text) {
  const textarea = document.createElement('textarea');
  textarea.innerHTML = text;
  return textarea.value;
}

function formatDecklistForFabrary(data, deckTitle) {
  const lines = [];
  
  // First line MUST be the deck header
  const headerLine = deckTitle.replace(/–/g, '-').replace(/&#8211;/g, '-');
  lines.push(headerLine);
  
  if (data.equipment) {
    data.equipment.forEach(card => {
      const parts = card.display_string.split(' x ');
      const quantity = parts[0];
      const name = parts.slice(1).join(' x ');
      lines.push(`${quantity} ${name}`);
    });
  }
  
  ['pitch1', 'pitch2', 'pitch3'].forEach(section => {
    if (data[section]) {
      data[section].forEach(card => {
        const parts = card.display_string.split(' x ');
        const quantity = parts[0];
        const name = parts.slice(1).join(' x ');
        lines.push(`${quantity} ${name}`);
      });
    }
  });
  
  return lines.join('\n');
}

async function openFabraryAndFill(decklistText) {
  // Open Fabrary import page
  const tab = await chrome.tabs.create({
    url: 'https://fabrary.net/decks?tab=import',
    active: true
  });
  
  // Wait for page to load and then send message
  chrome.tabs.onUpdated.addListener(function listener(tabId, info) {
    if (tabId === tab.id && info.status === 'complete') {
      chrome.tabs.onUpdated.removeListener(listener);
      
      // Send decklist data to content script
      chrome.tabs.sendMessage(tab.id, {
        action: 'fillDecklist',
        decklistText: decklistText
      }).catch(error => {
        console.error('Error sending decklist to Fabrary:', error);
      });
    }
  });
}
```

## Error Handling

### Scenarios to Handle:

1. **Decklist page structure changed:**
   - Show notification: "Unable to extract decklist. The page format may have changed."
   - Log error for debugging

2. **Fabrary import field not found:**
   - Show notification: "Could not find Fabrary import field. Please import manually."
   - Copy decklist to clipboard as fallback

3. **Network errors:**
   - Show notification: "Network error. Please check your connection and try again."

4. **Invalid decklist data:**
   - Show notification: "Decklist data appears to be invalid."
   - Log the data for debugging

### Notification Permission:
Add to `manifest.json`:
```json
"permissions": [
  "contextMenus",
  "activeTab",
  "scripting",
  "tabs",
  "notifications"
]
```

## Testing Checklist

### Functional Tests:
- [ ] Right-click on decklist link shows "Send to Fabrary" option
- [ ] Right-click on decklist page shows "Send to Fabrary" option
- [ ] Right-click on non-decklist page does NOT show the option
- [ ] Clicking "Send to Fabrary" opens new tab with Fabrary import page
- [ ] Decklist data is correctly extracted from fabtcg.com
- [ ] Decklist data is correctly formatted for Fabrary
- [ ] Import field on Fabrary is automatically filled
- [ ] Error notifications appear when extraction fails
- [ ] Works with different hero types (Kano, Briar, etc.)
- [ ] Works with different formats (Silver Age, Classic Constructed, etc.)

### Edge Cases:
- [ ] Decklist with special characters in card names
- [ ] Very large decklists (sideboard cards if applicable)
- [ ] Decklists with tokens or non-standard cards
- [ ] Slow network connections
- [ ] Fabrary page loads slowly (React app initialization)

### Browser Compatibility:
- [ ] Chrome
- [ ] Edge (Chromium-based)
- [ ] Brave
- [ ] Opera

## Future Enhancements

### Phase 2:
- Add button directly on fabtcg.com decklist pages (in addition to context menu)
- Support for batch importing multiple decklists
- Option to save decklists locally before importing
- Support for other deck building sites beyond Fabrary

## Success Metrics

- Time saved per decklist import (target: 80% reduction)
- Error rate < 5%

## Development Notes

### Key Dependencies:
- Chrome Extensions Manifest v3
- DOM Parser for HTML extraction
- Fetch API for network requests

### Security Considerations:
- Only request minimal permissions needed
- Validate all extracted data before processing
- Use CSP-compliant code (no inline scripts)
- HTTPS only for all external requests

### Performance:
- Extraction should complete in < 2 seconds
- Auto-fill should happen within 1 second of page load
- Minimal memory footprint

## Resources

- Chrome Extension Documentation: https://developer.chrome.com/docs/extensions/
- Manifest V3 Migration Guide: https://developer.chrome.com/docs/extensions/mv3/intro/
- FAB TCG Decklists: https://fabtcg.com/decklists/
- Fabrary Import Tool: https://fabrary.net/decks?tab=import
