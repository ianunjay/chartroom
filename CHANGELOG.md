# Changelog

## 1.0.0

First public release.

**How this was tested.** In a simulated Obsidian (jsdom) and headless Chrome, with review passes. It has not yet been run in real Obsidian or on a phone. Back up your vault before you enable it, or try it in the demo vault first.

### What is in it
- **Home, Capture, Write and Tasks.** A Home page with a next step and what needs you today, a one-line capture bar that shows what it understood before it saves, a place to write, and one task queue built from checkboxes in your notes.
- **Library, Garden and Review.** A board, views and a calendar made from your own properties; old notes and quotes brought back; stats and a guided weekly review.
- **People and Future me.** Keep in touch with a page per person, letters to your future self, and a decision log.
- **Life.** Habits, upkeep, reminders, lists and where things are, written as plain lines in your notes. **Money, Gym and Weight are experimental** and are marked as such.
- **Assistant.** Bring your own key (Anthropic, OpenAI, Gemini or a local model). It only proposes changes; you approve each one, with Undo.
- **A demo vault and guides.** A fully invented demo vault with a START HERE note, a vault guide (`docs/VAULT-GUIDE.md`) and a short tour of each page (`docs/USER-GUIDE.md`).

### Defaults
- **Read-only mode is on.** Chartroom writes only its own files until you turn it off in the settings. A note on Home, Tasks and Capture says so and has a Turn off button.
- **No default hotkeys.** Bind your own in Obsidian's Settings, Hotkeys.
- **Dates, numbers and the currency symbol follow your device.** The Currency setting overrides the symbol.
- **Nothing is sent anywhere until you use the assistant or voice features with your own key.** See "Privacy and network use" in the README.

### Known limits
- Tested in a simulated Obsidian and headless Chrome only. A full pass in real Obsidian on desktop and on a phone is still to do.
