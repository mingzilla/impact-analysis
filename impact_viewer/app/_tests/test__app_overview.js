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

const summaryOf = (view) => view.overview_sections.find((section) => section.page_section_id === 'summary');

test('the summary shows every row, with its header and its footer', () => withView('small', async (app, view) => {
    const text = sectionText(app, 'summary');
    for (const [label, value] of summaryOf(view).content.rows) {
        assert.ok(text.includes(label), label);
        assert.ok(text.includes(value), value);
    }
    assert.strictEqual(app.ui('overview.summary.footer').textContent, summaryOf(view).content.footer);
}));

test('the gaps are listed with their count, and a view with no gap has no gaps section', () => withView('small', async (app, view) => {
    assert.match(app.ui('overview.gaps').querySelector('h3').textContent, new RegExp(`Gaps\\s*${view.gaps.length}`));
    for (const gap of view.gaps) assert.ok(sectionText(app, 'gaps').includes(gap));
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
    await app.load('sparse_page');
    await app.waitFor(() => app.ui('page-table') !== null && app.ui('page-table.sort.coverage').parentElement.getAttribute('aria-sort') === 'none', 'the sort stayed for a new file');
}));

test('the untraced rows show the file, the verdict and the reason, as given', () => withView('small', async (app, view) => {
    const rows = [...app.ui('overview.no_known_impact').querySelectorAll('tbody tr')];
    assert.strictEqual(rows.length, view.untraced.length);
    rows.forEach((row, index) => {
        assert.deepStrictEqual([...row.querySelectorAll('td')].map((td) => td.textContent), [view.untraced[index].file, view.untraced[index].verdict, view.untraced[index].reason]);
    });
    assert.match(app.ui('overview.no_known_impact').querySelector('h3').textContent, new RegExp(`Code changes with no known impact\\s*${view.untraced.length}`));
}));

test('a view with nothing untraced and no pages says none in each place, and has no gaps section', () => withView('empty', async (app) => {
    assert.match(sectionText(app, 'no_known_impact'), /none/);
    assert.strictEqual(app.ui('overview.gaps'), null);
    assert.match(sectionText(app, 'automation_coverage'), /none/);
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
    assert.strictEqual(app.ui('overview.summary.footer').textContent, '<b>footer</b>');
}));

test('a view with no pages says none once under Pages, not twice', () => withView('empty', async (app) => {
    const none = [...app.ui('overview.automation_coverage').querySelectorAll('p')].filter((p) => p.textContent === 'none');
    assert.strictEqual(none.length, 1);
}));

test('the overview sections come in the order of the list of the file', () => withView('small', async (app, view) => {
    const ids = [...app.ui('overview').children].map((section) => section.getAttribute('data-ui-id'));
    assert.deepStrictEqual(ids.slice(1), view.overview_sections.map((section) => `overview.${section.page_section_id}`));
}));

test('a view that leaves sections out draws only the sections of its list', () => withView('sections', async (app, view) => {
    await app.load('small');
    const small = parse('small');
    assert.ok(small.overview_sections.length > 0);
    await app.load('sections');
    await app.waitFor(() => app.ui('overview') !== null && app.ui('overview.team_notes') !== null, 'the sections file did not load');
    const ids = [...app.ui('overview').children].map((section) => section.getAttribute('data-ui-id'));
    assert.deepStrictEqual(ids.slice(1), view.overview_sections.map((section) => `overview.${section.page_section_id}`).filter((id) => id !== 'overview.gaps' || view.gaps.length > 0));
}));

test('the section of the charts is named Pages affected by the code changes', () => withView('small', async (app) => {
    assert.strictEqual(app.ui('overview.pages_affected').querySelector('h3').textContent, 'Pages affected by the code changes');
    assert.ok(![...app.ui('overview').querySelectorAll('h3')].some((h) => h.textContent.trim() === 'Charts'));
}));

test('the legend of a chart starts with code changes, and the page says edited nowhere in its words', () => withView('small', async (app) => {
    const legend = app.ui('overview.pages_affected').querySelector('.impact-viewer__flow__legend');
    assert.match(legend.querySelector('li').textContent, /^code changes$/);
    assert.ok(!/\bedited\b/.test(app.ui('overview').textContent));
}));

test('the list has no filter', () => withView('small', async (app, view) => {
    assert.strictEqual(app.ui('explorer.filter'), null);
    assert.strictEqual(app.ui('explorer').querySelectorAll('input').length, 0);
    assert.strictEqual(app.uiAll('explorer.page:').length, view.pages.length);
}));

test('each built-in section of the overview has the title of the file and the statement of the page', () => withView('small', async (app, view) => {
    const statements = ImpactViewerOverviewWords.STATEMENTS;
    for (const id of ['pages_affected', 'automation_coverage', 'gaps', 'tests_to_run', 'excluded', 'no_known_impact']) {
        const section = app.ui(`overview.${id}`);
        const given = view.overview_sections.find((item) => item.page_section_id === id);
        assert.strictEqual(section.querySelector('h3').textContent.replace(/\s*\d+$/, ''), given.title, id);
        assert.strictEqual(app.ui(`overview.${id}.statement`).textContent, statements[id], id);
    }
    assert.strictEqual(app.ui('overview.method'), null);
}));

test('the section of the changes with no known impact explains what the word means, and its three verdicts', () => withView('small', async (app) => {
    const text = app.ui('overview.no_known_impact').textContent;
    assert.match(text, /not the same as no impact/);
    const verdicts = [...app.ui('overview.no_known_impact.verdicts').querySelectorAll('dt')].map((dt) => dt.textContent);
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
    assert.ok(app.ui('overview.no_known_impact.statement'));
    assert.match(app.ui('overview.no_known_impact').textContent, /none/);
}));

test('the summary is a table with its header, one row for each row of the file, and its footer, and holds no gap', () => withView('small', async (app, view) => {
    const content = summaryOf(view).content;
    const header = [...app.ui('overview.summary.table').querySelectorAll('thead th')].map((th) => th.textContent);
    assert.deepStrictEqual(header, content.header);
    const rows = [...app.ui('overview.summary.table').querySelectorAll('tbody tr')].map((row) => [row.querySelector('th').textContent, row.querySelector('td').textContent]);
    assert.deepStrictEqual(rows, content.rows);
    for (const gap of view.gaps) assert.ok(!app.ui('overview.summary').textContent.includes(gap));
    assert.strictEqual(app.ui('overview.summary').querySelector('dl'), null);
}));

test('the how to use section is collapsed and holds its bullets as text', () => withView('small', async (app, view) => {
    const given = view.overview_sections.find((section) => section.page_section_id === 'how_to_use');
    const details = app.ui('overview.how_to_use.details');
    assert.strictEqual(details.open, false);
    assert.strictEqual(app.ui('overview.how_to_use.toggle').textContent, given.title);
    assert.deepStrictEqual([...app.ui('overview.how_to_use.bullets').querySelectorAll('li')].map((li) => li.textContent), given.content);
    app.click('overview.how_to_use.toggle');
    await app.waitFor(() => app.ui('overview.how_to_use.details').open === true, 'the section did not open');
}));

test('a project section that is a table is drawn like the summary, and a section that is not collapsed has a heading', () => withView('small', async (app, view) => {
    const given = view.overview_sections.find((section) => section.page_section_id === 'team_notes');
    assert.strictEqual(app.ui('overview.team_notes').querySelector('h3').textContent, given.title);
    assert.deepStrictEqual([...app.ui('overview.team_notes.table').querySelectorAll('thead th')].map((th) => th.textContent), given.content.header);
    assert.strictEqual(app.ui('overview.team_notes.footer'), null);
}));

test('the references sit in the row of the Overview heading, in order, with their hover text, and only an http or https link is a link', () => withView('small', async (app, view) => {
    const row = app.ui('overview.title-row');
    assert.strictEqual(row.firstElementChild.textContent, 'Overview');
    const items = [...app.ui('overview.references').querySelectorAll('li > *')];
    assert.deepStrictEqual(items.map((item) => item.textContent), view.references.map((reference) => reference.label));
    assert.strictEqual(items[0].tagName, 'A');
    assert.strictEqual(items[0].getAttribute('href'), view.references[0].link);
    assert.strictEqual(items[0].getAttribute('title'), view.references[0].title);
    assert.strictEqual(items[0].getAttribute('rel'), 'noopener noreferrer');
    assert.strictEqual(items[1].tagName, 'SPAN');
    await app.load('hostile');
    await app.waitFor(() => app.ui('overview.references') !== null, 'no references of the hostile file');
    const hostile = [...app.ui('overview.references').querySelectorAll('li > *')];
    assert.strictEqual(hostile[0].tagName, 'SPAN');
    assert.strictEqual(hostile[0].getAttribute('href'), null);
    assert.ok(hostile[0].textContent.includes('<script>'));
    assert.strictEqual(hostile[1].tagName, 'A');
}));

test('a view with no reference has no list of references', () => withView('empty', async (app) => {
    assert.strictEqual(app.ui('overview.references'), null);
}));

test('the gaps are their own section after the pages table, one note for each gap of the file, and no section when the file has none', () => withView('small', async (app, view) => {
    const after = app.ui('overview.automation_coverage').nextElementSibling;
    assert.strictEqual(after, app.ui('overview.gaps'));
    assert.deepStrictEqual([...app.ui('overview.gaps').querySelectorAll('li')].map((li) => li.textContent), view.gaps);
    assert.ok(app.ui('overview.gaps.statement'));
    await app.load('sparse_page');
    await app.waitFor(() => app.ui('overview') !== null && app.ui('overview.gaps') === null, 'the empty gaps section is still shown');
    assert.strictEqual(app.ui('overview.automation_coverage').nextElementSibling, app.ui('overview.tests_to_run'));
}));
