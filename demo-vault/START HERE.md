---
categories:
  - "[[Knowledge]]"
type:
  - "[[Documentation]]"
topics:
  - "[[Obsidian]]"
created: 2026-11-14T09:00:00
modified: 2026-11-14T09:00:00
---
# Start here

This is a demo vault for **Chartroom**, a dashboard plugin for Obsidian. Everything in it is invented: Jules Marlowe, a product manager in Port Alder who writes a lot, lifts three times a week and keeps a messy, honest vault. No person, company or place is real. Poke at it, break it, delete things. You can always download it again.

> [!tip] New to writing notes this way?
> Read **[[Vault Guide - How to write your notes for Chartroom]]** first. It explains categories, type, topics and every property Chartroom reads, with an example from this vault for each one.

## 1. Open it (one minute)

1. In Obsidian choose **Open folder as vault** and pick this folder.
2. Turn on community plugins when asked. Chartroom is already installed inside the vault.
3. Open **Chartroom Hub/Home** (the first star in the bookmarks, top of the sidebar). If you see a code block, switch to Reading view with Cmd/Ctrl+E.

The vault's "today" is 2026-11-14 (a Saturday). Chartroom uses your real clock, so some things look older than they are. [Move the dates to this week](#keeping-the-dates-fresh) if you like.

## 2. Six things to try on Home

Home starts with the calm **Starter** layout. On screen are: **Next best step**, **Start here** (three small first steps; it goes away once done), **Needs you today**, **Needs sorting**, **Calendar** and **Learn**. Try these in order.

1. **Look at "Next best step" and "Needs you today".** Next best step suggests one thing to do. Needs you today ranks people, routines, the inbox and your next task, using the queue note [[Ready]] and the dates in your notes. Do one, or press Not today.
2. **Capture something.** Type `/task Order seed trays due:fri ~15m` in the capture bar. A line under the box tells you what Enter will do before you press it.
3. **Sort the inbox.** Each line from [[Inbox]] can become a task, a note or an archive entry, with Undo.
4. **Open the calendar.** Click a day. Dated tasks, meetings and visits are all there.
5. **Log a workout.** Go to **Life, Gym**, pick *Push day*, press Log. The numbers are filled in from last time. Then look at History, Muscles and Records.
6. **Press Learn.** The short tour ticks itself off as you try things.

Want more on Home? **Edit layout** adds every other section (outcomes, people, habits, quote of the day).

## 3. Where each feature lives

| Feature | Where to find it | What feeds it |
| --- | --- | --- |
| Next best step, Needs you today, queue | Home, **Tasks** | [[Ready]], `- [ ]` lines in any note |
| Capture and sorting | Home bar, **Capture** | [[Inbox]], [[Inbox Archive]] |
| Board, Views, Calendar, Work | **Library** | `status`, `categories`, `type`, `date`, the `Work` folder |
| Gym, History, Muscles, Records | **Life, Gym** | Lines in the Daily notes, `Chartroom Hub/Workouts`, `Chartroom Hub/Exercises` |
| Money, Weight, Reminders, Lists, Where things are | **Life** | Daily notes, [[Reminders]], [[Groceries]], [[Where things are]] |
| Habits and upkeep (haircut, dentist) | **Life, Habits / Upkeep** | `Chartroom Hub/Habits` |
| People and keeping in touch | **People** | Notes in `References` with `cadence`, `last`, `birthday` |
| Restaurants, dishes, ratings, Choose for me | **Capture, Log**, **Decide**, Review, Stats | Visits, dishes and `rating` properties |
| Old notes brought back, unlinked mentions | **Garden** | Every note |
| Letters, decisions, lessons | **Future me** | `Letters`, `Decisions`, `Chartroom Hub/Lessons` |
| Weekly summary, guided review, stats | **Review** | Everything above |
| Search | **Search** | Try `type:Meetings` or `status:Inbox` |
| Asking questions, tidying properties | **Assistant** | Needs your own API key. It only proposes changes |
| How notes are labelled | **Vault system** | [[Vault System - Categories, Types and Topics]] |

## 4. A note on the Gym, Money and Body lines

Open any Daily note from the last eight weeks, for example [[2026-11-09]], and scroll down. The Gym, Money and Body sections are plain lines such as `- 18:05 · Bench press · 8@60, 7@60, 6@60 [sets:: 3] ...`. The Life page writes and reads them; you can edit them by hand. [[How my Obsidian vault is organised]] explains the folders and the labels.

## 5. Good to know

- The pages under `Categories/` (one per category, type and status) are optional. Chartroom reads the text of the value, for example `"[[Plans]]"`; the pages only make the links clickable. You do not need to create one for a new value.
- Chartroom reads your notes. It changes one only when you click something (a drag, a tick, an approved suggestion), and almost every change has Undo. **Settings, Chartroom, Read-only mode** locks even that.
- The Assistant and voice features are off until you add a key under **Settings, Chartroom, Assistant connection**. Nothing leaves the vault before that.
- Chartroom has been tested in a simulated Obsidian and on a small number of devices, not widely. If something looks broken, please say so.

## Keeping the dates fresh

The notes were written as if today were 2026-11-14. To move every date forward by whole weeks (so Mondays stay Mondays), close Obsidian and run this in the vault folder:

```
python3 refresh-dates.py --dry-run   # says what it would do
python3 refresh-dates.py             # does it
```

It shifts dates in note text, properties, file names, links and Chartroom's own data. Run it again later to catch up again. Skip it and everything still works, it just looks a few weeks old.
