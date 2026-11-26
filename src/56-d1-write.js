/* ---------- Write page ----------
   More prompts that make you think (reflection, opinion, memory, product thinking, curiosity, relationships, what if), none about
   work. Prompts built from your own notes still come first, but notes from the work folder, work categories and open "?" lines are
   no longer offered. The 40 questions note drives a Question of the day: unanswered ones only, with progress, one at a time.
   The answer is written INTO that note (one edit you trigger, with Undo), so your answers stay in your own note. */
const D1_PROMPTS = [
  ['reflect', 'What is a small thing you do every day that you would be sad to lose?'], ['reflect', 'Which of your habits would a stranger find strange, and what does it say about you?'],
  ['reflect', 'What did you want badly at fifteen that you no longer care about? What replaced it?'], ['reflect', 'Write about a time you were wrong and it turned out better than being right.'],
  ['reflect', 'What are you pretending not to know right now?'], ['reflect', 'When did you last feel completely at ease? What was different about that day?'],
  ['reflect', 'What do you do when nobody is watching that you would not do otherwise?'], ['reflect', 'List five things you are tolerating. Which one could you stop tolerating this week?'],
  ['reflect', 'What is the kindest thing you have done for yourself recently? Was it enough?'], ['reflect', 'Describe the version of you that you are most embarrassed by. What did that person need?'],
  ['reflect', 'What do you say yes to out of habit, and what would a slower yes look like?'], ['reflect', 'What part of your day feels most like yours?'],
  ['reflect', 'Write down a fear you have never said aloud. Then write what it is protecting.'], ['reflect', 'What has stayed the same about you for ten years? What has changed the most?'],
  ['reflect', 'What would you do with a month where nothing was expected of you?'], ['reflect', 'Which compliment do you still remember word for word? Why that one?'],
  ['reflect', 'What are you waiting for permission to do, and who would you be asking?'], ['reflect', 'Describe your mood right now as weather, then explain the forecast.'],
  ['opinion', 'What is a popular opinion you disagree with? Make the strongest case for your side, then the strongest case against.'], ['opinion', 'What is overrated, and what is underrated? Pick one of each and defend them.'],
  ['opinion', 'Write the argument against something you love. Do not soften it.'], ['opinion', 'What rule do you think the world should have that it does not?'],
  ['opinion', 'Is it better to be good at many things or great at one? Argue the side you do not believe.'], ['opinion', 'What does "success" mean to you, in one sentence, and who gave you that definition?'],
  ['opinion', 'What is a harmless lie that you think is actually fine? Where is the line?'], ['opinion', 'Should people be forgiven quickly or earn it? Write where you land and where you fail your own rule.'],
  ['opinion', 'Pick a technology that changed daily life. Was the trade worth it?'], ['opinion', 'What makes a good friend? Write the three non-negotiables, then check them against your own behaviour.'],
  ['opinion', 'What is a thing everyone around you accepts that you quietly question?'], ['opinion', 'Is privacy dead, or just expensive? Take a side.'],
  ['opinion', 'What do you think about nostalgia: does it help you or trap you?'], ['opinion', 'Which is worth more, time or money? Describe the last time you chose, and whether you chose well.'],
  ['remember', 'Write about the last time you laughed until it hurt. Who was there and what set it off?'], ['remember', 'Describe your childhood home from the doorway: what do you see, hear and smell first?'],
  ['remember', 'What is the earliest memory you trust? What do you suspect you have added to it since?'], ['remember', 'Write about a day that seemed ordinary and turned out to matter.'],
  ['remember', 'Which teacher, relative or stranger said something that stayed? Write the sentence and the scene.'], ['remember', 'Describe a trip where something went wrong and it became the best part.'],
  ['remember', 'Write about a song and the exact moment it belongs to.'], ['remember', 'What was the first thing you ever bought with your own money? What did it mean?'],
  ['remember', 'Remember a time you were truly scared. What did your body do?'], ['remember', 'Write about a place that no longer exists, in the present tense.'],
  ['remember', 'What is a ritual from your family that you still keep, or deliberately dropped?'], ['remember', 'Describe the best meal of your life. Who cooked it, who ate it, what was said?'],
  ['remember', 'Write about a promise you made as a kid and whether you kept it.'], ['remember', 'What did you believe about adults when you were small that turned out wrong?'],
  ['product', 'Pick an app you open every day. Redesign its home screen for the person you are on your worst day.'], ['product', 'What is a tiny annoyance in your day that a good product could remove? Sketch the product in five lines.'],
  ['product', 'Take something you love using. What is the one decision its makers got right, and what would you have done instead?'], ['product', 'Imagine an app that does only one thing for you. What is the thing, and what must it never do?'],
  ['product', 'What would the opposite of a notification look like? Describe a product that gives you time back.'], ['product', 'Explain why you stopped using something you once loved. What was the moment it lost you?'],
  ['product', 'Design a product for your younger self. What problem were they facing, and what would they have paid for?'], ['product', 'What is a thing you own that works so well you never think about it? Why does it disappear?'],
  ['product', 'If you could remove one feature from the tools you use every day, which one, and what would improve?'], ['product', 'Pick a restaurant, shop or app that nails the experience. Write its three invisible rules.'],
  ['product', 'What would a notes app look like if it were built for forgetting instead of remembering?'], ['product', 'Describe a "first five minutes" for a product you wish existed. What does the user feel at minute one?'],
  ['product', 'What is a product you recommend to everyone? Write the recommendation as a one paragraph pitch, honest about its flaws.'], ['product', 'Take a habit you want and design the smallest product that would make it automatic.'],
  ['curiosity', 'What question have you been carrying around for years without looking up the answer? Why not look it up?'], ['curiosity', 'Pick something you use daily and have no idea how it works. Write what you guess, then find out.'],
  ['curiosity', 'What would you study for a year if grades and money did not matter?'], ['curiosity', 'Which word, idea or phrase have you heard lately and nodded along to without understanding? Write what you think it means.'],
  ['curiosity', 'If you could ask any one person a single question and get an honest answer, who and what?'], ['curiosity', 'What is something you were told is true that you have never checked?'],
  ['curiosity', 'Write ten questions about a topic you care about. Circle the one that scares you.'], ['curiosity', 'Where does your curiosity go when you are bored? Follow it for ten minutes and write down the trail.'],
  ['curiosity', 'What is a skill you think looks easy and is probably hard? Describe what you think the hard part is.'], ['curiosity', 'Which subject do you avoid because you assume you are bad at it? Where did that belief start?'],
  ['curiosity', 'What would you want to know about the next hundred years? Pick one thing and guess.'], ['curiosity', 'What is the strangest fact you know? Why has it stuck?'],
  ['relationships', 'Who do you owe a message to? Write the message, even if you do not send it.'], ['relationships', 'Write about someone who sees you more clearly than you see yourself.'],
  ['relationships', 'What do the people closest to you not know about what you are carrying?'], ['relationships', 'Describe the last argument you had. What did each of you actually want?'],
  ['relationships', 'Who made you feel small once? What would you say to them now, and is it for them or for you?'], ['relationships', 'What is the difference between the friends you have and the friends you want?'],
  ['relationships', 'Write about a friendship that faded. Was it nobody\'s fault, or yours?'], ['relationships', 'What is one thing you wish you had said to someone who is no longer around?'],
  ['relationships', 'How do you show love? How do you need it shown? Are they the same?'], ['relationships', 'Who in your life is easy to forget to thank? Write what you would thank them for.'],
  ['relationships', 'What do you do when you are hurt and do not want to say so?'], ['relationships', 'Describe the kind of listener you are, then the kind you wish you were.'],
  ['whatif', 'What if you woke up tomorrow with every small task already done? What would you do with the day?'], ['whatif', 'What if you could only keep five things you own? Which five and why?'],
  ['whatif', 'What if you had to live in another country for a year? Where, and what would you miss first?'], ['whatif', 'What if you could rewind one decision? Write what you would change and what you might lose.'],
  ['whatif', 'What if the internet disappeared for a month? Write your first week.'], ['whatif', 'What if you could speak to your future self for ten minutes? What do you ask?'],
  ['whatif', 'What if you could swap lives with someone for a day? Who, and what do you hope to learn?'], ['whatif', 'What if everything you wrote this year were published? What would you edit out, and what does that tell you?'],
  ['whatif', 'What if you were allowed to fail at something without anyone knowing? What would you try?'], ['whatif', 'What if money were not a factor in where you live? Describe your street.'],
  ['whatif', 'What if you started the year again knowing what you know now? What is the first thing you do differently?'], ['whatif', 'What if you were fearless for one day? Make a list of what you would do.'],
  ['imagine', 'Describe a room that makes you feel calm. Put in every detail.'], ['imagine', 'Write a short scene in which two strangers share an umbrella.'], ['imagine', 'Invent a holiday for your family or friends. What do people do, eat and say?'],
  ['imagine', 'Write a postcard from a place that does not exist yet.'], ['imagine', 'Describe a day in the life of an object you own, from its point of view.'],
  ['gratitude', 'Write about a person whose small act you have never properly thanked.'], ['gratitude', 'What is something that is easy for you that is hard for others, and when did you last appreciate it?'],
  ['gratitude', 'Name something you used to wish for that you now have. Does it feel the way you thought it would?'], ['decide', 'What is one thing you would do differently this week if you trusted yourself more?'],
  ['decide', 'Pick one thing you keep postponing. Write the smallest version you could do in ten minutes.'], ['decide', 'What would make tomorrow a good day? Pick one thing and plan the first step.'],
  ['explain', 'Explain a feeling you often have to someone who has never felt it.'], ['explain', 'Teach a hobby of yours in five steps to a complete beginner.'], ['explain', 'What do you know about a topic that most people get wrong? Write the corrected version.']
];
/* Remove the older prompts that ask about a job or a field, then add the new ones. */
(function d1MergePrompts() {
  const bad = /\b(job|career|your field|boss|colleague|manager|workplace|meeting|promotion|salary)\b/i;
  for (let i = PROMPT_LIBRARY.length - 1; i >= 0; i--) if (bad.test(PROMPT_LIBRARY[i][1])) PROMPT_LIBRARY.splice(i, 1);
  D1_PROMPTS.forEach((p) => { if (!PROMPT_LIBRARY.some((x) => x[1] === p[1])) PROMPT_LIBRARY.push(p); });
  Object.assign(KIND_LABELS, { opinion: 'Take a side', product: 'Think like a maker', curiosity: 'Be curious', relationships: 'People in your life', whatif: 'What if', question: 'Your question' });
  for (let i = WRITE_TEMPLATES.length - 1; i >= 0; i--) if (/^Meeting recap$/.test(WRITE_TEMPLATES[i].k)) WRITE_TEMPLATES.splice(i, 1);
})();
/* Is a prompt or note about work? Used to keep work out of Write. */
const d1NotWork = (n) => !d1IsWork(n);
/* Categories to offer for a new note: the work ones are left out. */
function d1WriteCats(list) { const w = new Set(d1WorkCategories()); return list.filter((c) => !w.has(c)); }

/* ----- the 40 questions ----- */
function d1QuestionsNote() { return P.store.notes().find((n) => /^\d+\s+questions to ask yourself/i.test(n.t)) || null; }
/* Every numbered question with its answer text (the lines under it, up to the next question). */
function d1ParseQuestions(text) {
  const L = String(text || '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, (m) => '\n'.repeat(m.split('\n').length - 1)).split('\n'), qs = [];
  L.forEach((ln, i) => { const m = /^\s*(\d{1,3})[.)]\s+(.{6,})$/.exec(ln); if (m) qs.push({ no: Number(m[1]), q: m[2].trim(), i, ans: '' }); });
  qs.forEach((x, k) => { const end = k + 1 < qs.length ? qs[k + 1].i : L.length; x.end = end; x.ans = L.slice(x.i + 1, end).join('\n').trim(); });
  return qs;
}
async function d1QuestionList() {
  const n = d1QuestionsNote(); if (!n) return null;
  let text = ''; try { text = await P.app.vault.cachedRead(n.file); } catch (e) { return null; }
  return { n, qs: d1ParseQuestions(text) };
}
/* Writes the answer under the question: one edit, started by you, with Undo. */
async function d1SaveAnswer(n, q, answer) {
  guardWrite(n);
  const add = answer.trim().split('\n').map((l) => l.trimEnd()).join('\n'); if (!add) return;
  let ok = false;
  await P.app.vault.process(n.file, (d) => {
    const L = d.split('\n'), at = L.findIndex((ln) => { const m = /^\s*(\d{1,3})[.)]\s+(.{6,})$/.exec(ln); return m && Number(m[1]) === q.no && m[2].trim() === q.q; });
    if (at < 0) return d; ok = true; L.splice(at + 1, 0, add); return L.join('\n');
  });
  if (!ok) { toast('That question has moved in the note. Open the note to answer it there.'); return; }
  P.learn('write'); P.refresh();
  toast('Answer saved in "' + n.t + '"', async () => {
    if (undoBlocked(n)) return;
    await P.app.vault.process(n.file, (d) => { const i = d.indexOf('\n' + add); return i < 0 ? d : d.slice(0, i) + d.slice(i + add.length + 1); }); P.refresh();
  }, { label: 'Open', run: () => openFilePath(n.path, null) });
}
function d1QuestionCard(B, data) {
  if (data === undefined) {
    const holder = h('div', null, h('div', { class: 'hub-muted', text: 'Reading your questions…' }));
    (async () => { const d = await d1QuestionList(); holder.replaceWith(d1QuestionCard(B, d)); })();
    return holder;
  }
  if (!data) return h('div', { class: 'hub-dempty' }, h('div', { class: 'hub-muted', text: 'No note called "40 questions to ask yourself" (or any "N questions to ask yourself") was found. Make one with numbered questions and this card will use it.' }));
  const { n, qs } = data, open = qs.filter((x) => !x.ans), done = qs.length - open.length, Q = d1().q;
  if (!qs.length) return h('div', { class: 'hub-dempty' }, h('div', { class: 'hub-muted', text: 'The note has no numbered questions yet.' }));
  const ring = h('span', { class: 'hub-rgw', 'data-hue': 'rose', 'data-tip': done + ' of ' + qs.length + ' answered in "' + n.t + '". You can answer one a day, in any order.' }, progressRing(done / qs.length, 54), h('b', { class: 'pc', text: done }));
  if (!open.length) return h('div', { class: 'hub-d1-qd' }, ring, h('div', { class: 'tx' }, h('div', { class: 'hub-d1-qq', text: 'Every question is answered.' }), h('div', { class: 'hub-muted hub-small', text: 'Come back next year and write them again.' })));
  const pick = open[(daySeed(7) + (Q.skip || 0)) % open.length], box = h('textarea', { class: 'hub-fwbox hub-d1-ans', rows: '4', placeholder: 'Answer it here, as little or as much as you like. It is written under question ' + pick.no + ' in your note.', 'aria-label': 'Your answer' });
  const save = h('button', { class: 'hub-btn pri', text: 'Save answer', 'data-tip': 'Adds your answer under this question in the note. One edit, with Undo.', onclick: () => { if (!box.value.trim()) { toast('Write an answer first'); return; } guarded('d1ans', async () => { try { await d1SaveAnswer(n, pick, box.value); } catch (e) { if (!(e instanceof ReadOnlyError)) throw e; } }); } });
  return h('div', { class: 'hub-d1-qd' }, ring, h('div', { class: 'tx' }, h('div', { class: 'hub-sub3', text: 'Question ' + pick.no + ' of ' + qs.length }), h('div', { class: 'hub-d1-qq', text: pick.q }), box,
    h('div', { class: 'hub-chips hub-gap2' }, save, h('button', { class: 'hub-btn', text: 'Another', 'data-tip': 'A different unanswered question', onclick: () => { Q.skip = (Q.skip || 0) + 1; P.saveUi(); P.refresh(); } }, ico('dice')),
      h('button', { class: 'hub-btn flat', text: 'Open the note', onclick: () => openAtEnd({ file: n.file, path: n.path }, Math.max(0, pick.i)) })),
    h('div', { class: 'hub-muted hub-small', text: open.length + ' left. Answer one whenever you feel like it; there is no need to do them all in one go.' })));
}
(function d1PatchWriteRegistry() {
  const r = WRITE_REG.find((x) => x.id === 'questions'); if (!r) return;
  r.label = 'Question of the day'; r.tip = 'One unanswered question from your "40 questions to ask yourself" note, with your progress. Answer one at a time';
  r.build = (B) => section({ hue: 'rose', icon: 'bulb', title: 'Question of the day', tour: 'questions', count: '40 questions, one at a time', body: d1QuestionCard(B) });
})();
