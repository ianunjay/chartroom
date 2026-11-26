---
categories:
  - "[[Knowledge]]"
type:
  - "[[Documentation]]"
topics:
  - "[[Obsidian]]"
  - "[[Productivity]]"
created: 2025-04-12T21:00:00
modified: 2026-11-14T09:00:00
---
This is the rulebook for this vault. Chartroom reads it live: the **Vault system** page is drawn from it, and the assistant follows it when it suggests properties. It is a normal note, so change it here and both follow. The short story of why the vault works this way is in [[How my Obsidian vault is organised]].

## The idea

| Property | Question it answers | Values | How many per note |
| --- | --- | --- | --- |
| `categories` | What kind of note is this? | A closed list of 12 | One |
| `type` | What specific form is it? | A closed list for each category | Zero or more |
| `topics` | What is it about? | Open and fine-grained | Any |

1. **A value lives in one property only.** If Lessons is a type, it is not also a topic.
2. **Values are wikilinks**, written like `"[[Meetings]]"`, so each value has a page of its own under `Categories/`. Those pages are optional: Chartroom reads the text of the value, and the pages only make the links clickable.
3. **Types are plural nouns** (`Meetings`, `Books`).
4. **A type can belong to more than one category.** Posts is Content here; Apps is Ideas or Projects.
5. **Type is optional.** A quick thought needs only a category.
6. **Tags are not part of this system.**

## Categories

| Category | What it is | Example |
| --- | --- | --- |
| **Thoughts** | What I think or feel | A realization, an opinion, a lesson |
| **Ideas** | A seed of something I might make or do | An app idea |
| **Plans** | Things I intend to do | A to-do list, a wishlist, a habit list |
| **Journal** | Records of my days and feelings | A daily note, a letter, a decision |
| **Events** | Things that happened or are scheduled | A meeting, a trip, a restaurant visit |
| **Media** | Things made to be read or watched | A book, a movie |
| **Places** | Places I visit or link to | A restaurant, a city |
| **Food** | Things I eat, drink or cook | A dish, a recipe |
| **Knowledge** | What I am learning or keeping to learn from | A lesson, a clipping, documentation |
| **Content** | Things I make for other people | A post |
| **Projects** | Things I am building | An app, a website |
| **People** | People and organisations I link to | A friend, a company |

## Types, by category

| Category | Types |
| --- | --- |
| Thoughts | Evergreen, Lessons, *Questions* |
| Ideas | Apps, Websites, *Stories*, *Reels*, *Jokes*, Trips |
| Plans | Tasks, *Wishlists*, Lists, Habits |
| Journal | Daily Notes, Letters, Recaps, Decisions |
| Events | Meetings, *Interviews*, Trips, Celebrations, Achievements, Visits |
| Media | Books, Movies, Shows |
| Places | Cities, Restaurants |
| Food | Dishes, Drinks, Desserts, Recipes, Ingredients |
| Knowledge | Learning, Documentation, *Prompts*, Clippings, Quotes, Evergreen |
| Content | Posts, *Stories*, *Reels*, *Jokes* |
| Projects | Apps, Websites, Plugins, Learning |
| People | Creators, Companies |

Types in *italics* are reserved: allowed, but no note uses them yet.

## Topics

Topics are the subject, as specific as you like. They are open: reuse an existing topic before inventing one. A topic never repeats a category or a type. Examples here: [[Productivity]], [[Writing]], [[Cooking]], [[Fitness]], [[Money]], [[SQL]], [[Product Management]].

## Which property does a new value go in?

1. It is a different kind of note, with its own template? **Category.** This should be rare.
2. It is a specific form of an existing kind? **Type.**
3. It is a subject? **Topic.**

## Worked examples

- **A restaurant visit.** Category Events, type Visits, `place` points at the restaurant, `foods` at the dishes, `rating` and `bill` say how it went. See [[Visit to Saltgrass Kitchen - 2026-11-10]].
- **A day in the vault.** Category Journal, type Daily Notes. Life writes its Gym, Money and Body lines into the same note. See [[2026-11-09]].
- **A meeting.** Category Events, type Meetings, `project` points at the project note. See [[1-1 with Dana - 2026-11-10]].
- **A lesson learned.** Category Thoughts, type Lessons, one idea per note. See Say the awkward thing early.

## Other properties I use

### Life of the note

| Property | Meaning |
| --- | --- |
| `status` | Where a working note is: Inbox, Backlog, Incubating, Work-In-Progress, Complete, Published |
| `priority` | Low, Medium or High |
| `project` | The project note this belongs to |
| `created` `modified` | When the note was made and last changed, written as `2026-11-12T21:30:00` |

### People and places

| Property | Meaning |
| --- | --- |
| `people` | The people involved, as links |
| `place` | The restaurant or place a visit or dish belongs to |
| `loc` | The city a place or trip is in |
| `org` | The company a person works for |
| `cadence` `last` `birthday` | How often I want to be in touch, when I last was, and their birthday (People page) |

### Ratings and costs

| Property | Meaning |
| --- | --- |
| `rating` | One number from 1 to 10 for how good it was |
| `taste_rating` `value_rating` | The same scale, split into taste and value for money |
| `bill` `price` | What it cost |
| `again?` | Would I go back (a checkbox) |

### Written by Life

| Property | Meaning |
| --- | --- |
| `workout` `weight` `spent` | A day's gym exercises, weigh-in and spending, copied from the lines in the Daily note. Safe to delete: the Life page rebuilds them |

## Rating system

- **9 to 10** - exceptional, I would plan a trip around it
- **7 to 8** - very good, I would go back
- **5 to 6** - fine, nothing to say about it
- **3 to 4** - disappointing
- **1 to 2** - I regret the money

## Where notes live

| Folder | What goes there |
| --- | --- |
| `References` | Things that exist outside me: people, places, books, dishes |
| `Clippings` | Things other people wrote that I saved |
| `Work` | Notes for my job |
| `Daily` | One note per day, including the Gym, Money and Body lines Life writes |
| `Decisions`, `Letters`, `Footprints` | What the Future me page reads |
| `Categories` | One page per category, type and status, so every property value is a link that opens |
| `Chartroom Hub` | Chartroom's own pages and files (habits, workouts, outcomes). It never holds your notes |
| Root | Anything I wrote |
