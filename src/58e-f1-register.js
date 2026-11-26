/* ---------- commands for the work log, reminders and the Vault system page (prefix f1) ---------- */
function f1Commands(pl) {
  pl.addCommand({ id: 'f1-log-win', name: 'Log a win', callback: () => new F1WinModal(pl.app).open() });
  pl.addCommand({ id: 'f1-summary-week', name: 'Summarise this week\'s work', callback: () => new F1SummaryModal(pl.app, 'w').open() });
  pl.addCommand({ id: 'f1-brag-quarter', name: 'Build the quarterly brag sheet', callback: () => new F1SummaryModal(pl.app, 'q').open() });
  pl.addCommand({ id: 'f1-set-reminder', name: 'Set reminder on this note', callback: () => f1SetReminderOnActive() });
  pl.addCommand({ id: 'f1-vault-system', name: 'Open the Vault system page', callback: () => openPageAnyhow('vaultsys') });
  pl.registerEvent(pl.app.workspace.on('file-menu', (menu, file) => {
    if (!file || file.extension !== 'md' || file.path.indexOf(pl.settings.folder + '/') === 0) return;
    menu.addItem((it) => it.setTitle('Set a reminder').setIcon('bell').onClick(() => new F1RemindModal(pl.app, f1NoteFor(file)).open()));
  }));
}
