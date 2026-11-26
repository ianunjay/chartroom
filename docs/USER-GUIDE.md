# Chartroom pages tour

A short walk through each page in the left menu: what it is for, what it reads, and one thing to try. It describes version 1.0.0. To learn how to write notes so the pages fill up (categories, type, topics, status, dates), read [`VAULT-GUIDE.md`](VAULT-GUIDE.md). To try everything on invented notes, open the demo vault ([`DEMO-VAULT.md`](DEMO-VAULT.md)). What changed between versions is in [`../CHANGELOG.md`](../CHANGELOG.md).

Chartroom does not keep a database of its own. Your notes are the database: the pages read their properties, folders and dates. If a page looks empty, it is almost always because no note carries the property that page reads. Empty pages say which property they want.

You can hide pages in Settings, Chartroom. Home cannot be hidden.

## Home

**For.** The page you start the day on. A fresh install gets the calm **Starter** layout: Next best step, Start here, Needs you today, Needs sorting, Calendar and Learn. **Edit layout** adds every other section (weekly outcomes, people, habits, quote of the day).
**Reads.** The task queue note (`Ready`), the inbox note, dates in your notes, your weekly outcomes.
**Try.** Do or snooze one thing under **Needs you today**, then type a line in the capture bar and read the preview under it before you press Enter.

## Capture

**For.** Getting something out of your head now and sorting it later. Two tabs: **Capture** (one box) and **Log** (the structured version for a film, a book, a meal).
**Reads.** The inbox note and its archive. It writes new lines there, or a brand-new note for a log.
**Try.** Type `/task Order seed trays due:fri ~15m`. The line under the box says what Enter will do. Then open Log, pick a kind and save one new note.

## Write

**For.** Freewriting, distilling a selection into a note of its own, and closing the day.
**Reads.** Your notes, for related ones to offer. It only creates new notes; links are offered for you to copy, never inserted into your existing notes.
**Try.** Type a few lines in the **Freewrite** box, select the sentence that holds the idea, press **Distill selection**, and add one sentence of your own.

## Tasks

**For.** Every task from every note in one list, filtered, sorted and grouped by any property.
**Reads.** `- [ ]` lines in any note, including the queue note, and their `[due:: ]`, `[min:: ]` and `[energy:: ]` fields. How tasks are written is in the guide, section 5.2.
**Try.** Group by a property such as project or category, then tick a task. The note itself is updated, with Undo.

## Search

**For.** Ranked, typo-tolerant search over note titles and text, with filters.
**Reads.** Every note. Typed filters work, such as `type:Meetings` or `status:Inbox`.
**Try.** Open the page and type `type:Meetings`.

## Library

**For.** Seeing your notes as a board, table, calendar or work folder. Tabs: **Board**, **Views**, **Calendar**, and **Work** (only when you have a work folder).
**Reads.** `status` for board columns, `categories` and `type` for the Browse by category band, dates and due dates for the calendar, and your work folder.
**Try.** On Board, drag a card to another column. Its `status` changes, with Undo. Read-only mode turns this off.

## Garden

**For.** Bringing old notes back on purpose. Tabs: **Old notes** (a few a day, with the reason each came up), **Weave** (notes that mention each other by name without a link, hubs to create, notes with no links) and **Quotes** (every `> [!quote]` callout, with the author and a link back).
**Reads.** Every note, by age, links and callouts.
**Try.** Open Old notes and answer *Still true*, *Revise* or *Retire* for one note. Chartroom keeps this schedule in its own data, not in your notes.

## People

**For.** Keeping in touch: who is due for a catch-up, who is coming up for a birthday, and one page for each person.
**The home.** Four count tiles (click one to filter), a **Coming up** strip of birthdays, and a filter bar: Needs a catch-up, All people, Overdue, This week, No date yet and **Snoozed**. Search and the property **Filter** sit on the same bar, and **Cards** or **Wall** switches the view. Snoozed people show with *Bring back now* or *Turn on*. The line at the foot, **Who is left out**, opens the rules for who is never reminded.
**A person's page.** Click a name, a birthday or a wall tile. You get a breadcrumb and Back button, a rail to jump to another person, Caught up and Snooze, Ask about, Things we did, the Timeline, Keeping in touch (how often, last met, next nudge, Plan to meet) and Birthday.
**Reads.** Notes of your People type with `cadence`, `last` and `birthday` properties (guide, section 5.7).
**Try.** Add `cadence: 14` to a person note and see them under **Needs a catch-up** when they are due.

## Life

**For.** Everything you log about daily life. Tabs: **Overview**, **Today**, **Habits**, **Reminders**, **Lists**, **Money**, **Gym**, **Weight**, **Where things are** and **Upkeep**. The sliders button above the tabs shows or hides tabs.
**Reads.** Plain lines in your Daily notes, your Habits note, `Reminders`, list notes and `Where things are`. Saved workouts and exercises live in your Chartroom Hub folder.
**Experimental.** The Money, Gym and Weight tabs are new and may change.
**Writes.** Life appends lines to those notes when you log something. This is the one place Chartroom writes into notes outside its own files. It is by design, undoable, and Read-only mode blocks it. Lines the built-in rules cannot read need your own assistant key; without one they wait under **Saved for later**.
**Try.** Open Gym, pick a saved workout, press Log, and look at the line it added to today's Daily note.

## Choose for me

**For.** Picking where to eat or what to watch from things you have already rated.
**Reads.** Notes with a `rating` (and cost, place, cuisine or genre). Which property names Chartroom picked is on the Vault system page, under **Properties Chartroom found**.
**Try.** Ask for a suggestion and accept or skip it.

## Review

**For.** Looking back. Tabs: **Summary** (what you finished, made and worked on in seven days), **Guided review** (a short weekly review that ends with one new note) and **Stats** (habits, goals, charts and vault health; you choose the widgets).
**Reads.** Everything above.
**Try.** Run the Guided review on a Friday and finish it. It saves one new note and can set next week's outcomes.

## Future me

**For.** Notes written for your later self: letters that arrive on a date, decisions you can look back on, lessons, and a year in sentences.
**Reads.** Your Letters and Decisions folders (set in Settings) and the Lessons note. A decision comes back for a look when it has a `lookback` date.
**Try.** Write a letter to future me with a delivery date a week away.

## Vault system

**For.** Showing how your notes are labelled: the categories, their types and topics, drawn from your rulebook note, plus **Properties Chartroom found** (which of your property names play which role, and how many notes carry each).
**Reads.** The note named in **Settings, Rulebook note** (by default `Vault System - Categories, Types and Topics`), and the properties of all notes. If that note is missing, a built-in copy is used and the page says so.
**Try.** Check that the property Chartroom picked for rating, cost, place and date is the one you use.

## Assistant

**For.** Asking questions about your vault and tidying properties, with your own API key. It only proposes changes as cards; you tick the ones you want and can undo them.
**Reads.** Only the notes each module may read (see the module's `reads` property), and your rulebook. Nothing is sent until you add a key (or a local model address) and use it.
**Try.** Under **Connection** add a key and press Test, then ask a question in Ask my vault and read the size estimate under the box before you send.

## Learn

**For.** A short tour, missions that tick themselves off as you try things, a glossary of Chartroom's words, and practice notes.
**Reads.** What you do in the app. Practice notes are hidden outside Learn unless you turn on **Show practice notes everywhere**.
**Try.** Run the command **Start the tour**, then open the first mission.

## Moving around

- **Jump or create** at the top of the menu opens or creates any note by name.
- Going from one page to another by a link inside a page shows a **Back to...** chip on the new page.
- Old page names still work. Board, Views, Calendar and Work open as tabs of Library; Links and Revisit open Garden; Stats, Summary and Guided review open Review; Habits and Routines open Life.
- **Hotkeys.** Chartroom ships no default hotkeys. To bind one, open Obsidian's **Settings, Hotkeys** and search for Chartroom.
- **Settings, Chartroom** has three levels: Basic, Customize and Advanced. **Detect settings from my vault** fills in statuses, work folder, reading folder and tags from your notes without overwriting your own choices. **Read-only mode** stops Chartroom editing any existing note.

## When something looks wrong

1. A board or page is empty: the notes lack the property it reads. Open the Vault system page, or the guide's section 3.
2. A name is not what you expected: press **Detect settings from my vault**.
3. Dragging a card does nothing: Read-only mode is on, or you are on a phone (use the note details dialog).
4. More in the guide's section 10 (common mistakes) and section 11 (FAQ).
