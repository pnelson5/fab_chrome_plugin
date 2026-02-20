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
    // Open the decklist page in a new tab (visible for debugging)
    const decklistTab = await chrome.tabs.create({
      url: url,
      active: true  // Make tab visible so user can see console logs
    });
    
    // Wait for the page to load
    chrome.tabs.onUpdated.addListener(async function listener(tabId, info) {
      if (tabId === decklistTab.id && info.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        
        try {
          // Extract decklist data from the loaded page
          const results = await chrome.scripting.executeScript({
            target: { tabId: decklistTab.id },
            func: extractDecklistFromPage
          });
          
          const decklistText = results[0].result;
          
          if (!decklistText) {
            // Keep tab open for debugging
            console.error('Extraction returned null - check the page console for details');
            chrome.notifications.create({
              type: 'basic',
              iconUrl: chrome.runtime.getURL('icons/icon48.png'),
              title: 'FAB to Fabrary',
              message: 'Could not extract decklist. Check console for details.'
            });
            // Don't close the tab so user can see the console logs
            return;
          }
          
          console.log('Successfully extracted decklist:', decklistText.substring(0, 200));
          
          // Close the temporary tab after a short delay (so console logs are visible)
          setTimeout(() => {
            chrome.tabs.remove(decklistTab.id);
          }, 500);
          
          // Open Fabrary and send data
          openFabraryAndFill(decklistText);
        } catch (error) {
          console.error('Error extracting decklist:', error);
          chrome.tabs.remove(decklistTab.id);
          chrome.notifications.create({
            type: 'basic',
            iconUrl: chrome.runtime.getURL('icons/icon48.png'),
            title: 'FAB to Fabrary',
            message: 'Failed to extract decklist. Please try again.'
          });
        }
      }
    });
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
    
    console.log('Script execution results:', results);
    const decklistText = results[0].result;
    console.log('Extracted decklist text:', decklistText);
    
    if (!decklistText) {
      throw new Error('Could not extract decklist from page - result was null or empty');
    }
    
    // Open Fabrary and send data
    openFabraryAndFill(decklistText);
  } catch (error) {
    console.error('Error processing decklist page:', error);
    console.error('Error stack:', error.stack);
    chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon48.png'),
      title: 'FAB to Fabrary',
      message: 'Failed to extract decklist. Please try again.'
    });
  }
}

function extractDecklistFromPage() {
  // This function runs in the page context
  
  // Helper function for HTML fallback extraction
  function extractFromHTMLCardList(deckTitle) {
    console.log('Using HTML fallback extraction method');
    
    const lines = [];
    lines.push(deckTitle); // Header line
    
    // Find all card items in the decklist
    const cardItems = document.querySelectorAll('.card-item, li[class*="card"]');
    console.log('Found card items:', cardItems.length);
    
    if (cardItems.length === 0) {
      console.error('No card items found in HTML');
      return null;
    }
    
    cardItems.forEach((item, index) => {
      // Try to find card name and quantity
      const cardNameEl = item.querySelector('.card-name, [class*="name"]');
      if (cardNameEl) {
        let text = cardNameEl.textContent.trim();
        console.log(`Card ${index}:`, text);
        
        // Parse formats like "2x Card Name" or "2 x Card Name"
        const match = text.match(/^(\d+)\s*x?\s*(.+)$/i);
        if (match) {
          const quantity = match[1];
          const name = match[2].trim();
          lines.push(`${quantity} ${name}`);
        } else {
          // If no quantity prefix, assume 1x
          lines.push(`1 ${text}`);
        }
      }
    });
    
    if (lines.length <= 1) {
      console.error('No cards extracted from HTML');
      return null;
    }
    
    const result = lines.join('\n');
    console.log('HTML extraction result:', result);
    return result;
  }
  
  try {
    console.log('=== Starting extraction ===');
    console.log('Current URL:', window.location.href);
    
    // Check if we're on the right kind of page
    if (!window.location.href.includes('fabtcg.com/decklists/')) {
      console.error('Not on a fabtcg.com decklist page');
      return null;
    }
    
    // Extract deck title first
    let deckTitle = '';
    const h2 = document.querySelector('.player-info h2, article h2, h2');
    console.log('Found h2 element:', h2);
    if (h2 && h2.textContent) {
      deckTitle = h2.textContent.trim();
      console.log('Extracted title from h2:', deckTitle);
    } else {
      // Fallback to title tag
      const titleTag = document.querySelector('title');
      console.log('Found title tag:', titleTag);
      if (titleTag) {
        deckTitle = titleTag.textContent
          .replace(/ - Flesh and Blood TCG$/, '')
          .trim();
        console.log('Extracted title from title tag:', deckTitle);
      }
    }
    
    if (!deckTitle) {
      console.error('Could not extract deck title');
      return null;
    }
    
    // Convert en-dashes to regular hyphens for Fabrary
    deckTitle = deckTitle.replace(/–/g, '-').replace(/&#8211;/g, '-');
    console.log('Final deck title:', deckTitle);
    
    // Extract card data
    const metaTag = document.querySelector('meta[property="og:description"]');
    console.log('Found meta tag:', metaTag);
    if (!metaTag) {
      console.error('Meta tag not found');
      console.log('All meta tags:', document.querySelectorAll('meta'));
      return null;
    }
    
    let content = metaTag.getAttribute('content');
    console.log('Raw content length:', content.length);
    console.log('Raw content preview:', content.substring(0, 200));
    
    // More robust HTML entity decoding
    const textarea = document.createElement('textarea');
    textarea.innerHTML = content;
    content = textarea.value;
    
    // Additional manual replacements for common curly quotes
    content = content.replace(/&#8220;/g, '"').replace(/&#8221;/g, '"');
    content = content.replace(/&#8211;/g, '-').replace(/&#8212;/g, '-');
    content = content.replace(/&quot;/g, '"');
    
    console.log('Decoded content preview:', content.substring(0, 200));
    
    // Try to parse JSON
    let data;
    try {
      data = JSON.parse(content);
      console.log('Parsed JSON data:', data);
    } catch (jsonError) {
      console.warn('JSON parsing failed, trying fallback HTML extraction:', jsonError);
      // Fallback: extract from HTML card list
      return extractFromHTMLCardList(deckTitle);
    }
    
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
    
    const result = lines.join('\n');
    console.log('Final decklist:');
    console.log(result);
    console.log('=== Extraction complete ===');
    
    return result;
  } catch (error) {
    console.error('Error in extractDecklistFromPage:', error);
    console.error('Error stack:', error.stack);
    return null;
  }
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
