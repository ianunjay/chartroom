# Chartroom

A dashboard for your Obsidian vault. Chartroom reads the notes you already have, using their properties, folders and dates, and shows them as a board, a calendar, a to-do list, a place to log your day and a way to look back. It has no database, no account and no telemetry. An optional assistant (your own API key) can propose changes, and you approve every one.

It never makes bulk changes. The only edits to existing notes are single ones you ask for (dragging a card, ticking a box, approving a rename or an assistant proposal), each with an Undo, and **read-only mode**, which is on by default, turns even those off until you are ready.

![Your day on one page](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/01-home.png)

![Capture in one line](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/02-capture.png)

![A board from your own properties](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/03-library-board.png)

![An assistant that proposes, you approve](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/12-assistant.png)

<details>
<summary>More screenshots</summary>

![Tasks from your notes](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/05-tasks.png)

![Library views and filters](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/04-library-views.png)

![Keep in touch with people](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/06-people.png)

![Habits and upkeep](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/07-life-habits.png)

![Calendar](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/15-calendar.png)

![Look back: stats and weekly review](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/10-review-stats.png)

![Garden: quotes and old notes](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/11-garden.png)

![Gym log (experimental)](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/08-life-gym.png)

![Money (experimental)](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/09-life-money.png)

![Dark mode](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/13-home-dark.png)

![On your phone](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/showcase/14-home-phone.png)

</details>

*The screenshots show the invented demo vault. Money, Gym and Weight are experimental.*

> **Version 1.0.1.** **Back up your vault before you first enable it**, and consider trying the included `demo-vault/` first. Please report problems in the repository's issue tracker.

## Install

**From the community plugins list** (once published): Settings, Community plugins, Browse, search for "Chartroom", Install, Enable.

**Manually:** download `main.js`, `manifest.json` and `styles.css` from the latest release into `<your vault>/.obsidian/plugins/chartroom/` (the folder name must be `chartroom`), then enable it under Community plugins.

Requires Obsidian 1.11.4 or newer (needed for secret storage). Works on desktop and mobile; the phone layout is newer and less tested than desktop.

**Optional extras.** Chartroom works on its own. These Obsidian plugins are not required, but they make some parts nicer:

- **Daily notes** (core plugin, or the Periodic Notes community plugin). Turn it on and set your folder and format. The Life page logs your day into today's daily note, so it needs to know where your daily notes live. Without it, Chartroom uses `Daily/YYYY-MM-DD.md`.
- **Calendar Bases** (community plugin). If you already use it, Home shows it as the calendar. Without it, Chartroom draws its own calendar from your dates and due dates.
- **Templates** (core plugin). Set a templates folder and Chartroom offers those templates when you start a new note.
- **Bases** (core plugin). Chartroom's starter notes include a few `.base` files, such as a board of notes by status. Turn Bases on to open them as Obsidian's own tables and boards; with it off they just do not render.

## Your first ten minutes

The quickest way in is the demo vault: a made-up vault of 279 notes that already has data for every page.

1. Download or clone this repository and, in Obsidian, choose **Open folder as vault** on the `demo-vault` folder. Turn on community plugins; Chartroom is already inside it, with read-only mode already off so ticking and dragging work.
2. Open `START HERE`, then `Chartroom Hub/Home`. START HERE lists six things to try, such as ticking a task, capturing a line and logging a workout.
3. Press **Detect settings from my vault** (Settings, Chartroom). See what it finds in [`docs/DEMO-VAULT.md`](docs/DEMO-VAULT.md).
4. Open the note `Vault Guide - How to write your notes for Chartroom` to see which properties make notes show up where.

**On your own vault instead**

1. Enable Chartroom. A welcome window appears: press **Set up from my vault**, leave **Create the starter notes** ticked and press **Apply**. (You can run **Create starter notes** from the command palette at any time.) It adds a `Chartroom Hub` folder of page notes, only the ones that are missing, and changes none of your own notes.
2. Run the command **Open home page**. Each Chartroom page is a note that holds a small code block; if you see the code instead of the page, press Cmd/Ctrl+E to switch to Reading view.
3. Chartroom already fills in every setting you have not set yourself by looking at your vault (your statuses, folders and tags), and checks again each time it loads. **Detect settings from my vault** (Settings, Chartroom, or the command palette) shows what it found. Your own choices are shown too and left unticked; tick one if you want the detected value instead.
4. Open **Learn** for a two-minute tour and missions that tick themselves off.
5. Chartroom starts in **read-only mode**, so it will not edit your notes while you look around. When you want to tick tasks, drag cards or log things, press **Turn off** in the note at the top of Home (or Settings, Chartroom, Read-only mode).
6. If a page looks empty, it is usually missing a property to read, such as a status for the board or a date for the calendar. The page says which one, and [`docs/VAULT-GUIDE.md`](docs/VAULT-GUIDE.md) shows how to add it.

Optional: add an API key under **Assistant, Connection** to turn on the assistant.

<details>
<summary>Show pictures of these steps</summary>

![Step 1: create the starter notes](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/setup/01-create-starter-notes.png)

![Step 2: open the home page](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/setup/02-open-home.png)

![Step 3: detect settings from my vault](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/setup/03-detect-settings.png)

![Step 4: the Learn tour](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/setup/04-learn-tour.png)

![Step 5: read-only mode and the Turn off button](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/setup/05-read-only-mode.png)

![Step 6: when a page looks empty](https://raw.githubusercontent.com/ianunjay/chartroom/main/assets/setup/06-empty-page.png)

</details>

Where to read more:

- [`docs/VAULT-GUIDE.md`](docs/VAULT-GUIDE.md): how to write notes so the pages fill up (categories, type, topics, status, dates, tasks).
- [`docs/DEMO-VAULT.md`](docs/DEMO-VAULT.md): opening the demo vault, what each demo note shows, refreshing its dates.
- [`docs/USER-GUIDE.md`](docs/USER-GUIDE.md): a short tour of every page.
- [`CHANGELOG.md`](CHANGELOG.md): what changed in each version.

## What you get

- **Home** with the next best step, what needs you today, the inbox, a calendar and weekly outcomes. A new install starts with a calm Starter layout; **Edit layout** adds more.
- **Capture** in one box: `Order seeds ~15m !low @fri`, `/task`, `/movie`, `/book`, `@person`, `due:` dates, with a preview of the exact line before it is written.
- **Library**: a board with columns from any property, views, a calendar, and a work folder page. **Tasks** from every note, filtered, sorted and grouped by any property.
- **Write, Garden and Review**: freewrite, distill a selection into a note, bring old notes back on purpose, a five-step weekly review.
- **Life and People**: habits and upkeep as lines in one note, logs (reminders, lists, where things are), keeping in touch. The **Money, Gym and Weight** tabs are **experimental** in this release: they work, but they are newer and may change.
- **Weave and Search**: where notes name each other without a link, and typo-tolerant ranked search.
- **Vault system**: how your notes are labelled, and which of your properties Chartroom found.
- **Assistant** (optional, bring your own key): proposes properties, tasks, notes and reminders as approve cards. It never edits by itself.

## Words you will see

Chartroom uses a few words of its own. The same list is on the **Learn** page inside the plugin.

| Word | What it means |
| --- | --- |
| **Capture** | Type a thought or a task in one box. The line under it shows what Enter will do before you press it. |
| **Needs sorting** | New captures waiting for you to decide: a task, a note or the archive. |
| **Queue** | Your task list, kept in an ordinary note called `Ready`. Tasks from every note also appear on the **Tasks** page. |
| **Next best step** | The one thing Home suggests you do next. |
| **Needs you today** | A short ranked list of people to see, routines due, the inbox and your next task. |
| **Starter layout / Edit layout** | A new install shows a calm Home. **Edit layout** adds the other sections. |
| **Library** | Your notes laid out as a board, views, a calendar and a work page. |
| **Lens** | A saved way of picking notes, such as everything in a folder or with a status. **Views** shows a lens as a board, table or list. |
| **Garden** | Where old notes and ideas come back a few at a time. Answer *Still true*, *Revise* or *Retire* for each. |
| **Weave** | Notes that mention each other by name without a link between them, so you can connect them. |
| **Digest / Mark read** | **Digest** turns a clipping into a new note linked to it. **Mark read** asks for one takeaway and adds it to your reading log. |
| **Distill selection** | On the Write page, turns the text you selected into a new note titled as one idea, linked to where it came from. |
| **Park it** | Stop a task halfway and keep the very next step, so it is easy to restart. |
| **Weekly outcomes** | Up to three things that matter this week. Tag a task with the same tag and the bar fills as you tick them. |
| **Routines** | Habits and upkeep that come round again, such as a haircut every 45 days. |
| **Footprints** | Small notes Chartroom saves when you close the day: what you wrote, finished and logged. |
| **Future me** | Letters, decisions and a line for each month, written for the person you will be. |
| **Brag sheet** | A list of what you got done over a period, built from your finished work. |
| **Approve card** | A change the assistant proposes. Nothing is written until you approve it, and each one has Undo. |
| **Read-only mode** | On by default. Chartroom writes only its own files until you turn it off. |

## A week with Chartroom (invented examples)

These use the sample notes in [`demo-vault/`](demo-vault).

**Monday: decide what matters.** On Home, under *This week's outcomes*, type up to three outcomes. Each gets a tag such as `#filter-sheet`. Put that tag on any task in `Ready.md` and the bar fills as you tick them.

**Every day: capture, then do.** Type `Order seeds ~15m !low @fri`, or `call Sam tomorrow`, on Capture and it becomes a task; the row under the box shows how it was understood. On Home, *Up next* (add it in Edit layout) picks one task that fits the minutes and energy you have. Start a timer or a pomodoro, and if you must stop halfway, *Park it* with the very next step.

**When you read:** open a clipping and press **Digest**. Chartroom creates a new note linked to the clipping with three sentences to fill in. When you finish, **Mark read** asks for one takeaway and appends it to `Reading log`.

**When you write:** open the Write page and type in the **Freewrite** box. Select the sentence that holds the idea and press **Distill selection** (next to Save as a new note and Clear). In any other note, select text and run the command **Distill the selection into a new note**; add one sentence of your own so the note is yours, not only a quote. You get a new note titled as a claim ("Small tools beat big plans"), with a quote and a link back.

**A few minutes a day in the Garden:** open *Old notes* and answer *Still true*, *Revise* or *Retire* for a few old notes.

**End of day:** *Close the day* asks what finished, what tomorrow starts with (written to your queue) and one line for the record. Undo removes both the note and the task.

**Friday: Review, Guided review.** Clear the inbox, set outcomes (on Friday to Sunday they are saved for next week), triage tasks, revisit a note, write three sentences. One new note is saved. Stats then show whether the habits are holding.

## How it reads and writes your notes

| Chartroom | Your note |
| --- | --- |
| Category | the first `categories` value |
| Status | `status`, shown as board columns in the order you set |
| Type, Topics, Org, People | `type`, `topics`, `org`, `people` |
| Created, Modified | `created`, `modified`, or file dates |
| Any other property | available in every filter, sort and group menu, including on Tasks |

Chartroom never makes bulk changes. It changes an existing note only when you act on that one note: dragging a card, choosing a status, ticking a box, approving one rename, or approving an assistant proposal, always with an Undo. It writes through Obsidian's own file and property APIs. Read-only mode is **on by default**, so a new install never edits an existing note: it writes only its own files (the queue note, the inbox, the reading log) and brand-new notes it creates (a digest, a distilled note, a review). Revisit schedules and the content pipeline live in the plugin's own data, not in your notes. Habits are lines in `Chartroom Hub/Habits.md` and weekly outcomes are in `Chartroom Hub/Outcomes.md`; both are plain notes you can edit. Links are never inserted into your existing notes: Links and Connections copy the link for you to paste.

The inbox and the task queue are ordinary notes. Tasks look like this:

```
- [ ] Sketch the filter sheet [min:: 30] [energy:: med] [due:: 2026-11-02] #filter-sheet
	- Start: draw three boxes on paper
```

## Assistant

Choose a provider and add your own key. The key is stored in Obsidian's secret storage. It is not saved in your vault, not synced and not committed to git.

| Provider | Models listed (read from the provider's docs on 2026-10-31) |
| --- | --- |
| Anthropic | Claude Fable 5.1, Opus 5.5, Sonnet 5.5, Haiku 5.5 |
| OpenAI | GPT-6 Astra, GPT-6.1 Sol, GPT-6.1 Terra, GPT-6 Luna |
| Gemini | Gemini 4 Argon, Gemini 3.8 Flash, Gemini 3.5 Flash-Lite |

Model names change often. **Refresh from my account** asks your provider which models your key can use, and **Custom model ID** accepts any model not yet listed.

The **Assistant** page is a configuration window:

| Tab | What you set |
| --- | --- |
| Connection | Provider, key, model, a test button |
| What it can do | One switch per kind of change it may propose (tasks, notes, archive, status, properties), answer style, privacy, and a plain summary of the result |
| Page buttons | A master switch, then one switch per button (where it shows, and which module it uses) |
| Modules | The library of modules (notes in the `Assistant` folder), duplicate, edit or create one |
| Prompt notes | Your own prompts |

A **module** is a note with a prompt and a few properties: what it may read, what it may propose to change, and which model to use. Starter modules include inbox triage, weekly review, ask my vault, idea sharpener, classify notes, meeting prep and plan my day, plus those used by the buttons on each page. The assistant never writes on its own. It proposes a list of changes, you tick the ones you want, and you can undo them.

## Privacy and network use

- Chartroom has no telemetry, no ads, no account and no server of its own.
- **Your notes.** Chartroom lists the notes in your vault (names, properties, dates and text) on your device to build its pages. None of it leaves your device unless you use the assistant, and then only what the module you chose is allowed to read.
- **Clipboard.** Copy buttons (for example for a link, a summary or an error report) write to your clipboard when you press them. Chartroom never reads the clipboard.
- It connects to the internet only when you use the assistant, press **Refresh from my account**, or press **Test**. It then sends requests to the provider you chose: Anthropic (`api.anthropic.com`), OpenAI (`api.openai.com`) or Google (`generativelanguage.googleapis.com`).
- What is sent: your message, the module's prompt, and the notes the module is allowed to read. Check a module's `reads` property to see exactly what it sends. The estimate under the message box shows the size. In titles-only privacy mode, note text is left out, but inbox lines and task text are still sent, and the settings say so.
- Your API key is stored in Obsidian's secret storage and is sent only to the matching provider.
- **Voice.** Capture has an optional microphone button. In some builds it uses your device's built-in speech recognition (which your operating system or browser may process on its own servers), and when an assistant provider is set, a recording can be sent to that provider for transcription. Nothing is recorded until you press the button, and Obsidian will ask for microphone permission.
- Providers you add yourself (any OpenAI-style address) ask for confirmation the first time notes would be sent to that address. Local models (Ollama, LM Studio) keep everything on your machine.
- Notes are read from your vault and written back only when you act.
- Nothing is sent until you add a key (or a local address) and use an assistant feature yourself.

## Commands

Search, Open search page, Open assistant, Open connections for this note, Quick capture to inbox, Start a focus session on the next task, Start a pomodoro, **Distill the selection into a new note**, **Close the day**, **Start the guided weekly review**, **Move weekly outcomes into a note**, **Revisit a few old notes**, Start the tour, Open the Learn page, Detect settings from my vault, Open home page, Create starter notes.

## Limits

- Property filters match the values you tick (including "empty"); sorting compares dates and text. They combine with "and". For computed properties and complex logic, use Obsidian's own Bases.
- Drag and drop on the board needs a mouse. On a phone, use the note details dialog to change a status. Hover explanations are off on touch screens.
- Home's *Rediscover* section is off by default because Garden's Revisit does the same job on a schedule; turn it on in **Customize** if you like it.
- Habit tracking (words written, time read) is approximate and stays on your device. Turn it off in the settings.
- The assistant sends requests as a single reply, not a stream.
- Revisit schedules, retired notes and the content pipeline are stored in the plugin's data file, not in your notes. They travel with your vault only if you sync the `.obsidian` folder.
- Chartroom uses a few Obsidian internals that are not in the public API: it opens its settings tab, runs commands such as the quick switcher, and reads whether Calendar Bases is enabled. If one is unavailable the related button shows a notice instead of failing.

## Questions or issues?

Open an issue at [github.com/ianunjay/chartroom/issues](https://github.com/ianunjay/chartroom/issues). The bug report form asks for your Chartroom and Obsidian versions and your platform, which helps a lot. Please do not paste API keys or private notes.

To build Chartroom from source or send a change, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
