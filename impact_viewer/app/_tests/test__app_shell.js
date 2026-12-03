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

test('the overview is first and selected; it shows the footer of the summary', () => withView('small', async (app, view) => {
    assert.strictEqual(app.ui('explorer.overview').getAttribute('aria-current'), 'page');
    assert.strictEqual(app.ui('overview.summary.footer').textContent, view.overview_sections.find((section) => section.page_section_id === 'summary').content.footer);
}));

test('selecting a page shows its detail, and the overview again', () => withView('small', async (app, view) => {
    const page = view.pages[1];
    app.click(`explorer.page:${page.id}`);
    await app.waitFor(() => app.ui('overview') === null, 'the page detail did not draw');
    assert.match(app.ui('main').textContent, new RegExp(page.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.strictEqual(app.ui(`explorer.page:${page.id}`).getAttribute('aria-current'), 'page');
    assert.strictEqual(app.ui('explorer.overview').getAttribute('aria-current'), null);
    app.click('explorer.overview');
    await app.waitFor(() => app.ui('overview') !== null, 'the overview did not draw');
}));

test('a view with no pages says none and keeps the overview', () => withView('empty', async (app) => {
    assert.strictEqual(app.ui('explorer.heading').textContent, 'Pages (0)');
    assert.match(app.ui('explorer').textContent, /none/);
    assert.ok(app.ui('overview'));
}));

test('a new file starts at the overview', () => withView('small', async (app) => {
    app.click(`explorer.page:${parse('small').pages[0].id}`);
    await app.waitFor(() => app.ui('overview') === null, 'no page');
    await app.load('sections');
    await app.waitFor(() => app.ui('overview') !== null, 'the new file did not start at the overview');
}));

test('the header shows the title and no badge', () => withView('small', async (app, view) => {
    assert.strictEqual(app.ui('header.title').textContent, view.title);
    assert.strictEqual(app.ui('header.badge'), null);
}));

test('hostile text is text: no image, no script of the data, no event attribute, no active link, on every page', () => withView('hostile', async (app, view) => {
    const check = (where) => {
        assert.strictEqual(app.document.querySelectorAll('img').length, 0, where);
        assert.strictEqual(app.document.querySelectorAll('[onerror],[onclick],[onload]').length, 0, where);
        assert.strictEqual(app.document.querySelectorAll('a[href^="javascript:"],a[href^="data:"]').length, 0, where);
        assert.ok(!/<img|<script>alert/i.test(app.document.getElementById('root').innerHTML), where);
        for (const script of app.document.querySelectorAll('script')) assert.ok(script.hasAttribute('src'), `${where}: a script without src`);
    };
    check('overview');
    for (const page of view.pages) {
        app.click(`explorer.page:${page.id}`);
        await app.waitFor(() => app.ui('overview') === null, `no detail for ${page.id}`);
        check(page.id);
    }
    assert.ok(app.ui('header.title').textContent.length > 0);
}));

const INTERACTIVE = 'button, a, input, select, textarea, summary';

test('every interactive element on the overview and on every page of small has a data-ui-id', () => withView('small', async (app, view) => {
    const missing = () => [...app.document.querySelectorAll(INTERACTIVE)].filter((element) => !element.hasAttribute('data-ui-id')).map((element) => element.outerHTML.slice(0, 80));
    assert.deepStrictEqual(missing(), []);
    for (const page of view.pages) {
        app.click(`explorer.page:${page.id}`);
        await app.waitFor(() => app.ui('overview') === null, `no detail for ${page.id}`);
        assert.deepStrictEqual(missing(), [], page.id);
    }
}));

test('on a page with 40 changed files the toggle shows all rows and back, in the real DOM', () => withView('hub', async (app, view) => {
    const page = view.pages.find((p) => p.changed_files.length === 40);
    app.click(`explorer.page:${page.id}`);
    await app.waitFor(() => app.ui('page-detail.view.tables') !== null, 'no page detail');
    app.click('page-detail.view.tables');
    await app.waitFor(() => app.ui('page-detail.changed-files.toggle') !== null, 'no toggle');
    const rows = () => app.document.querySelectorAll('.impact-viewer__page-detail__section')[0].querySelectorAll('tbody tr').length;
    assert.strictEqual(rows(), 15);
    assert.match(app.ui('page-detail.changed-files.toggle').textContent, /\+25 more/);
    app.click('page-detail.changed-files.toggle');
    await app.waitFor(() => rows() === 40, 'the rows did not open');
    assert.match(app.ui('page-detail.changed-files.toggle').textContent, /show fewer/);
    app.click('page-detail.changed-files.toggle');
    await app.waitFor(() => rows() === 15, 'the rows did not close');
}));

test('the next page starts with its rows closed', () => withView('hub', async (app, view) => {
    const page = view.pages.find((p) => p.changed_files.length === 40);
    const other = view.pages.find((p) => p.id !== page.id);
    app.click(`explorer.page:${page.id}`);
    await app.waitFor(() => app.ui('page-detail.view.tables') !== null, 'no page detail');
    app.click('page-detail.view.tables');
    await app.waitFor(() => app.ui('page-detail.changed-files.toggle') !== null, 'no toggle');
    app.click('page-detail.changed-files.toggle');
    await app.waitFor(() => /show fewer/.test(app.ui('page-detail.changed-files.toggle').textContent), 'the rows did not open');
    app.click(`explorer.page:${other.id}`);
    await app.waitFor(() => app.ui('page-detail.changed-files.toggle') === null, 'the other page did not draw');
    app.click(`explorer.page:${page.id}`);
    await app.waitFor(() => app.ui('page-detail.view.tables') !== null, 'no page detail again');
    assert.strictEqual(app.ui('page-detail.view.chart').getAttribute('aria-pressed'), 'true');
    app.click('page-detail.view.tables');
    await app.waitFor(() => app.ui('page-detail.changed-files.toggle') !== null, 'no toggle again');
    assert.match(app.ui('page-detail.changed-files.toggle').textContent, /\+25 more/);
}));

test('a trace chain opens and closes in the real DOM', () => withView('small', async (app, view) => {
    const page = view.pages.find((p) => p.trace.length > 0);
    app.click(`explorer.page:${page.id}`);
    await app.waitFor(() => app.ui('page-detail.trace.1') !== null, 'no chain');
    const details = app.ui('page-detail.trace.1').parentElement;
    assert.strictEqual(details.open, false);
    app.click('page-detail.trace.1');
    assert.strictEqual(details.open, true);
}));

test('a second good file starts at the overview, with no copy feedback of the first', () => withView('small', async (app, view) => {
    app.click('tests.automation:all.copy');
    await app.waitFor(() => app.ui('tests.automation:all.feedback') !== null, 'no feedback');
    app.click(`explorer.page:${view.pages[0].id}`);
    await app.waitFor(() => app.ui('overview') === null, 'no page');
    await app.load('sections');
    await app.waitFor(() => app.ui('overview') !== null, 'the new file did not start at the overview');
    assert.strictEqual(app.ui('tests.automation:all.feedback'), null);
}));

test('the same file loaded again also starts clean', () => withView('small', async (app, view) => {
    app.click('tests.automation:all.copy');
    await app.waitFor(() => app.ui('tests.automation:all.feedback') !== null, 'no feedback');
    app.click(`explorer.page:${view.pages[0].id}`);
    await app.waitFor(() => app.ui('overview') === null, 'no page');
    await app.load('small');
    await app.waitFor(() => app.ui('overview') !== null, 'the same file did not start at the overview');
    assert.strictEqual(app.ui('tests.automation:all.feedback'), null);
}));

test('there is no top bar: the title opens the left column, then the list, then the drop zone; the right column is apart', () => withView('small', async (app, view) => {
    const side = app.ui('side');
    assert.strictEqual([...app.document.querySelectorAll('header')].filter((element) => !app.ui('main').contains(element)).length, 1);
    assert.ok(side.contains(app.ui('header')));
    const parts = [...side.children].map((element) => element.getAttribute('data-ui-id') || element.className);
    assert.deepStrictEqual(parts, ['header', 'impact-viewer__side-list', 'file-loader']);
    assert.ok(side.querySelector('[data-ui-id="explorer"]'));
    assert.ok(side.contains(app.ui('file-loader.picker')));
    assert.ok(!side.contains(app.ui('main')));
    assert.strictEqual(app.ui('header.title').textContent, view.title);
    assert.match(app.ui('file-loader').textContent, /drop file here to open/);
    assert.strictEqual(app.ui('main').tagName, 'MAIN');
}));

test('the drop zone of the left column opens a file too', () => withView('small', async (app) => {
    app.pick(app.file('sections.json', JsdomHarness.fixtureText('sections')));
    await app.waitFor(() => app.ui('header.title').textContent === parse('sections').title, 'the zone did not load the file');
}));

test('a file that fails shows its problem on the empty page, with the zone to try another', () => withView('small', async (app) => {
    await app.load('missing_field');
    assert.ok(app.ui('empty').contains(app.ui('problem')));
    assert.ok(app.ui('empty').contains(app.ui('file-loader.picker')));
    assert.strictEqual(app.ui('side'), null);
}));

test('the css keeps the left column in place and gives the right column its own scroll', () => {
    const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', '..', 'widgets', 'impact_viewer.css'), 'utf8');
    const main = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', '..', 'widgets', 'impact_viewer__main.css'), 'utf8');
    const rule = (source, selector) => {
        const start = source.indexOf(`${selector} {`);
        assert.ok(start >= 0, selector);
        return source.slice(start, source.indexOf('}', start));
    };
    assert.match(rule(css, '.impact-viewer__side'), /height: 100vh/);
    assert.match(rule(css, '.impact-viewer__side'), /overflow: hidden/);
    assert.match(rule(css, '.impact-viewer__side-list'), /overflow-y: auto/);
    assert.match(rule(main, '.impact-viewer__main'), /height: 100vh/);
    assert.match(rule(main, '.impact-viewer__main'), /overflow-y: auto/);
});

test('the page shows its environments in the order of the file; copy gives feedback on its row; a page with none shows no table', () => withView('small', async (app, view) => {
    const withRows = view.pages[0];
    app.click(`explorer.page:${withRows.id}`);
    await app.waitFor(() => app.ui('page-detail.environments') !== null, 'the environments table did not draw');
    const rows = app.document.querySelectorAll('[data-ui-id^="page-detail.environments."][data-ui-id$=".copy"]');
    assert.strictEqual(rows.length, withRows.environments.length);
    assert.strictEqual(app.ui('page-detail.environments.0.link').getAttribute('target'), '_blank');
    assert.strictEqual(app.ui('page-detail.environments.1.link'), null);
    app.window.navigator.clipboard = { writeText: async () => {} };
    app.click('page-detail.environments.1.copy');
    await app.waitFor(() => app.ui('page-detail.environments.1.feedback') !== null, 'no feedback after the copy');
    assert.strictEqual(app.ui('page-detail.environments.0.feedback'), null);
    const none = view.pages.find((page) => page.environments.length === 0);
    assert.ok(none, 'the fixture has a page with no environments');
    app.click(`explorer.page:${none.id}`);
    await app.waitFor(() => app.ui('page-detail.environments') === null, 'the table stayed');
}));
