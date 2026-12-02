## What this is

- [PURPOSE] the page that shows a view file (`../view_contract/contract.md`): drop a view file on the window, or choose one. Project agnostic: a word of a project in this folder is a defect
- [ISOLATED] no python, no command line tool. It needs a browser; the tests need node. It reads `../view_contract/fixtures` (gallery and tests) and nothing else outside this folder

## Commands

Run from this folder.

- [TESTS] `npm install` once (jsdom is a dev dependency of the tests only; the app has no build step and no dependency), then `npm test`
- [APP] the page has a content security policy (decisions.md CSP). `index.html` opens from disk (the picker and the drop work) or served (`?data=/path/to/view.json` also works). After a js file is added or removed, run `node <frontend skill>/_meta/scripts/assemble/assemble_scripts.js --html index.html --root .` (it reads `assemble.config.json`); `--check` exits 1 when the script tags are out of date
- [GALLERY] serve the parent folder: `python3 -m http.server 8765` in `impact-analysis/`, then open `http://127.0.0.1:8765/impact_viewer/widgets/gallery/page_detail.html` or `.../flow.html`. Pick a fixture or a view file. `?data=/path/to/view.json` loads a view file from the same server. Opened from disk, only the file picker works

## Layout

- [CODE] `index.html`, `app/` (the root and the store data of the app), `common/util/` and `common/store/` (the frontend base and the js contract check), `widgets/` (one component per file pair, `<module>__<block>.comp.js` and `.util.js`, each with a gallery page in `widgets/gallery/`), `vendor/` (react, react-dom, htm, echarts)
- [DECISIONS] `decisions.md`
