// Listen for decklist data from background script
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'fillDecklist') {
    waitForImportField()
      .then((field) => {
        fillImportField(field, message.decklistText as string);

        // Extract deck name from the first line and fill deck name field
        const firstLine = (message.decklistText as string).split('\n')[0]?.trim() ?? '';
        fillDeckNameField(firstLine);

        sendResponse({ success: true });
      })
      .catch((error: Error) => {
        console.error('Failed to find import field:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true; // Keep message channel open
  }
});

function waitForImportField(maxAttempts = 20, interval = 500): Promise<HTMLElement> {
  return new Promise((resolve, reject) => {
    let attempts = 0;

    const checkForField = () => {
      // Try multiple selectors to find the import textarea
      const field =
        document.querySelector<HTMLElement>('textarea[placeholder*="import"]') ||
        document.querySelector<HTMLElement>('textarea[placeholder*="Import"]') ||
        document.querySelector<HTMLElement>('textarea[name="decklist"]') ||
        document.querySelector<HTMLElement>('textarea[id*="import"]') ||
        document.querySelector<HTMLElement>('textarea[id*="Import"]') ||
        document.querySelector<HTMLElement>('textarea') || // Try any textarea as last resort
        document.querySelector<HTMLElement>('div[contenteditable="true"]');

      if (field) {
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

function fillImportField(field: HTMLElement, text: string): void {
  // For React controlled components, we need to:
  // 1. Set the value
  // 2. Trigger React's onChange event

  if (field.tagName === 'TEXTAREA' || field.tagName === 'INPUT') {
    // Set the native value
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value'
    )?.set;
    nativeInputValueSetter?.call(field, text);

    // Trigger React onChange
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
  } else if ((field as HTMLElement).contentEditable === 'true') {
    // For contenteditable divs
    field.textContent = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Focus the field to make it visible to user
  field.focus();
}

function waitForDeckNameField(maxAttempts = 20, interval = 500): Promise<HTMLInputElement> {
  return new Promise((resolve, reject) => {
    let attempts = 0;

    const check = () => {
      const field =
        document.querySelector<HTMLInputElement>('input[placeholder*="name"]') ||
        document.querySelector<HTMLInputElement>('input[placeholder*="Name"]') ||
        document.querySelector<HTMLInputElement>('input[name="name"]') ||
        document.querySelector<HTMLInputElement>('input[id*="name"]') ||
        document.querySelector<HTMLInputElement>('input[type="text"]');

      if (field) {
        resolve(field);
      } else if (attempts >= maxAttempts) {
        reject(new Error('Deck name field not found'));
      } else {
        attempts++;
        setTimeout(check, interval);
      }
    };

    check();
  });
}

function fillDeckNameField(deckName: string): void {
  waitForDeckNameField()
    .then((field) => {
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value'
      )?.set;
      nativeInputValueSetter?.call(field, deckName);

      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
    })
    .catch(() => {
      console.warn('Could not find deck name field');
    });
}
