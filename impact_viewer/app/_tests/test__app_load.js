const test = require('node:test');
const assert = require('node:assert');
const JsdomHarness = require('./jsdom_harness.js');
const ViewContract = require('../../common/util/view_contract.js');

const VALID = ['small', 'predicted', 'sparse_page', 'empty', 'hub', 'scale', 'hostile', 'chart_shapes', 'page_flow_no_chain', 'color_slots', 'title'];
const BROKEN = JsdomHarness.fixtureNames().filter((name) => !VALID.includes(name));
const parse = (name) => JSON.parse(JsdomHarness.fixtureText(name));

async function withApp(run, search = '') {
    const app = await JsdomHarness.open(search);
    try {
        await run(app);
    } finally {
        app.close();
    }
}

test('the app starts empty: no file loaded, a picker, no header', () => withApp(async (app) => {
    assert.ok(app.ui('empty'));
    assert.ok(app.ui('file-loader.picker'));
    assert.strictEqual(app.ui('header'), null);
    assert.strictEqual(app.ui('problem'), null);
}));

test('every valid fixture dropped on the window shows its title, badge and page count', () => withApp(async (app) => {
    for (const name of VALID) {
        await app.load(name);
        const view = parse(name);
        assert.strictEqual(app.ui('header.title').textContent, view.title, name);
        assert.strictEqual(app.ui('header.badge').textContent, view.badge_label, name);
        assert.strictEqual(app.ui('explorer.heading').textContent, `Pages (${view.pages.length})`, name);
        assert.strictEqual(app.uiAll('explorer.page:').length, view.pages.length, name);
        assert.strictEqual(app.ui('problem'), null, name);
    }
}));

test('every broken fixture names its first problem and draws nothing', () => withApp(async (app) => {
    assert.ok(BROKEN.length >= 10);
    for (const name of BROKEN) {
        await app.load(name);
        const first = ViewContract.first(parse(name));
        assert.strictEqual(app.ui('problem').textContent, `${name}.json: ${first[0] || '(file)'} ${first[1]}`, name);
        assert.strictEqual(app.ui('header'), null, name);
        assert.ok(app.ui('empty'), name);
    }
}));

test('a version that is not "2" says unsupported contract', () => withApp(async (app) => {
    await app.load('unsupported');
    assert.match(app.ui('problem').textContent, /unsupported contract/);
}));

test('a file that is not JSON is named, and a good file after it clears the problem', () => withApp(async (app) => {
    app.drop(app.file('text.json', 'not json'));
    await app.waitFor(() => app.ui('problem') !== null, 'no problem');
    assert.strictEqual(app.ui('problem').textContent, 'text.json: not JSON');
    await app.load('small');
    assert.strictEqual(app.ui('problem'), null);
    assert.ok(app.ui('header'));
}));

test('a JSON file that is not a view file names its contract problem and draws nothing', () => withApp(async (app) => {
    const data = { changed: [], pages: [] };
    app.drop(app.file('PR-1__data.json', JSON.stringify(data)));
    await app.waitFor(() => app.ui('problem') !== null, 'no problem');
    const first = ViewContract.first(data);
    assert.strictEqual(app.ui('problem').textContent, `PR-1__data.json: ${first[0] || '(file)'} ${first[1]}`);
    assert.strictEqual(app.ui('header'), null);
}));

test('a failing file after a good one removes the old view: nothing of it is drawn', () => withApp(async (app) => {
    await app.load('small');
    assert.ok(app.ui('header'));
    await app.load('missing_field');
    assert.ok(app.ui('problem'));
    assert.strictEqual(app.ui('header'), null);
    assert.strictEqual(app.ui('explorer'), null);
}));

test('the picker loads a file as the drop does', () => withApp(async (app) => {
    app.pick(app.file('small.json', JsdomHarness.fixtureText('small')));
    await app.waitFor(() => app.ui('header') !== null, 'picker did not load');
    assert.strictEqual(app.ui('header.title').textContent, parse('small').title);
    app.pick(app.file('predicted.json', JsdomHarness.fixtureText('predicted')));
    await app.waitFor(() => app.ui('header.title').textContent === parse('predicted').title, 'second picker file did not load');
}));

test('a drop with no file changes nothing', () => withApp(async (app) => {
    app.drop(null);
    await app.window.Promise.resolve();
    assert.ok(app.ui('empty'));
    assert.strictEqual(app.ui('problem'), null);
}));

test('a ?data= address that cannot be fetched is named', () => withApp(async (app) => {
    await app.waitFor(() => app.ui('problem') !== null, 'no problem');
    assert.strictEqual(app.ui('problem').textContent, '/fixtures/small.json: cannot be fetched');
}, '?data=/fixtures/small.json'));

test('every data-ui-id of a loaded view is unique', () => withApp(async (app) => {
    await app.load('small');
    const ids = [...app.document.querySelectorAll('[data-ui-id]')].map((element) => element.getAttribute('data-ui-id'));
    assert.strictEqual(new Set(ids).size, ids.length);
}));
