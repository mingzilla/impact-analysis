const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const JsdomHarness = require('./jsdom_harness.js');

const root = path.join(__dirname, '..', '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const policy = (source) => {
    const content = source.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/);
    assert.ok(content, 'no policy');
    return new Map(content[1].split(';').map((part) => part.trim().split(/\s+/)).map(([name, ...sources]) => [name, sources]));
};

test('index.html has a content security policy: self and file only, no inline script, no eval, no cross-origin fetch', () => {
    const rules = policy(html);
    assert.deepStrictEqual(rules.get('default-src'), ["'self'", 'file:']);
    assert.deepStrictEqual(rules.get('connect-src'), ["'self'"]);
    assert.deepStrictEqual(rules.get('object-src'), ["'none'"]);
    assert.deepStrictEqual(rules.get('base-uri'), ["'none'"]);
    assert.deepStrictEqual(rules.get('form-action'), ["'none'"]);
    assert.ok(!rules.has('script-src'), 'script-src falls back to default-src');
    for (const [name, sources] of rules) {
        assert.ok(!sources.includes("'unsafe-eval'"), name);
        if (name !== 'style-src') assert.ok(!sources.includes("'unsafe-inline'"), name);
        assert.ok(!sources.some((source) => /^https?:/.test(source) || source === '*'), name);
    }
});

test('index.html holds no inline script, no inline event handler and no inline style block', () => {
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html));
    assert.ok(!/\son[a-z]+=/.test(html));
    assert.ok(!/<style[\s>]/.test(html));
});

test('the vendored libraries that the page loads do not need eval: the only new Function of echarts is a geoJSON fallback behind JSON.parse', () => {
    const echarts = fs.readFileSync(path.join(root, 'vendor', 'echarts.min.js'), 'utf8');
    const uses = [...echarts.matchAll(/new Function\(/g)];
    assert.strictEqual(uses.length, 1);
    assert.ok(/JSON\.parse\?JSON\.parse\(i\):new Function\("return \("\+i\+"\);"\)\(\)/.test(echarts));
    for (const file of ['react.production.min.js', 'react-dom.production.min.js', 'htm.js']) assert.ok(!/new Function\(|\beval\(/.test(fs.readFileSync(path.join(root, 'vendor', file), 'utf8')), file);
});

test('the galleries keep a policy with connect-src self, no eval and no inline script', () => {
    for (const name of ['flow', 'page_detail']) {
        const rules = policy(fs.readFileSync(path.join(root, 'widgets', 'gallery', `${name}.html`), 'utf8'));
        assert.deepStrictEqual(rules.get('connect-src') || rules.get('default-src'), ["'self'"], name);
        for (const [, sources] of rules) assert.ok(!sources.includes("'unsafe-eval'"), name);
    }
});

async function withApp(run) {
    const app = await JsdomHarness.open();
    try {
        await app.load('small');
        await run(app, JSON.parse(JsdomHarness.fixtureText('small')));
    } finally {
        app.close();
    }
}

const key = (app, element, name) => {
    const event = new app.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    element.dispatchEvent(event);
    return event;
};

test('keyboard: the arrows move one item in the list, Home and End jump, and the ends hold', () => withApp(async (app, view) => {
    const items = () => [...app.ui('explorer').querySelectorAll('button')];
    app.ui('explorer.overview').focus();
    assert.strictEqual(key(app, app.document.activeElement, 'ArrowDown').defaultPrevented, true);
    assert.strictEqual(app.document.activeElement, items()[1]);
    key(app, app.document.activeElement, 'ArrowUp');
    assert.strictEqual(app.document.activeElement, items()[0]);
    assert.strictEqual(key(app, app.document.activeElement, 'ArrowUp').defaultPrevented, false);
    assert.strictEqual(app.document.activeElement, items()[0]);
    key(app, app.document.activeElement, 'End');
    assert.strictEqual(app.document.activeElement, items()[items().length - 1]);
    assert.strictEqual(items().length, view.pages.length + 1);
    key(app, app.document.activeElement, 'ArrowDown');
    assert.strictEqual(app.document.activeElement, items()[items().length - 1]);
    key(app, app.document.activeElement, 'Home');
    assert.strictEqual(app.document.activeElement, items()[0]);
    assert.strictEqual(key(app, app.document.activeElement, 'a').defaultPrevented, false);
}));

test('keyboard: a focused page item is a button, so Enter and Space select it as a click does', () => withApp(async (app, view) => {
    const button = app.ui(`explorer.page:${view.pages[0].id}`);
    assert.strictEqual(button.tagName, 'BUTTON');
    assert.strictEqual(button.getAttribute('type'), 'button');
    assert.strictEqual(button.tabIndex, 0);
}));

test('the scale chart reaches the host collapsed and the small chart of the same view in full', async () => {
    const app = await JsdomHarness.open();
    try {
        await app.load('scale');
        const view = JSON.parse(JsdomHarness.fixtureText('scale'));
        const big = view.flows.reduce((a, b) => (b.nodes.length > a.nodes.length ? b : a));
        assert.ok(big.nodes.length > 120);
        assert.ok(Number(app.ui(`chart-stub.${big.title}`).getAttribute('data-nodes')) <= big.columns.length);
        for (const flow of view.flows.filter((f) => f !== big && f.nodes.length <= 120 && f.links.length > 0)) {
            assert.strictEqual(Number(app.ui(`chart-stub.${flow.title}`).getAttribute('data-nodes')), flow.nodes.length);
        }
    } finally {
        app.close();
    }
});

function bigPage(view) {
    const page = { ...view.pages[0] };
    page.apis = Array.from({ length: 20 }, (_, i) => ({ name: `api${i}`, coverage: 'unknown', tests: [] }));
    page.components = Array.from({ length: 16 }, (_, i) => ({ name: `comp${i}`, coverage: 'unknown', tests: [] }));
    page.trace = Array.from({ length: 17 }, (_, i) => [{ kind: 'k', label: `from${i}`, note: null }, { kind: 'k', label: 'to', note: null }]);
    return { ...view, pages: [page, ...view.pages.slice(1)] };
}

test('caps: api, component and trace rows show 15 and "+k more", and each toggle opens and closes its own list', async () => {
    const view = bigPage(JSON.parse(JsdomHarness.fixtureText('small')));
    const app = await JsdomHarness.open();
    try {
        app.drop(app.file('big.json', JSON.stringify(view)));
        await app.waitFor(() => app.ui('header') !== null, 'did not load');
        app.click(`explorer.page:${view.pages[0].id}`);
        await app.waitFor(() => app.ui('page-detail.view.tables') !== null, 'no page detail');
        app.click('page-detail.view.tables');
        await app.waitFor(() => app.ui('page-detail.apis.toggle') !== null, 'no api toggle');
        const rows = (section) => app.ui(`page-detail.${section}.toggle`).parentElement.querySelectorAll(section === 'trace' ? 'details' : 'tbody tr').length;
        assert.deepStrictEqual([rows('apis'), rows('components'), rows('trace')], [15, 15, 15]);
        assert.match(app.ui('page-detail.apis.toggle').textContent, /\+5 more/);
        assert.match(app.ui('page-detail.components.toggle').textContent, /\+1 more/);
        assert.match(app.ui('page-detail.trace.toggle').textContent, /\+2 more/);
        assert.strictEqual(app.ui('page-detail.changed-files.toggle'), null);
        app.click('page-detail.apis.toggle');
        await app.waitFor(() => rows('apis') === 20, 'the apis did not open');
        assert.deepStrictEqual([rows('components'), rows('trace')], [15, 15]);
        assert.match(app.ui('page-detail.apis.toggle').textContent, /show fewer/);
        app.click('page-detail.trace.toggle');
        await app.waitFor(() => rows('trace') === 17, 'the trace did not open');
        app.click('page-detail.apis.toggle');
        await app.waitFor(() => rows('apis') === 15, 'the apis did not close');
        assert.strictEqual(rows('trace'), 17);
    } finally {
        app.close();
    }
});
