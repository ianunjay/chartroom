---
categories:
  - "[[Knowledge]]"
type:
  - "[[Clippings]]"
topics:
  - "[[SQL]]"
status:
  - "[[Complete]]"
source: "https://example.com/window-functions-without-the-fear"
url: "https://example.com/window-functions-without-the-fear"
author: "Priyam Vale"
published: 2026-06-04
tags:
  - clippings
created: 2026-06-10T19:18:00
modified: 2026-06-10T19:18:00
---
> A window function does a calculation across a set of rows related to the current row, without collapsing them like GROUP BY does. Write OVER, then PARTITION BY to define the groups, then ORDER BY to define the order inside each group. ROW_NUMBER, RANK, SUM and LAG all work that way.

Why I saved it: SQL practice.

## My takeaway
partition is the group, order is the sequence, and I should stop reaching for self-joins.
