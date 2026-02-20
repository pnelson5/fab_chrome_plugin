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
  
  // Additional manual replacements for common entities
  content = content.replace(/&#8220;/g, '"').replace(/&#8221;/g, '"');
  content = content.replace(/&#8211;/g, '-').replace(/&#8212;/g, '-');
  content = content.replace(/&quot;/g, '"');
  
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
  
  try {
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
      console.error('Could not extract deck title');
      return null;
    }
    
    // Convert en-dashes to regular hyphens for Fabrary
    deckTitle = deckTitle.replace(/–/g, '-').replace(/&#8211;/g, '-');
    
    // Extract card data
    const metaTag = document.querySelector('meta[property="og:description"]');
    if (!metaTag) {
      console.error('Meta tag not found');
      return null;
    }
    
    let content = metaTag.getAttribute('content');
    console.log('Raw content:', content.substring(0, 100));
    
    // More robust HTML entity decoding
    const textarea = document.createElement('textarea');
    textarea.innerHTML = content;
    content = textarea.value;
    
    // Additional manual replacements for common curly quotes
    content = content.replace(/&#8220;/g, '"').replace(/&#8221;/g, '"');
    content = content.replace(/&#8211;/g, '-').replace(/&#8212;/g, '-');
    content = content.replace(/&quot;/g, '"');
    
    console.log('Decoded content:', content.substring(0, 100));
    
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
  } catch (error) {
    console.error('Error in extractDecklistFromPage:', error);
    return null;
  }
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
