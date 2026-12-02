# impact_viewer

The page that shows a view file (format: `../view_contract/contract.md`). Open [the online viewer](https://mingzilla.github.io/impact-analysis/impact_viewer/index.html), then drop a view file on the window or choose one. The file is read in the browser and is not uploaded.

No build step and no dependency: plain script files, with react, htm and echarts under `vendor/`.

## Use

- **Online:** the link above. `?data=<url of a view file>` loads a file from the same site, for example `index.html?data=/impact-analysis/view_contract/fixtures/small.json`
- **From disk:** open `index.html`. The picker and the drop work; `?data=` does not
- **Gallery:** each component alone, with the sample files of `../view_contract/fixtures`. Serve the parent folder (`python3 -m http.server 8765` in `impact-analysis/`) and open `http://127.0.0.1:8765/impact_viewer/widgets/gallery/page_detail.html` or `.../flow.html`. `?runs=<folder url>` lists the view files of a folder

## Develop

- **Tests:** `npm install` once (jsdom, for the tests only), then `npm test`
- **Script tags:** `index.html` lists its script files in order. After a js file is added or removed, regenerate the list with `assemble_scripts.js --html index.html --root .` (it reads `assemble.config.json`; `--check` exits 1 when the list is out of date)

## Layout

- `index.html`, `app/` (root and store data), `common/` (store base, js contract check), `widgets/` (one component per file pair, `<module>__<block>.comp.js` and `.util.js`, each with a gallery page in `widgets/gallery/`), `vendor/`
- `decisions.md` - why it is built this way
- Reads nothing outside the repo except `../view_contract/fixtures` (gallery and tests)
