/* Hover explanations for the Phase 3 pages: Log, Decide, the monthly letter and Quotes. Buttons that need a specific sentence carry their own data-tip. */
TIPS.push(
  { sel: '.hub-nav a[data-page="decide"]', tip: 'Cannot choose? Dinner, a film or a book, picked by plain rules from your own logs. No AI.' },
  { sel: '.hub-ktiles', tip: 'One tile for each kind you log. The number is how many in the last 30 days; the bars are the last six months.' },
  { sel: '.hub-kbars i', tip: 'One month. Taller means more logged.' },
  { sel: '.hub-logform', tip: 'Built from the kind\'s properties. Values you used before are offered as chips.' },
  { sel: '.hub-rate', tip: 'Tap a number from 1 to 10. Tap it again to clear it.' }, { sel: '.hub-lwhy', tip: 'You gave an extreme rating. One line of why helps future you trust the number.' },
  { sel: '.hub-fmprev', tip: 'The note exactly as it will be saved, updating as you type. Nothing is hidden.' }, { sel: '.hub-receipt', tip: 'The note you just saved, and where it is. Open it, write about it, or undo it.' },
  { sel: '.hub-setrow .hub-cb', tip: 'Show or hide this kind on the Log tab' }, { sel: '.hub-roles select', tip: 'Which of your properties holds this. Log and Decide both use it.' },
  { sel: '.hub-hero2 .hub-mring', tip: 'Match score out of 100, from the rating and the time since you last logged it' },
  { sel: '.hub-pool', tip: 'Every note of this type. Filled dots qualify; dashed ones are out. Hover a dot for the reason.' }, { sel: '.hub-dot', tip: 'A note in the pool. Click to open it.' },
  { sel: '.hub-rulerow input', tip: 'Drag to change the rule. The pick updates when you let go.' },
  { sel: '.hub-rank', tip: 'One of the three best matches and its score' },
  { sel: '.hub-mltext', tip: 'The letter, written by rules from your logs. Edit it freely; nothing is saved until you press Save as new note.' },
  { sel: '.hub-qcard', tip: 'A quote from one of your notes. The note itself is never changed.' }, { sel: '.hub-qwho', tip: 'The author in the [!quote] callout' },
  { sel: '.hub-qfilter .hub-lens', tip: 'Show only quotes by this author' }, { sel: '.hub-qex', tip: 'An example you can copy' }
);
