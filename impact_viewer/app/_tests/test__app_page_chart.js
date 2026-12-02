const test = require('node:test');
const assert = require('node:assert');
const JsdomHarness = require('./jsdom_harness.js');

const parse = (name) => JSON.parse(JsdomHarness.fixtureText(name));
const CAP = 120;

async function open(view, run) {
    const app = await JsdomHarness.open();
    try {
        app.drop(app.file('view.json', typeof view === 'string' ? view : JSON.stringify(view)));
        await app.waitFor(() => app.ui('header') !== null, 'did not load');
        await run(app);
    } finally {
        app.close();
    }
}

const select = async (app, page) => {
    app.click(`explorer.page:${page.id}`);
    await app.waitFor(() => app.ui('page-detail.view.chart') !== null || app.ui('page-detail.tables') !== null, `no detail for ${page.id}`);
};
const stub = (app, page) => app.ui(`chart-stub.${page.flow.title}`);

test('a page opens on its chart, with the nodes and links of its flow', () => open(JsdomHarness.fixtureText('small'), async (app) => {
    const view = parse('small');
    const page = view.pages[0];
    await select(app, page);
    assert.ok(app.ui('page-detail.chart'));
    assert.strictEqual(app.ui('page-detail.tables'), null);
    assert.strictEqual(app.ui('page-detail.view.chart').getAttribute('aria-pressed'), 'true');
    assert.strictEqual(Number(stub(app, page).getAttribute('data-nodes')), page.flow.nodes.length);
    assert.strictEqual(Number(stub(app, page).getAttribute('data-links')), page.flow.links.length);
}));

test('the swap goes to the tables and back, in both directions', () => open(JsdomHarness.fixtureText('small'), async (app) => {
    const page = parse('small').pages[0];
    await select(app, page);
    app.click('page-detail.view.tables');
    await app.waitFor(() => app.ui('page-detail.tables') !== null, 'no tables');
    assert.strictEqual(app.ui('page-detail.chart'), null);
    assert.strictEqual(app.ui('page-detail.view.tables').getAttribute('aria-pressed'), 'true');
    assert.ok(app.ui('page-detail.tables').querySelectorAll('table').length >= 3);
    app.click('page-detail.view.chart');
    await app.waitFor(() => app.ui('page-detail.chart') !== null, 'no chart again');
    assert.strictEqual(app.ui('page-detail.tables'), null);
}));

test('the trace is folded under the chart and under the tables', () => open(JsdomHarness.fixtureText('small'), async (app) => {
    const page = parse('small').pages.find((p) => p.trace.length > 0);
    await select(app, page);
    assert.strictEqual(app.ui('page-detail.trace.section').open, false);
    assert.ok(!app.ui('page-detail.chart').contains(app.ui('page-detail.trace.section')));
    app.click('page-detail.view.tables');
    await app.waitFor(() => app.ui('page-detail.tables') !== null, 'no tables');
    assert.strictEqual(app.ui('page-detail.trace.section').open, false);
    assert.ok(!app.ui('page-detail.tables').contains(app.ui('page-detail.trace.section')));
    app.click('page-detail.trace.summary');
    assert.strictEqual(app.ui('page-detail.trace.section').open, true);
}));

test('a page whose flow has no link shows the tables and has no swap', () => open(JsdomHarness.fixtureText('page_flow_no_chain'), async (app) => {
    const page = parse('page_flow_no_chain').pages[0];
    await select(app, page);
    assert.ok(app.ui('page-detail.tables'));
    assert.strictEqual(app.ui('page-detail.view.chart'), null);
    assert.strictEqual(app.ui('page-detail.view.tables'), null);
    assert.strictEqual(app.ui('page-detail.chart'), null);
}));

test('the swap starts again at the chart on the next page and when the page is opened again', () => open(JsdomHarness.fixtureText('small'), async (app) => {
    const view = parse('small');
    await select(app, view.pages[0]);
    app.click('page-detail.view.tables');
    await app.waitFor(() => app.ui('page-detail.tables') !== null, 'no tables');
    await select(app, view.pages[1]);
    await app.waitFor(() => app.ui('page-detail.chart') !== null, 'the next page did not open on its chart');
    await select(app, view.pages[0]);
    await app.waitFor(() => app.ui('page-detail.chart') !== null, 'the first page did not start at its chart again');
}));

function withNodes(count) {
    const view = parse('small');
    const page = view.pages[0];
    const nodes = Array.from({ length: count - 1 }, (_, i) => ({ id: `n${i}`, type: 'a', label: `n${i}`, edited: false, page: null }));
    nodes.push({ id: 'p', type: 'b', label: page.name, edited: false, page: null });
    page.flow = { title: page.name, columns: ['a', 'b'], nodes, links: nodes.slice(0, -1).map((n) => ({ source: n.id, target: 'p' })) };
    return { view, page };
}

for (const count of [119, 120, 121]) {
    test(`the chart of a page of ${count} nodes reaches the host ${count > CAP ? 'collapsed to counts' : 'in full'}`, async () => {
        const { view, page } = withNodes(count);
        await open(view, async (app) => {
            await select(app, view.pages[0]);
            const nodes = Number(stub(app, page).getAttribute('data-nodes'));
            if (count > CAP) {
                assert.ok(nodes <= page.flow.columns.length);
                assert.ok(app.ui('flow.0.expand'));
                app.click('flow.0.expand');
                await app.waitFor(() => Number(stub(app, page).getAttribute('data-nodes')) === count, 'the chart did not open');
            } else {
                assert.strictEqual(nodes, count);
                assert.strictEqual(app.ui('flow.0.expand'), null);
            }
        });
    });
}

test('the chart of a page has no click target for a page and no title of its own', () => open(JsdomHarness.fixtureText('small'), async (app) => {
    const page = parse('small').pages[0];
    await select(app, page);
    assert.strictEqual(app.ui(`page-detail.chart`).querySelectorAll('button').length, 0);
    assert.strictEqual(app.ui('page-detail.chart').querySelector('.impact-viewer__flow__title'), null);
    assert.strictEqual(app.ui('flow.0.table'), null);
}));

test('hostile labels in a page flow stay text', () => open(JsdomHarness.fixtureText('hostile'), async (app) => {
    const view = parse('hostile');
    for (const page of view.pages) {
        await select(app, page);
        const html = app.document.getElementById('root').innerHTML;
        assert.ok(!/<img|<script>alert/i.test(html), page.id);
        assert.strictEqual(app.document.querySelectorAll('img, [onerror]').length, 0);
    }
}));
