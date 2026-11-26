/* one entry point, called from HubPlugin.onload (09-main.js) after e1Init. Each part is guarded: a failure in one never stops the plugin. */
function v8sInit(pl) {
  try { v8sNavInit(pl); } catch (e) { console.error(NAME() + ' sidebar menu', e); }
  try { v8sKeysInit(pl); } catch (e) { console.error(NAME() + ' shortcuts', e); }
}
