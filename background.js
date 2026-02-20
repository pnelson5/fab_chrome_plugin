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
  
  try {
    console.log('=== Starting extraction ===');
    console.log('Current URL:', window.location.href);
    
    // Check if we're on the right kind of page
    if (!window.location.href.includes('fabtcg.com/decklists/')) {
      console.error('Not on a fabtcg.com decklist page');
      return null;
    }
    
    // Clone the article to manipulate without affecting the page
    const article = document.querySelector('article');
    if (!article) {
      console.error('Could not find article element');
      return null;
    }
    
    const clone = article.cloneNode(true);
    
    // Remove breadcrumbs if present
    const breadcrumbs = clone.querySelector('.breadcrumbs, nav, .navigation');
    if (breadcrumbs) {
      console.log('Removing breadcrumbs');
      breadcrumbs.remove();
    }
    
    // Remove any navigation elements
    const navs = clone.querySelectorAll('nav, .nav, .breadcrumb');
    navs.forEach(nav => nav.remove());
    
    console.log('Extracting text from cleaned article');
    
    // Get all the text content
    let decklistText = clone.innerText || clone.textContent;
    
    // Clean up the text - remove duplicate sections
    const lines = decklistText.split('\n');
    const cleanedLines = [];
    let foundFirstTitle = false;
    let foundFirstEquipment = false;
    let foundSecondEquipment = false;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Skip "Home Decklists" or similar breadcrumb text
      if (line === 'Home Decklists' || line === 'Home' || line === 'Decklists') {
        console.log('Skipping breadcrumb line:', line);
        continue;
      }
      
      // Check if this is the title line (contains player name – hero – event)
      if (line.includes('–') && line.includes(' – ') && !foundFirstTitle) {
        foundFirstTitle = true;
        cleanedLines.push(line);
        continue;
      } else if (line.includes('–') && line.includes(' – ') && foundFirstTitle) {
        // Skip duplicate title
        console.log('Skipping duplicate title:', line);
        continue;
      }
      
      // Detect duplicate card list sections
      // The page often has the card list twice (desktop/mobile versions)
      if (line.includes('Hero / Weapon / Equipment')) {
        if (!foundFirstEquipment) {
          foundFirstEquipment = true;
          cleanedLines.push(line);
          continue;
        } else if (!foundSecondEquipment) {
          // Found the second equipment section - stop here
          console.log('Found duplicate card list, stopping extraction');
          foundSecondEquipment = true;
          break;
        }
      }
      
      // If we found the second equipment section, stop adding lines
      if (foundSecondEquipment) {
        break;
      }
      
      cleanedLines.push(line);
    }
    
    decklistText = cleanedLines.join('\n').trim();
    
    // Remove excessive blank lines (replace multiple consecutive blank lines with single blank line)
    decklistText = decklistText.replace(/\n\n+/g, '\n');
    
    // Also remove any remaining multiple spaces
    decklistText = decklistText.replace(/  +/g, ' ');
    
    console.log('Extracted text length:', decklistText.length);
    console.log('First 500 characters:', decklistText.substring(0, 500));
    console.log('=== Extraction complete ===');
    
    return decklistText;
  } catch (error) {
    console.error('Error in extractDecklistFromPage:', error);
    console.error('Error stack:', error.stack);
    return null;
  }
}

async function openFabraryAndFill(decklistText) {
  // Open Fabrary import page in background
  const tab = await chrome.tabs.create({
    url: 'https://fabrary.net/decks?tab=import',
    active: false  // Don't switch to the new tab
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
