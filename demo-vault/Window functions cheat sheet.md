---
categories:
  - "[[Knowledge]]"
type:
  - "[[Learning]]"
topics:
  - "[[SQL]]"
created: 2026-06-12T21:00:00
modified: 2026-10-30T22:00:00
---
Based on the clipping [[Window functions without the fear]].

```sql
SELECT customer,
       order_date,
       amount,
       SUM(amount) OVER (PARTITION BY customer ORDER BY order_date) AS running_total,
       ROW_NUMBER() OVER (PARTITION BY customer ORDER BY order_date DESC) AS rn,
       LAG(amount) OVER (PARTITION BY customer ORDER BY order_date) AS prev_amount
FROM orders;
```

- `ROW_NUMBER` for "latest per customer" (filter rn = 1).
- `LAG` / `LEAD` to compare with the previous or next row.
- Running totals need ORDER BY inside OVER.
