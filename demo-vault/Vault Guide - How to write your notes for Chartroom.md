---
categories:
  - "[[Knowledge]]"
type:
  - "[[Documentation]]"
topics:
  - "[[Obsidian]]"
  - "[[Productivity]]"
created: 2026-11-23T09:00:00
modified: 2026-11-23T09:00:00
---
# Vault guide: how to write your notes for Chartroom

This guide is for someone who has never seen Chartroom, and may be new to Obsidian properties. Open the bundled `demo-vault` first. Every example below is copied from a real note in it, so you can open the note and see the result. Lines that start with "Demo note:" name that note.

Chartroom 1.0.0.

## 1. What Chartroom is, and what it reads

Chartroom is a **view layer**. It reads the notes you already have and shows them as pages: a Home page, a task list, a board, a People page, a calendar, stats and more.

- Your notes stay plain Markdown. Nothing is stored in a database you cannot read.
- Chartroom writes only **its own files**, in its own folder (section 8), plus new notes it makes when you ask (for example "Capture as a note").
- It never changes one of your existing notes unless you click something (drag a card, tick a box, approve a card, or type a line on the Life page, section 5.4), and every change has an Undo. **Read-only mode** (**Settings, Chartroom**) blocks even that, and it is **on by default** on a new install.
- It does not need an account or an API key for the pages. A key is only for the Assistant and for typed Life lines it cannot read by its own rules (section 5.6).
- It does not manage tags (section 9).

**What it reads from a note:** the properties at the top (the "frontmatter"), the text and checkboxes in the body, the title, the folder, and the created and modified dates. That is all.

**What you need to start:** nothing. A note with no properties still shows up in Search, in Tasks (if it has checkboxes) and in Weave (the link suggestions). Properties are what make the board, the filters, the People page and the calendar light up.

### Properties in one minute (for Obsidian beginners)

A property is a labelled value at the top of a note. In the note's source it looks like this:

```
---
categories:
  - "[[Plans]]"
status:
  - "[[Work-In-Progress]]"
rating: 9
created: 2026-11-13T21:30:00
---
```

- Obsidian shows it as a small form (the Properties panel). You can click and edit it there; you never have to type the dashes.
- A value can be **text** (`role: "Manager"`), a **number** (`rating: 9`), a **date** (`last: 2026-11-11`), a **yes/no** (`again?: true`) or a **list** (the `- "[[Plans]]"` lines).
- A link as a value must be in quotes: `"[[Plans]]"`. Without the quotes, YAML thinks it is a nested list and the property breaks.
- Chartroom treats `"[[Plans]]"` and plain `Plans` as the same value: it shows the link text.

## 2. The note model: categories, type, topics

Three properties describe what a note is. The demo vault's own rulebook says it in one line: "if I wonder where it goes, the category answers it and the folder follows."

Demo note: `How my Obsidian vault is organised`

| Property | Question it answers | Values | How many |
| --- | --- | --- | --- |
| `categories` | What broad kind of note is this? | A closed list of 12 | One |
| `type` | What specific form is it? | A closed list, plural nouns (`Books`, `Meetings`) | Zero or one (a note can have more) |
| `topics` | What is it about? | Open: any subject you like | Zero to many |

Example, from the demo note `Plateful`:

```
categories:
  - "[[Projects]]"
type:
  - "[[Apps]]"
topics:
  - "[[Cooking]]"
```

Read it as: a **Project**, specifically an **App**, about **Cooking**.

### The 12 categories

| Category | What it holds | Example type |
| --- | --- | --- |
| Thoughts | What I think or feel | Evergreen, Lessons, Questions |
| Ideas | A seed of something to make or do | Apps, Reels |
| Plans | Things I intend to do | Tasks, Wishlists |
| Journal | Records of my days | Daily Notes, Letters, Decisions |
| Events | Things that happened or are scheduled | Meetings, Visits |
| Media | Things made to be read or watched | Books, Movies |
| Places | Places I visit or link to | Restaurants, Cities |
| Food | Things I eat, drink or cook | Recipes, Dishes |
| Knowledge | What I am learning or keeping | Clippings, Learning |
| Content | Things I make for other people | Posts, Stories |
| Projects | Things I am building | Apps, Plugins |
| People | People and organisations I link to | Creators, Companies |

This is the demo vault's rulebook, not a rule Chartroom enforces. Chartroom reads any category names you use; the 12 are a starting set and the colours it gives them. If your vault uses `Work`, `Recipes` and `Travel`, that works too.

### Topics: optional, and when to skip them

Topics are subjects that cross categories, like `Obsidian`, `SQL` or `Sleep`.

- **Skip topics** if you are starting out. Category and type are enough for every page in Chartroom to work.
- **Add a topic** when you would want to see everything about a subject across kinds of note, for example a book, a meeting and a journal entry about `Sleep`.
- Use the same spelling every time. `Sleep` and `sleeping` are two topics.

### Why a value lives in one property only

Do not put `Books` in `categories`, `type` and `topics` at once. If a value appears in two properties, a filter for it finds the note twice and every count is off. Rule of thumb from the demo rulebook:

1. Is it a different kind of note with its own template? **Category.** This should be rare.
2. Is it a specific form of an existing kind? **Type.**
3. Is it a subject? **Topic.**

### How links as values make category pages work

When a value is a link (`"[[Plans]]"`), Obsidian can answer "show me every note in Plans" through backlinks or a Base. The demo vault has a note per category in `Categories/` (for example `Plans`), per type in `Categories/Types/`, and per status in `Categories/Status/`. Their Bases (`Projects.base`, `Restaurants.base`) filter on `categories.contains(link("Projects"))`.

Two things to know:

- **Chartroom does not need those category pages.** It reads the value's text. They exist for you, for Obsidian's own navigation.
- If you make the pages, a click on `Plans` in a property opens a page that lists the notes. If you skip them, Obsidian shows the link as unresolved, and everything in Chartroom still works.

## 3. Every property Chartroom understands

Almost nothing is required. Everything below is optional, and Chartroom uses a property only on the page named. A property it does not know still works: it appears as `x:name` in every filter, sort and group picker.

**Core**

| Property | What it holds | Example value | Used by | Need |
| --- | --- | --- | --- | --- |
| `categories` | The broad kind of note | `"[[Media]]"` | Colours, filters, grouping, Library, capture | Nice to have |
| `type` | The specific form | `"[[Books]]"` | Library Views (by kind), People detection, Looking back (decisions), Log | Nice to have |
| `topics` | Subjects | `"[[Sleep]]"` | Filters, Weave hub suggestions, a note's Related list | Optional |
| `status` | Where the note is in a flow | `"[[Work-In-Progress]]"` | Board columns, Pipeline, Needs sorting (the first status), Stats | Needed only for the board |
| `created` | When you made it | `2026-11-13T21:30:00` | Sorting, Calendar, Stats. Falls back to the file's creation time | Nice to have |
| `modified` | When you last changed it | `2026-11-14T09:00:00` | Sorting, Calendar, Stats. Falls back to the file's modified time | Nice to have |
| `people` | People involved | `"[[Mira Castellanos]]"` | Filters, People page, "Everything with X", Views | Optional |
| `org` | Organisation | `"[[Brightloom]]"` | Filters, People page | Optional |
| `aliases` | Other names for the note | `Dana` | Search, unlinked-mention suggestions in Weave | Optional |

**Logging things you consume** (restaurants, films, books, coffees)

Chartroom looks for these by name and finds the first spelling your notes already use. Rating is read as 0 to 10.

| Property | What it holds | Example value | Used by | Need |
| --- | --- | --- | --- | --- |
| `rating` (also `score`, `stars`) | How good, 0 to 10 | `9` | Choose for me, Views, Stats | Optional |
| `cost` (also `bill`, `spent`, `price`, `amount`) | Money spent. `$12.50` and `₹1,200` both work | `36` | Stats spend, monthly summary | Optional |
| `place` (also `location`, `where`, `city`) | Where | `"[[Noodle Lantern]]"` | Choose for me, Views, Log | Optional |
| `date` (also `visited`, `watched`, `day`) | When you did it | `2026-10-24T18:30:00` | Log, Coming up for Events, Stats | Optional |
| `author` / `authors`, `genre`, `cuisine` | Fields the Log forms offer | `"[[Elena Brandt]]"` | Log forms, Views, quotes (`authors`) | Optional |

Demo note: `Visit to Noodle Lantern - 2026-10-24`, `The Long Quiet`

**People and reminders**

| Property | What it holds | Example value | Used by | Need |
| --- | --- | --- | --- | --- |
| `cadence` | Days between catch-ups | `14` | People, Home, Routines (a note with `cadence` is tracked) | Optional |
| `last` (also `last met`, `last contact`, `last_done`) | Date of last contact or last time done | `2026-11-11` | People, Routines | Optional |
| `birthday` (also `birthdate`, `bday`, `born`) | Month and day; the year is ignored | `1985-02-11` | People, Coming up | Optional |
| `next_meet` | A planned meeting date | `2026-12-02` | Coming up (from 3 days before) | Optional |
| `keep_in_touch` | `yes` keeps a creator or colleague in the People list | `yes` | People | Optional |
| `remind`, `remind_before` | A reminder date, and lead times like `3d, 1d, 2h` | `2026-11-20 14:30` | Coming up, start-up notice | Optional |
| `start` | Start date of an event or project | `2026-04-02` | Coming up | Optional |

Demo note: `Dana Okoro`

**Looking back and work**

| Property | What it holds | Example value | Used by | Need |
| --- | --- | --- | --- | --- |
| `lookback` | A date to revisit the note | `2026-11-14` | Future me, Looking back: the note waits for that day | Optional |
| `outcome`, `reviewed`, `confidence` | Written for you after you answer a lookback; you can also write them | `outcome: held up` | Looking back | Optional |
| `project` | Which project a note belongs to | `"[[Plateful]]"` | A note's page, a board with columns from any property, backlinks | Optional |
| your work type property (demo: `project`) | The property you name in Settings, Work type property | `"[[Tideline]]"` | Work page, Brag sheet, filters | Optional |
| `impact`, `published` | Impact line for the Brag sheet; a post's publish date | `published: 2026-07-22` | Brag sheet (type `Achievements`), content pipeline | Optional |

Demo notes: `Take the Tideline lead role` (a decision with `lookback`), `Plateful - feedback list` (a note with `project`).

**Not read by Chartroom, though you may see them in the demo**

- `url`, `source`, `priority`, `role`: stored as ordinary properties. They appear as `x:` filters and on a note's page, and nothing special happens. `priority` on a task line is different: see section 5.2.
- `tags` and `tag`: see section 9.

## 4. Write your first five notes

Make these in an empty vault, in the order below. Each one shows the frontmatter and where it appears. In every case you can leave out anything that feels like too much.

### Note 1: a task

Easiest: a checkbox in any note. Type this into any note, or into `Ready.md` (section 5.1):

```
- [ ] Draft the pricing FAQ 📅 2026-11-19 ⏫
```

It appears on **Tasks** (every checkbox in your vault), on the **Calendar** on the 19th, and on Home in "Up next" (not shown in the Starter layout; add it in Edit layout) if it is in the queue note. Ticking it in Chartroom writes `- [x]` in the note, with Undo.

If you want a *note* that is a task list, the demo does it like this:

```
---
categories:
  - "[[Plans]]"
type:
  - "[[Tasks]]"
status:
  - "[[Work-In-Progress]]"
---
- [ ] Long run, easy pace 📅 2026-11-14 🔼
- [x] Return the library books ✅ 2026-11-14
```

Demo note: `Weekend to-do list 2026-11-14`

### Note 2: a journal entry

```
---
categories:
  - "[[Journal]]"
topics:
  - "[[Sleep]]"
created: 2026-11-01T22:10:00
---
Clocks went back. Got the hour and wasted it, but gently.
```

Appears on the **Calendar** (created date), in **Stats** (writing activity), **Write** (pick up where you stopped), and **Garden** (it comes back as an old note to revisit later). No `type` is needed. Add `type: "[[Daily Notes]]"` for a day entry.

Demo note: `2026-11-01 - Extra hour`

### Note 3: a person

```
---
categories:
  - "[[People]]"
role: "Manager at Brightloom"
aliases:
  - "Dana"
cadence: 14
last: 2026-11-11
birthday: 1985-02-11
org: "[[Brightloom]]"
---
```

Appears on **People**: how long since you met, who is due (`last` plus `cadence`), and the birthday list. A note counts as a person when its `type` or `categories` is `Person` or `People`, or when it lives in the People folder you set in Settings. Pressing "Caught up" on the People page is remembered in Chartroom's own data; it does not edit `last` in your note.

Demo note: `Dana Okoro`

### Note 4: a book or movie log entry

```
---
categories:
  - "[[Media]]"
type:
  - "[[Books]]"
authors:
  - "[[Elena Brandt]]"
status: "read"
rating: 9
genre: "Literary fiction"
date: 2025-07-02
---
```

Appears in **Library, Views** (group by `genre`, `rating`, any property), **Stats** (average rating), **Choose for me** (picks from your own ratings), and on the board if `status` is one of your statuses. For a restaurant visit, add `place`, `bill` and `rating` as in `Visit to Noodle Lantern - 2026-10-24`.

Fastest way to make one: in Capture type `/book The Long Quiet rating:9 author:"Elena Brandt"` and press Enter. Chartroom builds the note with the same template as **Log something** and shows a preview first.

Demo notes: `The Long Quiet`, `Visit to Noodle Lantern - 2026-10-24`

### Note 5: a project

```
---
categories:
  - "[[Projects]]"
type:
  - "[[Apps]]"
topics:
  - "[[Cooking]]"
status:
  - "[[Work-In-Progress]]"
priority: Medium
start: 2026-04-02
---
## Notes
- [[Plateful - feedback list]]

## Next
- [ ] Ask [[Mira Castellanos]] to test again
```

Appears on the **board** in the Work-In-Progress column (drag it to change status), in **Library** lenses, and the checkboxes in it appear in **Tasks** under this note's name. Notes that point back with `project: "[[Plateful]]"` are grouped with it.

Demo notes: `Plateful`, `Plateful - feedback list`

## 5. How things are written

### 5.1 Statuses and the task queue

**Statuses** are the columns of the board, left to right. Your list lives in Settings, **Statuses, in order**. The default is `Inbox, Backlog, In progress, Done`. A status not in the list gets no column. The first status is treated as the inbox: notes with it show up in **Needs sorting**. Statuses such as Done, Complete, Published, Shipped, Closed and Archived count as finished, so notes in them are never called stalled. You can set **Finished statuses** to choose yours.

The demo uses `Inbox, Backlog, Incubating, Work-In-Progress, Complete, Published`. Press **Detect settings from my vault** (section 7) and Chartroom reads these from your notes.

**The queue note** is `Ready.md` in the vault root (the name is a setting). It is the list Home's "Up next" (add it in Edit layout) and "Needs you today" pick from:

```
## Tideline

- [ ] Finish the usage alerts spec, section 3 [min:: 60] [energy:: high] [due:: 2026-11-16] #alerts-spec
	- Start: reread the three customer quotes at the top
```

| Part | Meaning |
| --- | --- |
| `[min:: 60]` | Your time guess. Without it, 30 minutes |
| `[energy:: low]`, `med`, `high` | Energy needed. Without it, fits any energy |
| `[due:: 2026-11-16]` | Due date; shows on Home and the Calendar |
| `#alerts-spec` | A label. Weekly outcomes count tasks with a matching `#tag` |
| `- Start: ...` (indented) | The tiny first step. Write `Next: ...` when you stop halfway |
| `## Heading` | A section. Tasks are grouped under the heading |

Order is priority: move a line up and it is picked sooner. Tasks tagged `#prep` come after real tasks.

**The inbox note** is `Inbox.md` in the vault root: one line per capture.

```
- 2026-11-13 Ask Theo whether the digest email can be sent in the user's time zone.
```

Home's **Needs sorting** lists these lines and notes with the first status. Each row turns into a task (appended to `Ready.md`), a note, or an archive entry (moved to `Inbox Archive.md`). Edit either note by hand any time.

### 5.2 Tasks anywhere

Chartroom reads every `- [ ]` box in every note (not only `Ready.md`). It understands:

| Written | Meaning |
| --- | --- |
| `📅 2026-11-14` or `[due:: 2026-11-14]` | Due date |
| `⏫` `🔼` `🔽` `🔺` `⏬` or `[priority:: high]` or `!high` | Priority: highest, high, medium, low, lowest |
| `#sales` | A label on the task, used for filters and weekly outcomes |
| `- [x]`, `- [>]`, `- [-]` | Done, moved, dropped |

Dates must be real `YYYY-MM-DD`. "next week" in a due field is ignored.

### 5.3 Capture one-liners

The capture box (Home, Capture, the search box, command **Quick capture to inbox**) reads your line with plain rules, no AI. It shows what Enter will do before you press it.

| You type | What happens |
| --- | --- |
| `Buy stamps` | A dated line in `Inbox.md` |
| `Call Sam about the quote ~15m !low @fri #sales` | A task in `Ready.md`: 15 minutes, low energy, due next Friday, under the `Sales` heading if there is one |
| `t: Buy stamps` | Force a task |
| `/task Ask @Lena due:fri` | A task line; `@Lena` becomes `[[Lena]]` if that person note exists |
| `/todo ...` | A quick task with no time estimate |
| `/note ...`, `/idea ...` | A new note |
| `/movie`, `/show`, `/book`, `/place`, `/food`, `/coffee` | A new note using the template of that Log kind, with its type, category and folder |
| `key:value` | A property, for example `rating:9`, `place:"Noodle Lantern"`, `cost:36`. On a new note it goes into the properties; on a task it becomes `[key:: value]` |

The markers: `~15m` `~1h` (time), `!low` `!med` `!high` (energy), `@fri` `@tomorrow` `@nov5` `@+3d` `@2026-11-04` (due; a weekday means the next one). Dates like `due:27 nov`, `due:"next week"` and `in 3 days` also work.

Rules worth knowing: properties are written only to notes the capture **creates**; for an existing note they become a suggestion card. `type`, `categories`, `created`, `modified` and `tags` can never be set this way. Everything has an Undo.

### 5.4 Daily notes and the Food, Gym, Money, Body sections

The **Life** page logs your day into your Daily note. Where is the Daily note? Chartroom follows your Obsidian setting (Periodic Notes if you use it, otherwise the core Daily notes plugin settings, otherwise `Daily/YYYY-MM-DD.md`). It adds sections the first time they are needed:

```
## 🍽️ Food
> **520 kcal** of 2,000 · cost $14 · 1 entries ^t-food

### 🍽️ Lunch
- 13:00 · 2 × Fish tacos, 1 × Coffee · at Pier 9 Taqueria [kcal:: 520] [meal:: Lunch] [place:: Pier 9 Taqueria] [cost:: 14]

## 🏋️ Gym
- 18:10 · Bench Press · 3 × 8 @ 60 kg [sets:: 3] [volume:: 1440] [top:: 60]

## 💸 Money
- 13:05 · Belgian Waffle · Moustache [amount:: 340] [category:: Food]

## ⚖️ Body
- 07:00 · Weight · 72.4 kg [value:: 72.4]
```

- The `> ...` line under a heading is a total that Chartroom rewrites. Do not edit it.
- Entries are plain lines, so you can also type them by hand in this form. Everything after the time is readable text; the `[key:: value]` parts are what Chartroom adds up. A heading without the emoji (`## Food`) works too.
- Chartroom also writes a few summary properties on the Daily note (`calories`, `spent`, `weight`, `sleep`, `water`, `workout`). They are safe to delete; they are rebuilt.
- This is the one place Chartroom writes into a note of yours without you dragging or ticking anything: you typed the line, so it appends it to that day's note. The Life agent starts in **ask** mode (it shows the change and waits for you), every change has an Undo, and Read-only mode blocks it.
- The demo vault's Daily notes (`Daily/`) already contain Gym and Money sections, so the Life page has history to show.

### 5.5 What you can type on the Life page

You type a sentence; Chartroom splits it, shows each change as a diff and lets you Undo.

| Say | Where it lands |
| --- | --- |
| `ate a Belgian waffle, it cost 340` | Food (and one Money line for the cost) |
| `Bench press 3 x 8 @ 60` or `8@55, 8@60, 6@62.5` | Gym, with sets and kilograms lifted |
| `remind me to call Dana next week` | A task in a note called `Reminders` |
| `milk` to a list called Groceries | A task in the list note (type `Lists`) |

Simple lines of this kind are read by built-in rules. These work with no key: `Bench press 3 x 8 @ 60` (a gym set), `spent 340 on lunch` (a spend), `remind me tomorrow to call mom` (a reminder), `add milk and eggs to groceries` (a list add), `weight 72.4` (your weight) and `my passport is in the drawer` (where you put something). A sentence the rules cannot read needs your own API key, for example `walked 5000 steps and felt great`; without one it is saved in `Pending.md` in the Chartroom folder and tried again later. The example buttons on the Life page open the assistant box with the line already typed; you must press Enter to send it. Each domain (Food, Money, Gym, Body) can be switched off in the Life settings if you do not use it.

**Log a workout.** Saved workouts live in one note you can edit, `Workouts.md`:

```
## Push day
- Bench press :: 8 @ 55, 8 @ 60, 6 @ 62.5
- Overhead press :: 3 x 10 @ 30
```

Pick the workout on the Life page, Gym tab; each number is filled from the last time, you change what differs, and Chartroom sends the lines to the Daily note as if you had typed them. `3 x 10 @ 30` means three sets of ten at 30 kg. `bw` or `bodyweight` means no weight.

### 5.6 Habits and upkeep

Habits and routines live in one note, `Habits.md` in the Chartroom folder:

```
## Habits
- Run :: 3 a week
- Read before bed :: daily
- Meditate ::
- Haircut :: every 45 days
- Replace the water filter :: every 180 days upkeep
- Gym with Mira :: 2 a week from 2026-12-07 habit
- Guitar :: 2 a week paused

## Log
- 2026-11-13 :: Dentist cleaning
- 2026-11-13 :: Gym :: legs, 50 minutes
```

| Written | Meaning |
| --- | --- |
| `Name :: 3 a week` | A habit with a weekly target (1 to 14) |
| `Name :: every 45 days` (also `weeks`, `months`, `daily`, `weekly`, `monthly`, `yearly`) | A routine: due again that many days after the last log |
| `Name ::` | Just keep a log |
| trailing `habit` or `upkeep` | Choose the kind. Without it, 14 days or more counts as upkeep, anything shorter as a habit |
| `from 2026-12-01` | Starts on that day |
| `paused` | Hidden for a while |
| `2026-11-13 :: Name :: note` under `## Log` | One line each time you did it. The note is optional |

You can add a routine from the Routines page (the add button), the command **Add a routine or habit**, or by typing the line. Any note with a `cadence` property also appears as routine-like upkeep on Routines.

Demo note: `Chartroom Hub/Habits`

### 5.7 People cadence

Two properties on a person's note drive the People page: `cadence` (days between catch-ups) and `last` (date of the last one). A person is **due** when `last + cadence` has passed. With no `last`, they show under "never". Authors, companies and characters are left out of the list unless their note has `keep_in_touch`, `cadence` or `last`. People in your Work folder are left out the same way.

## 6. What the pages show (a short map)

| Page | Reads | Empty until you... |
| --- | --- | --- |
| Home | The queue, inbox, calendar, outcomes | Have a `Ready.md`; "Create starter notes" makes one |
| Capture | The inbox, notes with the first status | Capture something |
| Tasks | Every checkbox | Have any `- [ ]` |
| Library | Notes with a status, or any property | Give notes a `status` for the board |
| People | Person notes | Add `cadence` or `last` |
| Garden | Old notes, quotes, links | Have a few weeks of notes |
| Write | Your recent writing and open questions | Write |
| Routines | `Habits.md` | Add a line |
| Future me | Letters, decisions, `lookback` notes | Write a letter or add a `lookback` date |
| Life | Daily note sections | Log something |
| Stats | Dates, ratings and costs | Have a few months of notes |
| Learn | Nothing from your notes | Start the tour; missions tick themselves |

## 7. First day setup

### If you are starting from an empty vault

1. Install and enable Chartroom (Settings, Community plugins).
2. On the first run a welcome window explains what Chartroom does and what **Set up from my vault** will and will not touch. It has three buttons: **Set up from my vault**, **Open the Learn page** and **Skip for now**. Press **Set up from my vault**; with nothing to detect, tick **Create the starter notes** and Apply. This makes the Chartroom folder and the `Home`, `Capture`, `Tasks` and other page notes. (**Open the Learn page** also creates Chartroom's own page notes first if they are missing, then opens Learn. Your notes are not touched. If you skip, a quiet Set up row stays on Home.)
3. Open `Chartroom Hub/Home` (Reading view, Cmd/Ctrl+E, if you see a code block).
4. Check that `Ready.md` and `Inbox.md` exist in the vault root (the starter notes create them if missing). Add one task and one inbox line.
5. Create two or three notes with `categories` only (section 4). Add `status` to one of them and open **Library** to see the board.
6. Open `Chartroom Hub/Learn` and take the two-minute tour.
7. Optional: add an API key under Settings, Chartroom, Assistant connection. Skip it if you do not want the Assistant.

### If you are bringing an existing vault

1. Back up the vault. **Read-only mode is on by default**, so Chartroom never edits an existing note and only writes its own files until you turn it off in **Settings, Chartroom** (needed to drag cards, tick tasks or log on the Life page).
2. Press **Detect settings from my vault** (Basic, Essentials; also a command). It looks at your notes and proposes: statuses and their order, finished statuses, work folder, work type property, reading folder, read-later tag, weekly tag, meeting words, people folder, capture types and categories to ignore. Tick what you want and Apply. Your own choices are never overwritten.
3. Check **Statuses, in order** (Customize, Your vault). This sets the board columns.
4. Map your own words to Chartroom's:
   - If you call a rating `score` or `stars`, nothing to do. If you call it `my_rating`, it will show as `x:my_rating` but not feed Stats. Rename the property or use one of the names in section 3.
   - Set **Work folder** and **Work type property** if you have a job folder.
   - Set **People folder** or **People type** if your people notes do not use `People` or `Person`.
   - Set **Reading folder** and **Read-later tag** if you save articles.
   - Add **Hide these folders** for anything noisy (Templates and Attachments are hidden by default; the Chartroom folder always is).
5. Run **Create starter notes** to make the page notes. It only creates what is missing and never overwrites.
6. Do not rewrite your properties first. Let the pages work on what you have, then fix the properties that matter, one kind of note at a time.

## 8. The Chartroom folder

The default folder name is `Chartroom Hub`, and the demo vault uses the same. You can change it under Settings, Advanced, Where things live.

| File | What it is | Edit by hand? |
| --- | --- | --- |
| `Home.md`, `Capture.md`, `Tasks.md`, `Library.md`, `People.md`, and the other page notes | A code block that draws a page | You may move or rename them; do not edit the code block. If one goes missing, run **Create starter notes** |
| `Habits.md` | Habits, routines and their log | Yes. Plain lines (section 5.6) |
| `Workouts.md` | Saved workouts | Yes (section 5.5) |
| `Outcomes.md` | Weekly outcomes, one section per week | Yes, and past weeks stay there as the archive |
| `Finished.md` | A log of what you finished | Yes |
| `Lessons.md` | Lessons you saved | Yes |
| `Reading log.md` | Takeaways when you mark something read | Yes |
| `Foods.md`, `Exercises.md` | Foods and exercises the Life page has learned | Yes. A line you fix by hand wins over an estimate |
| `Pending.md` | Life lines saved for later | Yes: delete a line to drop it |
| `Assistant/` | Assistant modules (each is a note: trigger, what it reads, what it may write) | Yes. This is how you change the Assistant |
| `Bases/` | `.base` files for the board, work, calendar | Yes, they are ordinary Obsidian Bases |

Outside the folder, Chartroom owns `Inbox.md`, `Ready.md` and `Inbox Archive.md` in the vault root (set in Settings). Edit them freely. Letters, decisions and footprints go to `Letters/`, `Decisions/` and `Footprints/`.

Plugin settings, snoozes, cards, your reading marks and the layout of Home live in the plugin's `data.json` (inside `.obsidian/plugins`). Do not edit it by hand.

## 9. Tags

**Chartroom does not manage tags and never edits them.** The note-model properties are `categories`, `type` and `topics`; the demo rulebook says plainly "tags are not part of this system".

What it does with tags:

- It reads two of them if you tell it to: the **read-later tag** (Reading) and the **weekly list tag** (Work). Detection fills them in.
- A `#tag` on a task line is a label for that task. It picks the queue section and counts toward a weekly outcome.
- When the capture box or the Assistant creates notes or proposes properties, tags are never written.
- One exception to know about: the starter notes **Create starter notes** makes (`Ready.md`, `Inbox.md`) carry a `tags` property of their own (`tasks`, `inbox`). Those are Chartroom's files; it does not touch tags in any of yours.

## 10. Common mistakes

| Mistake | Fix |
| --- | --- |
| `categories: [[Plans]]` without quotes | Write `"[[Plans]]"`, or use the Properties panel |
| The same value in `type` and `topics` | Put it in one property only (section 2) |
| `Plans` in one note and `Plan` in another | Pick one spelling and keep it. Each spelling is a separate value in filters and on the board |
| A status that is not in **Statuses, in order** | It gets no board column. Add it, or press Detect |
| A date like `5 Nov` or `next week` in `due`, `last`, `lookback` | Use `YYYY-MM-DD` |
| `rating: 9/10` | `rating: 9`. The number at the start is read |
| `cadence: monthly` | `cadence: 30`. It must be days |
| Editing the `> ... ^t-food` total line in a Daily note | It is rewritten. Edit the entries under it |
| Editing the code block in a page note | Put your text above or below it |
| Dragging a card and nothing happens | Read-only mode is on (it is the default). Turn it off in Settings, Chartroom |
| Expecting `url` to do something | Not read by Chartroom (section 3) |
| Putting every note in `categories: Notes` | Chartroom can treat a category used by most notes as an umbrella; list it under **Ignore these categories** |

## 11. FAQ

**My note does not show up.**
Check, in this order: (1) It is a `.md` file. (2) It is not in a hidden folder: `Templates`, `Attachments`, the Chartroom folder, and anything under **Hide these folders**. (3) It is not a practice note from Learn (these are hidden outside Learn). (4) For the board it needs a `status` that is in your status list. (5) For a lens, check the property spelling. (6) Wait a second, or switch pages: the view refreshes about a second after a change.

**Why do I see a code block instead of the page?**
The page notes hold a `chartroom` code block that draws the page. You are in Source or Live Preview. Press Cmd/Ctrl+E to switch to Reading view. If it still shows code, check the plugin is enabled.

**Can I rename the folders?**
Yes. Chartroom finds your notes by property, not by folder. A few settings do use folders: Work folder, Reading folder, People folder, the Chartroom folder, and the Daily notes folder. If you rename one of these in Obsidian, update the matching setting. The categories, types and topics you wrote do not depend on folders at all.

**Does it need an API key?**
No. Every page works without one. A key is only for the Assistant, the AI buttons on pages, and Life lines that built-in rules cannot read. It supports Anthropic, OpenAI and Gemini keys. There is no account and no telemetry; nothing leaves your vault before you add a key.

**Will it change my notes?**
Not without you. Moving a card, ticking a box or approving a card edits one note, with an Undo. Read-only mode blocks even that. Bulk changes do not exist.

**Do I have to use these 12 categories?**
No. They are one person's system. Chartroom reads whatever you write.

**What is the difference between Ready.md and Inbox.md?**
Inbox is the pile of things you have not decided about. Ready is the short list of tasks you have decided to do. Needs sorting moves lines from one to the other.

**Where did my Home sections go?**
Press **Customize** on Home. Sections can be shown, hidden, moved and folded, and presets reset the layout.

**It is slow or looks stale.**
The search index rebuilds when a note's modified time changes. Switch pages or reload the plugin once.

## 12. Where to go next

- `START HERE` in the demo vault: six things to try on Home.
- `Chartroom Hub/Learn`: missions that tick themselves as you use the real buttons.
- `docs/USER-GUIDE.md`: a short tour of every page.
