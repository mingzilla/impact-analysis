const test = require('node:test');
const assert = require('node:assert');
const JsdomHarness = require('./jsdom_harness.js');
require('./load_app_classes.js');

const parse = (name) => JSON.parse(JsdomHarness.fixtureText(name));
const LABELS = { apis: 'APIs', api_tests: 'API tests', components: 'Affects: Components', ui_tests: 'UI tests' };

async function withView(name, run) {
    const app = await JsdomHarness.open();
    try {
        await app.load(name);
        await run(app, parse(name));
    } finally {
        app.close();
    }
}

const rowsOf = (app) => [...app.ui('page-table').querySelectorAll('tbody tr')];
const pageNames = (app) => rowsOf(app).map((row) => row.querySelector('button').textContent);
const sectionText = (app, id) => app.ui(`overview.${id}`).textContent;

test('the summary shows every count, with its label, and the verify line', () => withView('small', async (app, view) => {
    const text = sectionText(app, 'summary');
    for (const count of view.summary.counts) {
        assert.ok(text.includes(count.label), count.label);
        assert.ok(text.includes(count.value), count.value);
    }
    assert.strictEqual(app.ui('overview.verify').textContent, view.summary.verify);
}));

test('the gaps are listed with their count, and a view with no gap has no gaps section', () => withView('small', async (app, view) => {
    assert.match(app.ui('overview.gaps').querySelector('h3').textContent, new RegExp(`Gaps\\s*${view.summary.gaps.length}`));
    for (const gap of view.summary.gaps) assert.ok(sectionText(app, 'gaps').includes(gap));
    await app.load('sparse_page');
    await app.waitFor(() => app.ui('overview') !== null && app.ui('overview.gaps') === null, 'the empty gaps section is still shown');
}));

test('the page table has one row per page, the headers of its row_columns, and the cells as the file gives them', () => withView('small', async (app, view) => {
    assert.deepStrictEqual([...app.ui('page-table').querySelectorAll('thead th')].map((th) => th.textContent.replace(/[▲▼]/g, '').trim()), [...view.row_columns.map((key) => LABELS[key]), 'Affects: Pages', 'Automation Coverage']);
    const rows = rowsOf(app);
    assert.strictEqual(rows.length, view.pages.length);
    rows.forEach((row, index) => {
        const cells = [...row.querySelectorAll('td')].map((td) => td.textContent);
        assert.deepStrictEqual(cells, [...view.row_columns.map((key) => view.pages[index].row[key]), view.pages[index].name, view.pages[index].coverage]);
    });
}));

test('a view whose row_columns leave a column out has no column for it', () => withView('scale', async (app) => {
    const headers = [...app.ui('page-table').querySelectorAll('thead th')].map((th) => th.textContent);
    assert.ok(!headers.some((text) => /api tests|ui tests/.test(text)));
    assert.strictEqual(headers.length, 4);
}));

test('a click on a header sorts the table, again reverses it, and the header says which way', () => withView('small', async (app, view) => {
    app.click('page-table.sort.name');
    const ascending = [...view.pages.map((p) => p.name)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    await app.waitFor(() => pageNames(app).join('|') === ascending.join('|'), 'not sorted ascending');
    assert.strictEqual(app.ui('page-table.sort.name').parentElement.getAttribute('aria-sort'), 'ascending');
    app.click('page-table.sort.name');
    await app.waitFor(() => pageNames(app).join('|') === [...ascending].reverse().join('|'), 'not sorted descending');
    assert.strictEqual(app.ui('page-table.sort.name').parentElement.getAttribute('aria-sort'), 'descending');
    assert.strictEqual(app.ui('page-table.sort.coverage').parentElement.getAttribute('aria-sort'), 'none');
}));

test('sorting by coverage puts the pages with no coverage together', () => withView('small', async (app, view) => {
    app.click('page-table.sort.coverage');
    await app.waitFor(() => app.ui('page-table.sort.coverage').parentElement.getAttribute('aria-sort') === 'ascending', 'not sorted');
    const covered = rowsOf(app).map((row) => [...row.querySelectorAll('td')].pop().textContent);
    assert.deepStrictEqual(covered, [...covered].sort());
}));

test('a click on a page name selects the page: its detail, and the list shows it', () => withView('small', async (app, view) => {
    const page = view.pages[2];
    app.click(`page-table.page:${page.id}`);
    await app.waitFor(() => app.ui('overview') === null, 'the page detail did not draw');
    assert.strictEqual(app.ui(`explorer.page:${page.id}`).getAttribute('aria-current'), 'page');
    assert.match(app.ui('main').textContent, new RegExp(page.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
}));

test('going to a page and back keeps the sort, and a new file clears it', () => withView('small', async (app, view) => {
    app.click('page-table.sort.coverage');
    await app.waitFor(() => app.ui('page-table.sort.coverage').parentElement.getAttribute('aria-sort') === 'ascending', 'not sorted');
    app.click(`explorer.page:${view.pages[0].id}`);
    await app.waitFor(() => app.ui('overview') === null, 'no page');
    app.click('explorer.overview');
    await app.waitFor(() => app.ui('page-table') !== null, 'no overview');
    assert.strictEqual(app.ui('page-table.sort.coverage').parentElement.getAttribute('aria-sort'), 'ascending');
    await app.load('predicted');
    await app.waitFor(() => app.ui('page-table') !== null && app.ui('page-table.sort.coverage').parentElement.getAttribute('aria-sort') === 'none', 'the sort stayed for a new file');
}));

test('the untraced rows show the file, the verdict and the reason, as given', () => withView('small', async (app, view) => {
    const rows = [...app.ui('overview.untraced').querySelectorAll('tbody tr')];
    assert.strictEqual(rows.length, view.untraced.length);
    rows.forEach((row, index) => {
        assert.deepStrictEqual([...row.querySelectorAll('td')].map((td) => td.textContent), [view.untraced[index].file, view.untraced[index].verdict, view.untraced[index].reason]);
    });
    assert.match(app.ui('overview.untraced').querySelector('h3').textContent, new RegExp(`Code changes with no known impact\\s*${view.untraced.length}`));
}));

test('a view with nothing untraced and no pages says none in each place, and has no gaps section', () => withView('empty', async (app) => {
    assert.match(sectionText(app, 'untraced'), /none/);
    assert.strictEqual(app.ui('overview.gaps'), null);
    assert.match(sectionText(app, 'pages'), /none/);
    assert.strictEqual(app.ui('page-table'), null);
}));

test('300 pages sort in under a second', () => withView('scale', async (app) => {
    const started = Date.now();
    app.click('page-table.sort.row:apis');
    await app.waitFor(() => app.ui('page-table.sort.row:apis').parentElement.getAttribute('aria-sort') === 'ascending', 'not sorted');
    assert.strictEqual(rowsOf(app).length, 300);
    assert.ok(Date.now() - started < 1000, `${Date.now() - started} ms`);
}));

test('hostile text in the overview is text', () => withView('hostile', async (app) => {
    const html = app.document.getElementById('root').innerHTML;
    assert.ok(!/<img|<script>alert/i.test(html));
    assert.strictEqual(app.document.querySelectorAll('img, [onerror]').length, 0);
    assert.ok(app.ui('overview.verify').textContent.includes('<script>'));
}));

test('a view with no pages says none once under Pages, not twice', () => withView('empty', async (app) => {
    const none = [...app.ui('overview.pages').querySelectorAll('p')].filter((p) => p.textContent === 'none');
    assert.strictEqual(none.length, 1);
}));

test('the overview sections come in the agreed order: summary, the pages affected by the code changes, the pages, the gaps, the tests, the changes excluded from tracing, the changes with no known impact, how it was built', () => withView('small', async (app) => {
    const ids = [...app.ui('overview').children].map((section) => section.getAttribute('data-ui-id'));
    assert.deepStrictEqual(ids.slice(1), ['overview.summary', 'overview.charts', 'overview.pages', 'overview.gaps', 'overview.tests', 'overview.excluded', 'overview.untraced', 'overview.method']);
}));

test('the section of the charts is named Pages affected by the code changes', () => withView('small', async (app) => {
    assert.strictEqual(app.ui('overview.charts').querySelector('h3').textContent, 'Pages affected by the code changes');
    assert.ok(![...app.ui('overview').querySelectorAll('h3')].some((h) => h.textContent.trim() === 'Charts'));
}));

test('the legend of a chart starts with code changes, and the page says edited nowhere in its words', () => withView('small', async (app) => {
    const legend = app.ui('overview.charts').querySelector('.impact-viewer__flow__legend');
    assert.match(legend.querySelector('li').textContent, /^code changes$/);
    assert.ok(!/\bedited\b/.test(app.ui('overview').textContent));
}));

test('the list has no filter', () => withView('small', async (app, view) => {
    assert.strictEqual(app.ui('explorer.filter'), null);
    assert.strictEqual(app.ui('explorer').querySelectorAll('input').length, 0);
    assert.strictEqual(app.uiAll('explorer.page:').length, view.pages.length);
}));

test('each section of the overview has the name and the statement that the author agreed, from one block of words', () => withView('small', async (app) => {
    const sections = ImpactViewerOverviewWords.SECTIONS;
    for (const id of ['charts', 'pages', 'gaps', 'tests', 'excluded', 'untraced']) {
        const section = app.ui(`overview.${id}`);
        assert.strictEqual(section.querySelector('h3').textContent.replace(/\s*\d+$/, ''), sections[id].title, id);
        assert.strictEqual(app.ui(`overview.${id}.statement`).textContent, sections[id].statement, id);
    }
    assert.strictEqual(app.ui('overview.method.toggle').textContent, sections.method.title);
    assert.strictEqual(app.ui('overview.method').querySelector('p.impact-viewer__overview__statement'), null);
    const headings = [...app.ui('overview').querySelectorAll('h3')].map((h) => h.textContent.replace(/\s*\d+$/, '').trim());
    for (const bad of ['Charts', 'Pages', 'Untraced', 'Tests to rerun']) assert.ok(!headings.includes(bad), bad);
}));

test('the section of the changes with no known impact explains what the word means, and its three verdicts', () => withView('small', async (app) => {
    const text = app.ui('overview.untraced').textContent;
    assert.match(text, /not the same as no impact/);
    const verdicts = [...app.ui('overview.untraced.verdicts').querySelectorAll('dt')].map((dt) => dt.textContent);
    assert.deepStrictEqual(verdicts, ['maybe external', 'likely dead', 'not followed']);
}));

test('the excluded changes are a table of the file, why it is at file level, the files that use it and the threshold, as given', () => withView('small', async (app, view) => {
    const header = [...app.ui('overview.excluded.table').querySelectorAll('thead th')].map((th) => th.textContent);
    assert.deepStrictEqual(header, ['File', 'Why it is file level', 'Used by (files)', 'Threshold']);
    const rows = [...app.ui('overview.excluded.table').querySelectorAll('tbody tr')];
    assert.strictEqual(rows.length, view.excluded.length);
    rows.forEach((row, index) => {
        assert.deepStrictEqual([...row.querySelectorAll('td')].map((td) => td.textContent), [view.excluded[index].file, view.excluded[index].reason, view.excluded[index].users, view.excluded[index].threshold]);
    });
    assert.match(app.ui('overview.excluded').querySelector('h3').textContent, new RegExp(`Changes excluded from tracing\\s*${view.excluded.length}`));
}));

test('the help of a language is collapsed by default, with every reason, its level and its meaning as given', () => withView('small', async (app, view) => {
    const helps = [...app.ui('overview.excluded').querySelectorAll('details')];
    assert.strictEqual(helps.length, view.excluded_help.length);
    helps.forEach((details, index) => {
        assert.strictEqual(details.open, false);
        assert.strictEqual(details.querySelector('summary').textContent, view.excluded_help[index].title);
        assert.deepStrictEqual([...details.querySelectorAll('thead th')].map((th) => th.textContent), ['Reason', 'Level', 'Meaning']);
        const rows = [...details.querySelectorAll('tbody tr')].map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent));
        assert.deepStrictEqual(rows, view.excluded_help[index].reasons.map((r) => [r.reason, r.level, r.meaning]));
    });
}));

test('a view with no help for a language draws no collapsed section', () => withView('empty', async (app) => {
    assert.strictEqual(app.ui('overview.excluded').querySelectorAll('details').length, 0);
}));

test('a view with nothing excluded says none in that section', () => withView('empty', async (app) => {
    assert.ok(app.ui('overview.excluded.statement'));
    assert.match(app.ui('overview.excluded').textContent, /none/);
}));

test('a view with nothing untraced still says what the section is, and none', () => withView('empty', async (app) => {
    assert.ok(app.ui('overview.untraced.statement'));
    assert.match(app.ui('overview.untraced').textContent, /none/);
}));

test('the summary is a table with one row for each count of the file, label then value, and holds no gap', () => withView('small', async (app, view) => {
    const rows = [...app.ui('overview.summary.table').querySelectorAll('tbody tr')].map((row) => [row.querySelector('th').textContent, row.querySelector('td').textContent]);
    assert.deepStrictEqual(rows, view.summary.counts.map((count) => [count.label, count.value]));
    for (const gap of view.summary.gaps) assert.ok(!app.ui('overview.summary').textContent.includes(gap));
    assert.strictEqual(app.ui('overview.summary').querySelector('dl'), null);
}));

test('the gaps are their own section after the pages table, one note for each gap of the file, and no section when the file has none', () => withView('small', async (app, view) => {
    const after = app.ui('overview.pages').nextElementSibling;
    assert.strictEqual(after, app.ui('overview.gaps'));
    assert.deepStrictEqual([...app.ui('overview.gaps').querySelectorAll('li')].map((li) => li.textContent), view.summary.gaps);
    assert.ok(app.ui('overview.gaps.statement'));
    await app.load('sparse_page');
    await app.waitFor(() => app.ui('overview') !== null && app.ui('overview.gaps') === null, 'the empty gaps section is still shown');
    assert.strictEqual(app.ui('overview.pages').nextElementSibling, app.ui('overview.tests'));
}));
