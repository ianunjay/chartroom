---
categories:
  - "[[Knowledge]]"
type:
  - "[[Learning]]"
topics:
  - "[[SQL]]"
created: 2025-01-18T20:00:00
modified: 2025-02-02T21:00:00
---
## What I learned
A table is rows and columns. SQL asks questions of tables. I use [[Kenji Arai]]'s sample sales table for practice.

```sql
SELECT customer, amount
FROM orders
WHERE amount > 100
ORDER BY amount DESC;
```

- SELECT picks columns, FROM picks the table.
- WHERE filters rows before anything else happens.
- ORDER BY is the last step.

Next: Lesson 2 - Joins.

- [x] Finish chapter 1 exercises ✅ 2025-01-25
