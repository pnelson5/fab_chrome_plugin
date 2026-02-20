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
                    document.querySelector('textarea[placeholder*="Import"]') ||
                    document.querySelector('textarea[name="decklist"]') ||
                    document.querySelector('textarea[id*="import"]') ||
                    document.querySelector('textarea[id*="Import"]') ||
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
