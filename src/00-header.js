'use strict';
/* Dashboard pages render from code blocks named after the plugin id; the assistant is a sidebar view.
   Built by concatenating src/*.js into main.js (see build.sh). All files share one scope. */
const obsidian = require('obsidian');
const { Plugin, ItemView, Modal, Notice, PluginSettingTab, Setting, SecretComponent, requestUrl, MarkdownRenderChild, MarkdownView, Platform, getAllTags, normalizePath } = obsidian;
const VIEW_ASSISTANT = 'hub-assistant';
let P = null; // the plugin instance
const NAME = () => (P && P.manifest && P.manifest.name) || 'Chartroom';
