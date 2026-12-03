const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
require('./load_app_classes.js');

const view = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'view_contract', 'fixtures', `${name}.json`), 'utf8'));
const Mirror = ImpactViewerOverviewPageTableDataMirror;
const Temp = (column = '', direction = 'ascending') => ({ column, direction });

const guardOf = (data, sort = Temp()) => ImpactViewerOverviewPageTableGuard.fromDeps([data.pages, data.row_columns, sort.column, sort.direction]);
const names = (data, tempData) => Mirror.from(guardOf(data, tempData)).rows.map((row) => row.name);
const page = (name, coverage, row) => ({ id: name, name, coverage, row: { apis: '0', api_tests: '0', components: '0', ui_tests: '0', ...row } });
const synthetic = (pages) => ({ pages, row_columns: ['apis', 'api_tests'] });

test('without a sort the pages keep the order of the file', () => {
    const data = view('small');
    assert.deepStrictEqual(names(data), data.pages.map((p) => p.name));
});

test('the headers are the row_columns of the file in its order, then the page and the coverage', () => {
    const data = view('scale');
    assert.deepStrictEqual(Mirror.from(guardOf(data)).headers.map((h) => h.label), ['APIs', 'Affects: Components', 'Affects: Pages', 'Automation Coverage']);
    const small = view('small');
    assert.deepStrictEqual(Mirror.from(guardOf(small)).headers.map((h) => h.label), ['APIs', 'API tests', 'Affects: Components', 'UI tests', 'Affects: Pages', 'Automation Coverage']);
});

test('a row has its cells in the order of the row_columns, as the file gives them', () => {
    const data = view('small');
    const row = Mirror.from(guardOf(data)).rows[0];
    assert.deepStrictEqual(row.cells.map((cell) => cell.text), data.row_columns.map((key) => data.pages[0].row[key]));
});

test('a click sorts ascending, the same click again descending, another column starts ascending', () => {
    const first = Mirror.next(guardOf({ pages: [], row_columns: [] }), 'name');
    assert.deepStrictEqual(first, { sortColumn: 'name', sortDirection: 'ascending' });
    const second = Mirror.next(guardOf({ pages: [], row_columns: [] }, Temp('name', 'ascending')), 'name');
    assert.strictEqual(second.sortDirection, 'descending');
    const other = Mirror.next(guardOf({ pages: [], row_columns: [] }, Temp('name', 'descending')), 'coverage');
    assert.deepStrictEqual(other, { sortColumn: 'coverage', sortDirection: 'ascending' });
});

test('the sorted header says so and the others say none', () => {
    const headers = Mirror.from(guardOf(view('small'), Temp('coverage', 'descending'))).headers;
    assert.deepStrictEqual(headers.map((h) => h.sort), headers.map((h) => (h.id === 'coverage' ? 'descending' : 'none')));
});

test('sorting by coverage groups the pages that have none together', () => {
    const data = synthetic([page('b', 'yes'), page('a', 'no'), page('c', 'yes'), page('d', 'no')]);
    assert.deepStrictEqual(names(data, Temp('coverage', 'ascending')), ['a', 'd', 'b', 'c']);
    assert.deepStrictEqual(names(data, Temp('coverage', 'descending')), ['b', 'c', 'a', 'd']);
});

test('a text such as "10 of 12" sorts by its number, not letter by letter', () => {
    const data = synthetic([page('p9', 'yes', { api_tests: '9 of 12' }), page('p10', 'yes', { api_tests: '10 of 12' }), page('p2', 'yes', { api_tests: '2 of 12' })]);
    assert.deepStrictEqual(names(data, Temp('row:api_tests', 'ascending')), ['p2', 'p9', 'p10']);
});

test('sorting is stable and does not change the file', () => {
    const data = synthetic([page('one', 'yes'), page('two', 'yes'), page('three', 'no')]);
    const frozen = JSON.stringify(data);
    Object.freeze(data.pages);
    assert.deepStrictEqual(names(data, Temp('coverage', 'descending')), ['one', 'two', 'three']);
    assert.strictEqual(JSON.stringify(data), frozen);
});

test('an unknown coverage word gets the "no" style, never a class made from the data', () => {
    const data = synthetic([page('x', '__proto__')]);
    assert.strictEqual(Mirror.from(guardOf(data)).rows[0].coverageModifier, 'no');
});

test('a row key that the labels do not know is shown as it is', () => {
    const data = { pages: [page('a', 'yes', { other: 'z' })], row_columns: ['other'] };
    assert.strictEqual(Mirror.from(guardOf(data)).headers[0].label, 'other');
});

const overviewGuard = (data, untraced = data.untraced) => ImpactViewerOverviewGuard.fromDeps([data.overview_sections, data.references, data.gaps, untraced, data.flows, data.excluded, data.excluded_help]);

test('the overview mirror: sections, references, gaps and untraced rows as the file gives them', () => {
    const data = view('small');
    const mirror = ImpactViewerOverviewDataMirror.from(overviewGuard(data));
    assert.deepStrictEqual(mirror.sections.map((s) => [s.id, s.title, s.style, s.collapsed]), data.overview_sections.map((s) => [s.page_section_id, s.title, s.display_style, s.is_collapsed]));
    const summary = mirror.sections.find((s) => s.id === 'summary');
    assert.deepStrictEqual(summary.table.header.map((c) => c.text), data.overview_sections.find((s) => s.page_section_id === 'summary').content.header);
    assert.deepStrictEqual(summary.table.rows.map((r) => r.cells.map((c) => c.text)), data.overview_sections.find((s) => s.page_section_id === 'summary').content.rows);
    assert.strictEqual(summary.table.footer, data.overview_sections.find((s) => s.page_section_id === 'summary').content.footer);
    assert.deepStrictEqual(mirror.sections.find((s) => s.id === 'how_to_use').bullets.map((b) => b.text), data.overview_sections.find((s) => s.page_section_id === 'how_to_use').content);
    assert.deepStrictEqual(mirror.references.map((r) => [r.label, r.link, r.title]), data.references.map((r) => [r.label, r.link, r.title]));
    assert.deepStrictEqual(mirror.gaps.map((g) => g.text), data.gaps);
    assert.deepStrictEqual(mirror.untracedRows.map((r) => [r.file, r.reason, r.verdict]), data.untraced.map((u) => [u.file, u.reason, u.verdict]));
    assert.deepStrictEqual(mirror.untracedRows.map((r) => r.modifier), ['not-followed', 'likely-dead', 'maybe-external']);
    assert.deepStrictEqual(mirror.excludedRows.map((r) => [r.file, r.reason, r.users, r.threshold]), data.excluded.map((e) => [e.file, e.reason, e.users, e.threshold]));
    assert.strictEqual(mirror.uiState.excludedCount, data.excluded.length);
    assert.deepStrictEqual(mirror.excludedHelp.map((h) => [h.title, h.reasons.map((r) => [r.reason, r.level, r.meaning])]), data.excluded_help.map((h) => [h.title, h.reasons.map((r) => [r.reason, r.level, r.meaning])]));
});

test('an unknown verdict word gets the not-followed style', () => {
    const data = view('small');
    const untraced = [{ file: 'f', reason: 'r', verdict: '__proto__' }];
    const mirror = ImpactViewerOverviewDataMirror.from(overviewGuard(data, untraced));
    assert.strictEqual(mirror.untracedRows[0].modifier, 'not-followed');
});

test('only a link that starts with http or https is a link of a reference, any other is null and drawn as text', () => {
    const openable = ImpactViewerOverviewDataMirror.openable;
    assert.strictEqual(openable('https://a.b/c'), 'https://a.b/c');
    assert.strictEqual(openable('http://a.b'), 'http://a.b');
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//a.b', 'ftp://a.b', ' https://a.b', 'HTTPS://A.B', null, 5, undefined]) assert.strictEqual(openable(bad), null, String(bad));
});
