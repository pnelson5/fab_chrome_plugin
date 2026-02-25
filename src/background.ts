import { cleanDecklistText } from './cleanDecklist.ts';

// Create context menu items when extension is installed
chrome.runtime.onInstalled.addListener(() => {
  // For right-clicking decklist links
  chrome.contextMenus.create({
    id: 'send-link-to-fabrary',
    title: 'Send to Fabrary',
    contexts: ['link'],
    targetUrlPatterns: ['https://fabtcg.com/decklists/*'],
  });

  // For right-clicking on a decklist page
  chrome.contextMenus.create({
    id: 'send-page-to-fabrary',
    title: 'Send to Fabrary',
    contexts: ['page'],
    documentUrlPatterns: ['https://fabtcg.com/decklists/*'],
  });
});

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'send-link-to-fabrary' && info.linkUrl) {
    handleLinkClick(info.linkUrl);
  } else if (info.menuItemId === 'send-page-to-fabrary' && tab) {
    handlePageClick(tab);
  }
});

async function handleLinkClick(url: string): Promise<void> {
  try {
    const response = await fetch(url);
    const html = await response.text();
    const rawText = extractTextFromHtml(html);

    if (!rawText) {
      console.error('Extraction returned null for URL:', url);
      chrome.notifications.create({
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon48.png'),
        title: 'FAB to Fabrary',
        message: 'Could not extract decklist. The page structure may have changed.',
      });
      return;
    }

    const decklistText = cleanDecklistText(rawText);
    openFabraryAndFill(decklistText);
  } catch (error) {
    console.error('Error processing decklist link:', error);
    chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon48.png'),
      title: 'FAB to Fabrary',
      message: 'Failed to extract decklist. Please try again.',
    });
  }
}

async function handlePageClick(tab: chrome.tabs.Tab): Promise<void> {
  if (!tab.id) return;
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractRawDecklistText,
    });

    const rawText = results[0]?.result ?? null;

    if (!rawText) {
      throw new Error('Could not extract decklist from page - result was null or empty');
    }

    const decklistText = cleanDecklistText(rawText);
    openFabraryAndFill(decklistText);
  } catch (error) {
    console.error('Error processing decklist page:', error);
    chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon48.png'),
      title: 'FAB to Fabrary',
      message: 'Failed to extract decklist. Please try again.',
    });
  }
}

/**
 * Extracts article text from a raw HTML string without requiring DOM APIs.
 * Used in the service worker context where DOMParser is unavailable.
 */
function extractTextFromHtml(html: string): string | null {
  const articleMatch = /<article[\s\S]*?>([\s\S]*?)<\/article>/i.exec(html);
  if (!articleMatch?.[1]) return null;

  let content = articleMatch[1];

  // Remove nav/breadcrumb/script/style blocks
  content = content.replace(
    /<(?:nav|header|script|style)[^>]*>[\s\S]*?<\/(?:nav|header|script|style)>/gi,
    ''
  );

  // Replace block-level closing tags with newlines
  content = content.replace(/<\/(?:p|div|h[1-6]|li|tr)>/gi, '\n');
  content = content.replace(/<br\s*\/?>/gi, '\n');

  // Strip remaining tags
  content = content.replace(/<[^>]+>/g, '');

  // Decode HTML entities
  content = content
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&ndash;/g, '\u2013')
    .replace(/&mdash;/g, '\u2014');

  const lines = content
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.length > 0 ? lines.join('\n') : null;
}

/**
 * Runs in the page context (injected via chrome.scripting.executeScript).
 * Returns the raw text of the article element, or null if not on a decklist page.
 */
function extractRawDecklistText(): string | null {
  if (!window.location.href.includes('fabtcg.com/decklists/')) {
    return null;
  }

  const article = document.querySelector('article');
  if (!article) return null;

  const clone = article.cloneNode(true) as HTMLElement;

  clone.querySelectorAll('nav, .nav, .breadcrumb, .breadcrumbs, .navigation').forEach((el) => {
    el.remove();
  });

  return clone.innerText || clone.textContent || null;
}

async function openFabraryAndFill(decklistText: string): Promise<void> {
  // Open Fabrary import page in background
  const tab = await chrome.tabs.create({
    url: 'https://fabrary.net/decks?tab=import',
    active: false, // Don't switch to the new tab
  });

  if (!tab.id) return;
  const tabId = tab.id;

  // Clean up both listeners and the timeout handle together
  const cleanup = () => {
    chrome.tabs.onUpdated.removeListener(onUpdated);
    chrome.tabs.onRemoved.removeListener(onRemoved);
    clearTimeout(timeoutId);
  };

  const onUpdated = (_tabId: number, info: chrome.tabs.OnUpdatedInfo) => {
    if (_tabId === tabId && info.status === 'complete') {
      cleanup();
      chrome.tabs.sendMessage(tabId, { action: 'fillDecklist', decklistText }).catch((error) => {
        console.error('Error sending decklist to Fabrary:', error);
      });
    }
  };

  const onRemoved = (_tabId: number) => {
    if (_tabId === tabId) cleanup();
  };

  // Safety valve: give up after 30 s to avoid permanent listener leaks
  const timeoutId = setTimeout(cleanup, 30_000);

  chrome.tabs.onUpdated.addListener(onUpdated);
  chrome.tabs.onRemoved.addListener(onRemoved);
}
