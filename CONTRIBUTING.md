# Contributing

Thanks for taking a look. Bug reports and ideas are welcome as [issues](https://github.com/ianunjay/chartroom/issues).

## Build

```
sh build.sh
```

This joins the files in `src/` (in name order, into one scope) into `main.js`, joins `styles.base.css` and `css/*.css` into `styles.css`, and copies both into `demo-vault/.obsidian/plugins/chartroom/` so the demo vault opens ready to use. There is no bundler and no package to install; it needs only `sh` and Node (for a syntax check).

`main.js` and `styles.css` are generated, so they are not committed. The demo vault's copy is kept so it works straight away.

## Try your change

Open the `demo-vault/` folder as a vault in Obsidian. It is invented sample data. To make its dates look current, run `python3 refresh-dates.py` inside it with Obsidian closed (see `docs/DEMO-VAULT.md`).

## Release

1. Change `version` in `manifest.json` and add the same version to `versions.json` (with the minimum Obsidian version).
2. Commit and push.
3. Push a tag that is exactly the version, with no leading `v`: `git tag 1.0.1 && git push origin 1.0.1`.

The workflow in `.github/workflows/release.yml` builds the files, records a build attestation and attaches `main.js`, `manifest.json` and `styles.css` to a GitHub release.

## Layout

- `src/`: the plugin, as numbered JavaScript files.
- `css/` and `styles.base.css`: the styles.
- `docs/`: the guides.
- `demo-vault/`: sample data for trying the plugin.
