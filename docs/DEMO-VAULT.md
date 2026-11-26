# Demo vault

`demo-vault/` is a small, fully invented vault: 279 notes about Jules Marlowe, a product manager in Port Alder who writes a lot, lifts three times a week and keeps an honest, slightly messy vault. No person, company or place in it is real. Use it to try Chartroom without touching your own notes. Delete anything, break anything; you can copy the folder again.

## Open it

1. In Obsidian choose **Open folder as vault** and pick the `demo-vault` folder.
2. Turn on community plugins when asked. Chartroom is already installed inside the vault.
3. Open `Chartroom Hub/Home` (it is in the bookmarks at the top of the sidebar). If you see a code block, switch to Reading view with Cmd/Ctrl+E.
4. Open `START HERE`. It has six things to try on Home and a table of where each feature lives. To learn how to write notes this way, open `Vault Guide - How to write your notes for Chartroom` (the same text as [`VAULT-GUIDE.md`](VAULT-GUIDE.md)).

The notes were written as if today were Saturday 2026-11-14. Chartroom uses your real clock, so some things look older than they are. See "Refresh the dates" below.

## What "Detect settings from my vault" finds here

Open Settings, Chartroom, and press **Detect settings from my vault**. A window lists what was found. The demo vault ships with saved settings, so many rows say "Already set" and are left unticked; your own choices are never overwritten. Run over this vault's notes, the detection rules in `src/25-setup.js` find:

| Setting | Found | Because |
| --- | --- | --- |
| Statuses, in order | Inbox, Backlog, Incubating, to read, read, to watch, reading, Work-In-Progress, Complete, Published | The `status` values in use, ordered from early to late by their words |
| Finished statuses | Complete, Published | Words such as complete, done, published |
| Work folder | `Work` | A top-level folder named like work with three or more notes (18 here) |
| Reading folder | `Clippings` | A folder named like clippings (7 notes) |
| Read-later tag | `to-read` | The tag is in use |
| Weekly list tag | `weeklytodo` | A tag containing "week" used at least twice |
| Weekly review prefix | `Weekly To Do List` | The most common "name date" file stem containing "week" (the demo's saved choice is `Weekly Prep`, and detection leaves a saved choice alone) |
| Weekly review template | `Templates/Weekly Prep Template.md` | A template file with "week" in its name |
| Capture types | Idea, Thought, Journal, Knowledge, Food, People | The usual ones that exist, then your most used categories |

It does not find a People folder (people live in `References`, and People works from the `cadence`, `last` and `birthday` properties), a work type property, or a category to ignore (no category is on more than 30 percent of the notes). It also offers **Create the starter notes** when the Chartroom Hub folder is missing; here it is already there.

I worked this table out by running the rules from `src/25-setup.js` over the vault's properties. It has not been clicked through in real Obsidian.

## Which note shows which feature

| To see this | Open | In Chartroom |
| --- | --- | --- |
| Next best step, Needs you today, the task queue | `Ready` | Home, Tasks |
| The inbox and sorting a line | `Inbox`, `Inbox Archive` | Home, Capture |
| Board columns by status | notes in `Work/` and `References/` that have a `status` | Library, Board |
| Views and filters by category or type | any note; try `type: Visits` | Library, Views |
| The calendar | `Weekend to-do list 2026-11-14`, the meetings in `Work/`, the visit notes | Library, Calendar |
| A work cockpit and the Brag sheet | `Work/` (18 notes, such as `Shipped alerts v1`) | Library, Work |
| Vague titles | `Untitled`, `Notes` | Review, Stats (Title check) |
| Gym, History, Muscles, Records | the Daily notes, `Chartroom Hub/Workouts`, `Chartroom Hub/Exercises` | Life, Gym |
| Money, Weight, Reminders, Lists, Where things are | `Money`, `Reminders`, `Groceries`, `Where things are` and the Daily notes | Life |
| Habits and Upkeep (haircut, dentist) | `Chartroom Hub/Habits` | Life, Habits and Upkeep |
| People and keeping in touch | `References/Dana Okoro`, `Aunt Rosa`, `Kenji Arai` (properties `cadence`, `last`, `birthday`) | People |
| Restaurants, dishes, ratings | `Visit to Noodle Lantern - 2026-10-24`, `Miso Ramen at Noodle Lantern`, `Restaurants overview` | Capture, Log; Decide; Stats |
| Old notes brought back | the older notes, such as `Friends are made in the boring middle` | Garden, Old notes |
| Saved quotes | `Lines from books 2026` (`> [!quote]` callouts) | Garden, Quotes |
| Digest a clipping, Mark read | the seven articles in `Clippings/` | Capture, Library |
| Letters, decisions, lessons | `Letters/`, `Decisions/`, `Chartroom Hub/Lessons` | Future me |
| Weekly outcomes and the guided review | `Chartroom Hub/Outcomes`, `Weekly Prep 2026-11-13` | Home, Review |
| How notes are labelled | `Vault System - Categories, Types and Topics` | Vault system |
| Assistant modules | `Chartroom Hub/Assistant/` (needs your own key; it only proposes changes) | Assistant |
| Obsidian Bases that filter by category or type | `Categories/*.base`, `Chartroom Hub/Bases/` | Obsidian's Bases, not Chartroom |
| Templates | `Templates/` (daily, meeting, recipe, restaurant visit, decision and more) | Write, Start a note |

## Refresh the dates

Close Obsidian, open a terminal in the `demo-vault` folder and run:

```
python3 refresh-dates.py --dry-run   # says what it would do
python3 refresh-dates.py             # shifts every date by whole weeks
python3 refresh-dates.py --exact     # shifts by the exact number of days
```

By default it moves every `YYYY-MM-DD` date in note text, properties, file names, links, Base files and Chartroom's own data by the same number of whole weeks, so Mondays stay Mondays (weekly outcomes depend on that). It leaves a small marker file, `.demo-anchor`, that remembers the vault's current "today", so you can run it again later. Skipping it is fine; everything still works, it just looks a few weeks old.
