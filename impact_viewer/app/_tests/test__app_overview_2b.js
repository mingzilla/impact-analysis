const test = require('node:test');
const assert = require('node:assert');
const JsdomHarness = require('./jsdom_harness.js');

const parse = (name) => JSON.parse(JsdomHarness.fixtureText(name));

async function withView(name, run) {
    const app = await JsdomHarness.open();
    try {
        await app.load(name);
        await run(app, parse(name));
    } finally {
        app.close();
    }
}

const names = (view) => new Map(view.pages.map((page) => [page.id, page.name]));
const rowsOf = (app, id) => [...app.ui(`tests.${id}`).querySelectorAll('tbody tr')];

test('the automation tests: one row each, with the pages by name and the command or the note as given', () => withView('small', async (app, view) => {
    const rows = rowsOf(app, 'automation');
    assert.strictEqual(rows.length, view.tests.automation.length);
    rows.forEach((row, index) => {
        const test = view.tests.automation[index];
        const cells = row.querySelectorAll('td');
        assert.strictEqual(cells[0].textContent, test.name);
        assert.deepStrictEqual([...cells[1].querySelectorAll('button')].map((b) => b.textContent), test.pages.map((id) => names(view).get(id)));
        assert.strictEqual(cells[2].textContent.replace(/copy|copied|selected: press Ctrl\+C/g, '').trim(), test.command === null ? test.note : test.command);
    });
}));

test('the combined command is shown for each group that has one, and no note when the file has none', () => withView('small', async (app, view) => {
    assert.strictEqual(app.ui('tests.automation:all.command').textContent, view.tests.automation_command);
    assert.strictEqual(app.ui('tests.api:all.command').textContent, view.tests.api_command);
    assert.strictEqual(app.ui('tests.automation.note'), null);
}));

test('a missing combined command says no single command, and its note is shown as given', () => withView('sparse_page', async (app, view) => {
    assert.match(app.ui('tests.automation.all').textContent, /no single command/);
    assert.match(app.ui('tests.api.all').textContent, /no single command/);
    assert.strictEqual(app.ui('tests.automation.note').textContent, view.tests.automation_note);
    assert.strictEqual(app.ui('tests.api.note').textContent, view.tests.api_note);
}));

test('a group with no test says none', () => withView('empty', async (app) => {
    assert.match(app.ui('tests.automation').textContent, /none/);
    assert.match(app.ui('tests.api').textContent, /none/);
    assert.strictEqual(app.ui('tests.automation').querySelectorAll('table').length, 0);
}));

test('copy writes the command to the clipboard and says copied', () => withView('small', async (app, view) => {
    const written = [];
    Object.defineProperty(app.window.navigator, 'clipboard', { value: { writeText: async (text) => written.push(text) }, configurable: true });
    app.click('tests.automation:all.copy');
    await app.waitFor(() => app.ui('tests.automation:all.feedback') !== null, 'no feedback');
    assert.deepStrictEqual(written, [view.tests.automation_command]);
    assert.strictEqual(app.ui('tests.automation:all.feedback').textContent, 'copied');
}));

test('without a clipboard (a file: page) the command is selected and the page says so', () => withView('small', async (app, view) => {
    assert.strictEqual(app.window.navigator.clipboard, undefined);
    const index = view.tests.automation.findIndex((test) => test.command !== null);
    app.click(`tests.automation:${index}.copy`);
    await app.waitFor(() => app.ui(`tests.automation:${index}.feedback`) !== null, 'no feedback');
    assert.strictEqual(app.ui(`tests.automation:${index}.feedback`).textContent, 'selected: press Ctrl+C');
    assert.strictEqual(app.window.getSelection().toString(), view.tests.automation[index].command);
}));

test('a page button of a test selects the page', () => withView('small', async (app, view) => {
    const test = view.tests.automation.find((t) => t.pages.length > 0);
    const index = view.tests.automation.indexOf(test);
    app.click(`tests.automation:${index}.page:${test.pages[0]}`);
    await app.waitFor(() => app.ui('overview') === null, 'the page did not open');
    assert.strictEqual(app.ui(`explorer.page:${test.pages[0]}`).getAttribute('aria-current'), 'page');
}));

test('how this was built is folded, holds every table, and says none when the file has none', () => withView('small', async (app, view) => {
    const details = app.ui('overview.method.toggle').parentElement;
    assert.strictEqual(details.open, false);
    assert.strictEqual(details.querySelectorAll('table').length, view.method.length);
    app.click('overview.method.toggle');
    assert.strictEqual(details.open, true);
    view.method.forEach((table, index) => {
        const rows = [...details.querySelectorAll('table')[index].querySelectorAll('tbody tr')];
        assert.deepStrictEqual(rows.map((row) => [...row.querySelectorAll('td')].map((td) => td.textContent)), table.rows);
    });
    await app.load('empty');
    await app.waitFor(() => app.ui('overview.method') !== null && /none/.test(app.ui('overview.method').textContent), 'no "none" for the method');
}));

test('there is one chart for each flow of the file, with its nodes', () => withView('chart_shapes', async (app, view) => {
    assert.ok(view.flows.length >= 2);
    assert.strictEqual(app.ui('overview.charts').querySelectorAll('section.impact-viewer__flow').length, view.flows.length);
    view.flows.filter((flow) => flow.links.length > 0).forEach((flow) => {
        const stub = app.ui(`chart-stub.${flow.title}`);
        assert.ok(stub, flow.title);
        assert.strictEqual(Number(stub.getAttribute('data-nodes')), flow.nodes.length);
        assert.strictEqual(Number(stub.getAttribute('data-links')), flow.links.length);
    });
}));

test('a chart with no link is not drawn: its host is not asked to', () => withView('chart_shapes', async (app, view) => {
    const lone = view.flows.find((flow) => flow.links.length === 0);
    assert.strictEqual(app.ui(`chart-stub.${lone.title}`), null);
}));

test('a click on a page node of a chart selects that page', () => withView('small', async (app, view) => {
    const flow = view.flows[0];
    const node = flow.nodes.find((n) => n.page !== null);
    app.click(`chart-stub.${flow.title}.page:${node.page}`);
    await app.waitFor(() => app.ui('overview') === null, 'the page did not open');
    assert.strictEqual(app.ui(`explorer.page:${node.page}`).getAttribute('aria-current'), 'page');
}));

test('a view with no chart says none for the charts', () => withView('empty', async (app) => {
    assert.match(app.ui('overview.charts').textContent, /none/);
}));

test('the large chart is handed the whole flow: the host decides how to draw it', () => withView('scale', async (app, view) => {
    const flow = view.flows[0];
    assert.strictEqual(Number(app.ui(`chart-stub.${flow.title}`).getAttribute('data-nodes')) > 0, true);
}));

test('every interactive element on the whole overview has a data-ui-id, and they are unique', () => withView('chart_shapes', async (app) => {
    const missing = [...app.document.querySelectorAll('button, a, input, select, textarea, summary')].filter((e) => !e.hasAttribute('data-ui-id'));
    assert.strictEqual(missing.length, 0);
    const ids = [...app.document.querySelectorAll('[data-ui-id]')].map((e) => e.getAttribute('data-ui-id'));
    assert.strictEqual(new Set(ids).size, ids.length);
}));

test('the individual tests are folded to begin with, the combined command stays in view, and a click opens the list', () => withView('small', async (app, view) => {
    for (const id of ['automation', 'api']) {
        const details = app.ui(`tests.${id}.details`);
        assert.strictEqual(details.open, false, id);
        assert.ok(details.querySelector('table'), id);
        assert.ok(!details.contains(app.ui(`tests.${id}:all.command`)), `${id}: the combined command is outside the fold`);
        assert.match(app.ui(`tests.${id}.toggle`).textContent, /Individual tests/);
    }
    app.click('tests.automation.toggle');
    assert.strictEqual(app.ui('tests.automation.details').open, true);
    assert.strictEqual(app.ui('tests.api.details').open, false);
    assert.strictEqual(app.ui('tests.automation.details').querySelectorAll('tbody tr').length, view.tests.automation.length);
}));

test('a group with no test has no fold', () => withView('empty', async (app) => {
    assert.strictEqual(app.ui('tests.automation.details'), null);
    assert.strictEqual(app.ui('tests.api.details'), null);
}));
