// Listen for decklist data from background script
console.log('FAB to Fabrary content script loaded');

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Content script received message:', message);
  
  if (message.action === 'fillDecklist') {
    console.log('Starting decklist fill process...');
    console.log('Decklist text length:', message.decklistText?.length);
    
    waitForImportField().then(field => {
      console.log('Found import field:', field);
      fillImportField(field, message.decklistText);
      
      // Extract deck name from the first line and fill deck name field
      const firstLine = message.decklistText.split('\n')[0].trim();
      console.log('Deck name from first line:', firstLine);
      fillDeckNameField(firstLine);
      
      sendResponse({ success: true });
    }).catch(error => {
      console.error('Failed to find import field:', error);
      sendResponse({ success: false, error: error.message });
    });
    return true; // Keep message channel open
  }
});

function waitForImportField(maxAttempts = 20, interval = 500) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    
    const checkForField = () => {
      console.log(`Attempt ${attempts + 1}/${maxAttempts} to find import field...`);
      
      // Try multiple selectors to find the import textarea
      const field = document.querySelector('textarea[placeholder*="import"]') ||
                    document.querySelector('textarea[placeholder*="Import"]') ||
                    document.querySelector('textarea[name="decklist"]') ||
                    document.querySelector('textarea[id*="import"]') ||
                    document.querySelector('textarea[id*="Import"]') ||
                    document.querySelector('textarea') || // Try any textarea as last resort
                    document.querySelector('div[contenteditable="true"]');
      
      console.log('All textareas on page:', document.querySelectorAll('textarea'));
      
      if (field) {
        console.log('Found field!', field);
        resolve(field);
      } else if (attempts >= maxAttempts) {
        console.error('Import field not found after', maxAttempts, 'attempts');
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
  console.log('Filling field with text:', text.substring(0, 100));
  
  // For React controlled components, we need to:
  // 1. Set the value
  // 2. Trigger React's onChange event
  
  if (field.tagName === 'TEXTAREA' || field.tagName === 'INPUT') {
    console.log('Field is a', field.tagName);
    
    // Set the native value
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype, 
      'value'
    ).set;
    nativeInputValueSetter.call(field, text);
    
    console.log('Value set, current value:', field.value.substring(0, 100));
    
    // Trigger React onChange
    const inputEvent = new Event('input', { bubbles: true });
    field.dispatchEvent(inputEvent);
    
    const changeEvent = new Event('change', { bubbles: true });
    field.dispatchEvent(changeEvent);
    
    console.log('Events dispatched');
  } else if (field.contentEditable === 'true') {
    console.log('Field is contenteditable');
    // For contenteditable divs
    field.textContent = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
  
  // Focus the field to make it visible to user
  field.focus();
  console.log('Field focused');
}

function fillDeckNameField(deckName) {
  console.log('Looking for deck name field...');
  
  // Wait a bit for the import to process and reveal the deck name field
  setTimeout(() => {
    // Try to find the deck name input field
    const nameField = document.querySelector('input[placeholder*="name"]') ||
                      document.querySelector('input[placeholder*="Name"]') ||
                      document.querySelector('input[name="name"]') ||
                      document.querySelector('input[id*="name"]') ||
                      document.querySelector('input[type="text"]');
    
    if (!nameField) {
      console.warn('Could not find deck name field');
      return;
    }
    
    console.log('Found deck name field:', nameField);
    console.log('Setting deck name to:', deckName);
    
    // Set the value using React-compatible method
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value'
    ).set;
    nativeInputValueSetter.call(nameField, deckName);
    
    // Trigger React events
    const inputEvent = new Event('input', { bubbles: true });
    nameField.dispatchEvent(inputEvent);
    
    const changeEvent = new Event('change', { bubbles: true });
    nameField.dispatchEvent(changeEvent);
    
    console.log('Deck name field filled');
  }, 2000); // Wait 2 seconds for the page to process the import
}
