# FAB to Fabrary Chrome Extension

A Chrome extension that exports decklists from fabtcg.com and imports them into fabrary.net.

## Features

- Right-click on any decklist link on fabtcg.com to send it to Fabrary
- Right-click anywhere on a decklist page to send the current decklist to Fabrary
- Automatically extracts and cleans decklist data into Fabrary's "Import to GEM" format
- Opens Fabrary in a background tab and auto-fills the import form and deck name

## Installation

1. Clone this repository
2. Run `bun install` then `bun run build`
3. Open Chrome and navigate to `chrome://extensions/`
4. Enable "Developer mode" using the toggle in the top-right corner
5. Click "Load unpacked" and select the `dist/` directory
6. The extension is now installed and active

## Usage

### Option 1: Right-Click on a Decklist Link

1. Visit https://fabtcg.com/decklists/
2. Right-click on a decklist link
3. Select "Send to Fabrary" from the context menu

### Option 2: Right-Click on a Decklist Page

1. Navigate to a specific decklist page (e.g., `https://fabtcg.com/decklists/some-deck/`)
2. Right-click anywhere on the page
3. Select "Send to Fabrary" from the context menu

In both cases, Fabrary's import page opens in a new background tab with the decklist pre-filled.

## How It Works

1. **Extraction**: The extension reads the `article` element text from the fabtcg.com decklist page
2. **Parsing**: It finds the "Import to GEM" section and parses out the title, event, format, hero, and card list
3. **Serialization**: The data is serialized into the clean format Fabrary expects
4. **Auto-Fill**: The formatted decklist is sent to Fabrary's import page and filled into the import field, with the deck name pre-populated from the title

## Development

Built with TypeScript and Bun.

```sh
bun install        # install dependencies
bun run build      # build to dist/
bun run dev        # build in watch mode
bun test           # run tests
bun run check      # lint + format check
```

After building, reload the extension at `chrome://extensions/` to pick up changes.

## Technical Details

- **Manifest Version**: 3
- **Permissions**: `contextMenus`, `scripting`, `tabs`, `notifications`
- **Host Permissions**: `fabtcg.com`, `fabrary.net`

## File Structure

```
fab_chrome_plugin/
├── src/
│   ├── background.ts          # Service worker: context menus, extraction, tab management
│   ├── content.ts             # Content script: auto-fills Fabrary import form
│   ├── cleanDecklist.ts       # Decklist parsing and serialization
│   └── cleanDecklist.test.ts  # Unit tests
├── public/
│   ├── manifest.json          # Extension configuration
│   └── icons/                 # Extension icons
├── dist/                      # Build output (load this in Chrome)
├── package.json
└── tsconfig.json
```

## Error Handling

If extraction fails, a browser notification will appear with details. Common causes:
- The page structure on fabtcg.com has changed
- The decklist page did not finish loading

## License

MIT

## Support

If you encounter any issues or have suggestions, please open an issue in the repository.
