#!/bin/sh
# Joins src/*.js (name order) into main.js, and styles.base.css + css/*.css into styles.css. Obsidian loads main.js and styles.css.
# Both are generated and not committed; the release workflow builds them. The demo vault gets a copy so it opens ready to use.
cd "$(dirname "$0")" && cat src/*.js > main.js && node --check main.js && cat styles.base.css css/*.css > styles.css && echo "built main.js ($(wc -l < main.js) lines), styles.css ($(wc -l < styles.css) lines)" && if [ -d demo-vault/.obsidian/plugins/chartroom ]; then cp main.js styles.css manifest.json demo-vault/.obsidian/plugins/chartroom/ && echo "copied into the demo vault"; fi
