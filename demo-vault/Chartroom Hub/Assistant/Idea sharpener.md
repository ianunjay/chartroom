---
type: assistant-module
trigger: /sharpen
run: Pick one idea and sharpen it
reads:
  - status:Incubating
  - search
writes: []
approval: read only
model: strong
---
Take one idea from the notes with the third status. If the user names one, use that.

Ask the 3 questions that decide whether it is worth building. Then name the smallest next step that takes under an hour.

Be direct. If the idea is not worth pursuing, say so and say why.
