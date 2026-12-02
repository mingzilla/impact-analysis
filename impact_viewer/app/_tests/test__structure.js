const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const list = (dir, test) => fs.readdirSync(path.join(root, dir)).filter(test).map((file) => `${dir}/${file}`);
const widgets = (suffix) => list('widgets', (file) => file.startsWith('impact_viewer') && file.endsWith(suffix));

test('a util, the store data and the service touch no document, window, framework or network', () => {
    const pure = [...widgets('.util.js'), 'widgets/impact_viewer__store_data.js', 'widgets/impact_viewer__load__service.js', ...list('common/store', (f) => f.endsWith('.js')), 'common/util/data_mirror.js', 'common/util/view_contract.js'];
    for (const file of pure) {
        const source = read(file);
        for (const word of ['document', 'window', 'React', 'htm', 'fetch(', 'localStorage']) assert.ok(!new RegExp(`\\b${word.replace('(', '\\(')}`).test(source), `${file}: ${word}`);
    }
});

test('the code has no comments', () => {
    const files = [...widgets('.js'), ...list('app', (f) => f.endsWith('.js')), ...list('common/util', (f) => f.endsWith('.js')), ...list('common/store', (f) => f.endsWith('.js'))];
    for (const file of files) {
        for (const [number, line] of read(file).split('\n').entries()) {
            assert.ok(!/^\s*(\/\/|\/\*|\*)/.test(line), `${file}:${number + 1}`);
        }
    }
});

test('index.html loads every script of the app once, and no other script', () => {
    const html = read('index.html');
    const sources = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
    assert.strictEqual(new Set(sources).size, sources.length);
    const app = [...list('common/util', (f) => f.endsWith('.js') && !f.endsWith('.test.js')), ...list('common/store', (f) => f.endsWith('.js')), ...list('app', (f) => f.endsWith('.js')), ...widgets('.js')]
        .filter((file) => !file.includes('/_tests/'));
    const wanted = new Set([...app, 'vendor/react.production.min.js', 'vendor/react-dom.production.min.js', 'vendor/htm.js', 'vendor/echarts.min.js']);
    assert.deepStrictEqual([...new Set(sources)].sort(), [...wanted].sort());
    for (const source of sources) assert.ok(fs.existsSync(path.join(root, source)), source);
    assert.strictEqual(sources[sources.length - 1], 'app/app__root.js');
});

test('index.html links every stylesheet of the widgets once, and no more', () => {
    const html = read('index.html');
    const sources = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
    assert.strictEqual(new Set(sources).size, sources.length);
    const files = widgets('.css');
    assert.deepStrictEqual([...sources].sort(), files.sort());
    assert.strictEqual(sources[0], 'widgets/impact_viewer.css');
});

test('every module class of the code is in a file of the module prefix', () => {
    for (const file of widgets('.js')) {
        const source = read(file);
        for (const match of source.matchAll(/^(?:class|function) ([A-Za-z]+)/gm)) {
            assert.ok(match[1].startsWith('ImpactViewer') || match[1].startsWith('impactViewer'), `${file}: ${match[1]}`);
        }
    }
});

test('no file of the app holds a filter of the list or the debounce that only it used', () => {
    const files = [...widgets('.js'), ...list('app', (f) => f.endsWith('.js')), ...list('common/util', (f) => f.endsWith('.js')), ...list('common/store', (f) => f.endsWith('.js')), 'index.html'];
    for (const file of files) for (const word of ['explorer__filter', 'explorer.filter', 'onFilter', 'Debounce']) assert.ok(!read(file).includes(word), `${file}: ${word}`);
    assert.ok(!fs.existsSync(path.join(root, 'common', 'util', 'debounce.js')));
});
