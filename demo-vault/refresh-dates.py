#!/usr/bin/env python3
"""Move every date in this demo vault forward so it feels current.

The vault was written as if today were Saturday 2026-11-14. Chartroom uses your real
clock, so open the vault, close Obsidian, then run:

    python3 refresh-dates.py            # shift by whole weeks to the latest same weekday
    python3 refresh-dates.py --exact    # shift by the exact number of days (weekdays move)
    python3 refresh-dates.py --dry-run  # only say what would happen

Every date written as YYYY-MM-DD is shifted by the same number of days, in note text,
properties, file names, links, Base files and Chartroom's own data file, so links and file
names stay consistent. Whole weeks are the default so Mondays stay Mondays (weekly outcomes
and weekly lists depend on that). Run it again later and it shifts from where it is now.
A marker file (.demo-anchor) remembers the vault's current "today".
"""

import datetime as dt
import os
import re
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
MARK = os.path.join(ROOT, ".demo-anchor")
DATE = re.compile(r"(?<![\d-])(20\d\d)-(\d\d)-(\d\d)(?![\d-])")
TEXT_EXT = (".md", ".base", ".json", ".canvas")


def shift_text(text, n):
    def rep(m):
        try:
            d = dt.date(int(m[1]), int(m[2]), int(m[3])) + dt.timedelta(days=n)
        except ValueError:
            return m[0]
        return d.isoformat()

    return DATE.sub(rep, text)


def main():
    args = sys.argv[1:]
    exact, dry = "--exact" in args, "--dry-run" in args
    anchor = dt.date(2026, 11, 14)
    if os.path.exists(MARK):
        with open(MARK, encoding="utf-8") as f:
            anchor = dt.date.fromisoformat(f.read().strip())
    today = dt.date.today()
    for a in args:
        if a.startswith("--today="):
            today = dt.date.fromisoformat(a[8:])  # for testing
    n = (today - anchor).days
    if not exact:
        n = (n // 7) * 7
    if n == 0:
        print(
            f"Nothing to do: the vault is already as current as it can be (anchor {anchor})."
        )
        return
    print(
        f'Shifting {n} days: vault "today" goes from {anchor} to {anchor + dt.timedelta(days=n)}.'
    )
    if dry:
        return
    files = []
    for base, dirs, names in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d != ".git"]
        for nm in names:
            if nm.endswith(TEXT_EXT):
                files.append(os.path.join(base, nm))
    for p in files:
        with open(p, encoding="utf-8") as f:
            t = f.read()
        t2 = shift_text(t, n)
        if t2 != t:
            with open(p, "w", encoding="utf-8") as f:
                f.write(t2)
    # rename files and folders whose names carry a date (deepest first)
    # Two phases (to temporary names first) so two dated notes never overwrite each other,
    # for example Daily/2026-09-25.md moving onto the name of Daily/2026-10-02.md.
    for base, dirs, names in os.walk(ROOT, topdown=False):
        moves = [(nm, shift_text(nm, n)) for nm in names + dirs]
        moves = [(a, b) for a, b in moves if a != b]
        for i, (a, _b) in enumerate(moves):
            os.rename(os.path.join(base, a), os.path.join(base, f".moving-{i}"))
        for i, (_a, b) in enumerate(moves):
            os.rename(os.path.join(base, f".moving-{i}"), os.path.join(base, b))
    # file times follow the note's `modified` property, so file-date fallbacks agree
    for base, _dirs, names in os.walk(ROOT):
        for nm in names:
            if not nm.endswith(".md"):
                continue
            p = os.path.join(base, nm)
            with open(p, encoding="utf-8") as f:
                head = f.read(2000)
            m = re.search(
                r"^modified:\s*(\d{4}-\d\d-\d\d)(?:T(\d\d):(\d\d))?", head, re.MULTILINE
            )
            if m:
                t = dt.datetime.fromisoformat(
                    f"{m[1]}T{m[2] or '12'}:{m[3] or '00'}"
                ).timestamp()
                os.utime(p, (t, t))
    with open(MARK, "w", encoding="utf-8") as f:
        f.write((anchor + dt.timedelta(days=n)).isoformat())
    print("Done. Open the vault in Obsidian again.")


if __name__ == "__main__":
    main()
