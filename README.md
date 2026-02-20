# FAB to Fabrary Chrome Extension

A Chrome extension that enables users to easily export decklists from fabtcg.com and import them into fabrary.net's deck import tool.

## Features

- Right-click on any decklist link on fabtcg.com to send it to Fabrary
- Right-click anywhere on a decklist page to send the current decklist to Fabrary
- Automatically extracts decklist data and formats it for Fabrary import
- Opens Fabrary in a new tab and auto-fills the import form

## Installation

### Installing the Extension (Developer Mode)

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" using the toggle in the top-right corner
4. Click "Load unpacked"
5. Select the directory containing this extension
6. The extension should now be installed and active

## Usage

### Option 1: Right-Click on Decklist Link

1. Visit https://fabtcg.com/decklists/
2. Find a decklist you want to import
3. Right-click on the decklist link
4. Select "Send to Fabrary" from the context menu
5. A new tab will open with Fabrary's import page and the decklist will be auto-filled

### Option 2: Right-Click on Decklist Page

1. Visit a specific decklist page (e.g., https://fabtcg.com/decklists/ryan-brown-kano-sunday-9am-showdown/)
2. Right-click anywhere on the page
3. Select "Send to Fabrary" from the context menu
4. A new tab will open with Fabrary's import page and the decklist will be auto-filled

## How It Works

1. **Data Extraction**: The extension extracts decklist data from the `og:description` meta tag on fabtcg.com, which contains the card list in JSON format
2. **Format Conversion**: The data is converted to Fabrary's expected format (Player Name - Hero - Event Name followed by the card list)
3. **Auto-Fill**: The formatted decklist is sent to Fabrary's import page and automatically filled into the import field

## Technical Details

- **Manifest Version**: 3
- **Permissions**: contextMenus, activeTab, scripting, tabs, notifications
- **Host Permissions**: fabtcg.com, fabrary.net

## File Structure

```
fab_chrome_plugin/
├── manifest.json       # Extension configuration
├── background.js       # Service worker for context menus and data extraction
├── content.js          # Content script for auto-filling Fabrary import form
├── icons/              # Extension icons
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── SPEC.md            # Detailed specification
└── README.md          # This file
```

## Browser Compatibility

This extension is compatible with:
- Google Chrome
- Microsoft Edge (Chromium-based)
- Brave
- Opera
- Other Chromium-based browsers

## Error Handling

The extension includes error handling for:
- Missing or malformed decklist data
- Network errors when fetching decklist pages
- Import field not found on Fabrary
- Page structure changes

If an error occurs, you'll see a notification with details about the issue.

## Future Enhancements

Potential future features include:
- Add button directly on fabtcg.com decklist pages
- Support for batch importing multiple decklists
- Option to save decklists locally before importing
- Support for other deck building sites

## Development

To modify the extension:

1. Make your changes to the source files
2. Go to `chrome://extensions/`
3. Click the refresh icon on the extension card
4. Test your changes

## License

This project is provided as-is for personal use.

## Support

If you encounter any issues or have suggestions, please open an issue in the repository.

## Note on Icons

The current icons are placeholder images. For a production version, replace the PNG files in the `icons/` directory with proper extension icons that represent the FAB to Fabrary functionality.
