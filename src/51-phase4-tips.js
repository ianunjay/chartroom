/* Hover explanations for Phase 4: Views kind chips, At a glance, the node page, Columns from, and the new Stats widgets. Elements that need a specific sentence carry their own data-tip. */
TIPS.push(
  { sel: '.hub-kindchips .hub-lens', tip: 'Show only this kind of note. It sets the Type filter, so you can see and clear it under Filter.' },
  { sel: '.hub-glt .hub-tile', tip: 'A summary of the notes that match the filter. Read from your notes; nothing is written.' },
  { sel: '.hub-ribbon', tip: 'The last twelve months, a row for each kind of note, a dot for each note. Bigger dots are rated higher.' },
  { sel: '.hub-nodepage .hub-nback', tip: 'Go back to where you were' },
  { sel: '.hub-nkv .k', tip: 'A property of this note, shown by what kind of value it is. Click a chip to see every note with that value.' },
  { sel: '.hub-nrow .hub-wl', tip: 'Open this note\'s page' },
  { sel: '.hub-nodepage .hub-seg button', has: 'list', tip: 'Linked notes as a list' }, { sel: '.hub-nodepage .hub-seg button', has: 'board', tip: 'Linked notes as columns, one for each group' },
  { sel: '.hub-xctl .hub-seg button', has: 'count', tip: 'Count how many notes you logged' }, { sel: '.hub-xctl .hub-seg button', has: 'rating', tip: 'Average of your rating property' }, { sel: '.hub-xctl .hub-seg button', has: 'spend', tip: 'Add up your cost property' },
  { sel: '.hub-xsel .hub-seg button', has: 'mo', tip: 'How many months to look at, ending this month' },
  { sel: '.hub-lg', tip: 'A colour in the chart. Hover a bar for its value.' },
  { sel: '.hub-rsort', tip: 'Sort the table by this column. Click again to reverse.' }
);
