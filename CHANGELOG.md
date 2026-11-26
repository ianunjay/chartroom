# Changelog

## 1.0.3

- Clears the remaining style warnings from Obsidian's review: no repeated properties in the button reset rules, and no `column-gap` in the Home layout.

## 1.0.2

- Clears the warnings from Obsidian's plugin review: the styles no longer use `!important`, `:has` or multi-column layout, and no longer use `all: unset` or the extended system font names.
- The Future me page and the Home layout still arrange their cards in balanced columns, now built by the plugin instead of by CSS columns.
- Quotes now show in a grid that fills the width, so a wide window shows three columns.

## 1.0.1

- Release files now carry GitHub build attestations, so anyone can verify they were built from this repository.
- The README now says plainly that Chartroom lists the notes in your vault on your device and that its copy buttons only write to the clipboard.
- Screenshots in the README use absolute links so they also show on the plugin directory page.
- The README now has numbered first-run steps with pictures, a plain-words glossary and a note on which other plugins are optional (Dataview is not needed).
- The read-only note now appears at the top of Home, and the "Create the starter notes" checkbox in the setup window sits beside its text.
- Lint fixes for Obsidian's review: no regular expressions that older iPhones cannot run, no inline styles, and popout-window friendly timers and document use.

## 1.0.0

First public release.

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
