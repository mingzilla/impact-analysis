const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { root, detail, walk } = require('./load_widgets.js');

const Mirror = globalThis.ImpactViewerPageDetailDataMirror;
const Temp = globalThis.ImpactViewerPageDetailTempData;
const load = (name) => JSON.parse(fs.readFileSync(path.join(root, '..', 'view_contract', 'fixtures', `${name}.json`), 'utf8'));

function render(page, open = [], view = 'tables') {
    const mirror = Mirror.from(page, new Temp(open, view));
    return { mirror, ...walk(detail.ImpactViewerPageDetailView({ mirror, onToggle: () => {} })) };
}

const page = (name, id) => load(name).pages.find((p) => p.id === id);
const withChanges = (count) => ({ ...load('small').pages[0], changed_files: Array.from({ length: count }, (_, i) => ({ label: `f${i}`, file: `src/f${i}`, symbol: null, change: 'edited', level: 'file', level_label: 'file level' })) });
const buttons = (r) => r.elements.filter((e) => e.type === 'button' && String(e.props.className).includes('page-detail__toggle'));

test('every section of a page is drawn with its rows', () => {
    const { text } = render(page('small', 'invoices'));
    for (const word of ['Changed files', 'Apis', 'Components', 'Automation features', 'Trace', 'InvoiceService.x#GetTotals', 'invoiceSummary', 'InvoiceDashboard', 'driven.feature']) assert.ok(text.includes(word), word);
});

test('an empty page draws all five sections, each saying none', () => {
    const r = render(load('sparse_page').pages[0]);
    for (const heading of ['Changed files', 'Apis', 'Components', 'Automation features', 'Trace']) assert.ok(r.text.includes(heading), heading);
    const nones = r.elements.filter((e) => e.props.className === 'impact-viewer__page-detail__none');
    assert.strictEqual(nones.length, 5);
});

test('unknown coverage is drawn as the word unknown with the unknown class, never as no', () => {
    const r = render(page('small', 'orders'));
    const spans = r.elements.filter((e) => String(e.props.className).startsWith('impact-viewer__page-detail__coverage '));
    const cells = spans.filter((s) => s.props.className.endsWith('--unknown'));
    assert.ok(cells.length >= 2);
    for (const cell of cells) assert.strictEqual(cell.props.children, 'unknown');
    assert.ok(!r.elements.some((e) => e.props.className === 'impact-viewer__page-detail__coverage impact-viewer__page-detail__coverage--no' && e.props.children === 'unknown'));
});

test('the cap: 15 rows have no button, 16 show one hidden row, expanded shows all with show fewer', () => {
    assert.strictEqual(buttons(render(withChanges(15))).length, 0);
    const sixteen = render(withChanges(16));
    assert.strictEqual(sixteen.mirror.uiState.changedFiles.rows.length, 15);
    assert.strictEqual(buttons(sixteen).length, 1);
    assert.match(sixteen.text, /\+ 16 more|\+ ?1 more|\+/);
    assert.strictEqual(sixteen.mirror.uiState.changedFiles.hidden, 1);
    const open = render(withChanges(16), ['changed-files']);
    assert.strictEqual(open.mirror.uiState.changedFiles.rows.length, 16);
    assert.ok(open.text.includes('show fewer'));
    const exactOpen = render(withChanges(15), ['changed-files']);
    assert.strictEqual(buttons(exactOpen).length, 0);
});

test('forty changed files show fifteen and +25 more', () => {
    const hub = load('hub').pages.find((p) => p.changed_files.length === 40);
    const r = render(hub);
    assert.strictEqual(r.mirror.uiState.changedFiles.rows.length, 15);
    assert.strictEqual(r.mirror.uiState.changedFiles.hidden, 25);
});

test('an empty chain draws empty chain and does not crash', () => {
    const empty = { ...load('small').pages[0], trace: [[]] };
    assert.ok(render(empty).text.includes('empty chain'));
});

test('a reason of null is an empty cell and no routes is an empty text', () => {
    const base = load('small').pages[0];
    const r = render({ ...base, urls: [], automation: [{ name: 'a.feature', reason: null }] });
    assert.strictEqual(r.mirror.uiState.routes, '');
    assert.strictEqual(r.mirror.uiState.automationRows[0].reason, '');
});

test('hostile text stays text: no html prop, no style, no event string, only http links', () => {
    const view = load('hostile');
    let links = 0;
    for (const p of view.pages) {
        const r = render(p);
        assert.ok(r.text.includes(p.name));
        for (const element of r.elements) {
            for (const [key, value] of Object.entries(element.props)) {
                assert.notStrictEqual(key, 'dangerouslySetInnerHTML');
                assert.ok(!['style', 'src', 'srcDoc'].includes(key) || element.type !== 'img', key);
                if (/^on/i.test(key)) assert.strictEqual(typeof value, 'function');
            }
            if (element.type === 'a') {
                links += 1;
                assert.match(element.props.href, /^https?:\/\//);
                assert.strictEqual(element.props.title, element.props.href);
            }
        }
    }
    assert.ok(links >= 1, 'the hostile fixture has one page with a good link');
    assert.ok(view.pages.some((p) => p.environments.some((e) => e.link && !/^https?:/.test(e.link))));
});

const copyButtons = (r) => r.elements.filter((e) => e.type === 'button' && /^page-detail\.environments\.\d+\.copy$/.test(e.props['data-ui-id']));
const byId = (r, id) => r.elements.find((e) => e.props['data-ui-id'] === id);

test('the environments table has one row for each entry, in the order of the file, each with a copy button', () => {
    const p = page('small', 'invoices');
    const r = render(p);
    assert.ok(r.text.includes('Open in'));
    assert.deepStrictEqual(r.mirror.uiState.environments.map((row) => [row.name, row.url]), p.environments.map((e) => [e.name, e.url]));
    p.environments.forEach((e, index) => {
        assert.ok(byId(r, `page-detail.environments.${index}.copy`), `copy ${index}`);
        assert.ok(r.text.includes(e.url), e.url);
    });
    assert.strictEqual(copyButtons(r).length, p.environments.length);
});

test('a url with a link opens in a new tab, a url with no link is text, and both have the copy button', () => {
    const r = render(page('small', 'invoices'));
    const opened = byId(r, 'page-detail.environments.0.link');
    assert.strictEqual(opened.type, 'a');
    assert.strictEqual(opened.props.target, '_blank');
    assert.strictEqual(opened.props.rel, 'noopener noreferrer');
    assert.strictEqual(opened.props.href, 'https://alpha.example.test/invoices');
    const plain = byId(r, 'page-detail.environments.1.text');
    assert.ok(plain && plain.type === 'span');
    assert.ok(!byId(r, 'page-detail.environments.1.link'));
    assert.ok(byId(r, 'page-detail.environments.0.copy') && byId(r, 'page-detail.environments.1.copy'));
});

test('a page with no environments has no table and no heading', () => {
    const r = render({ ...page('small', 'orders'), environments: [] });
    assert.ok(!r.text.includes('Open in'));
    assert.ok(!byId(r, 'page-detail.environments'));
});

test('the copy feedback is on the row that was copied, from a fixed list of words', () => {
    const p = page('small', 'invoices');
    const row = (how, key) => Mirror.from(p, new Temp([], 'tables').copied(key, how)).uiState.environments;
    assert.deepStrictEqual(row('copied', '1').map((e) => e.feedback), ['', 'copied', '', '']);
    assert.strictEqual(row('selected', '0')[0].feedback, 'selected: press Ctrl+C');
    assert.strictEqual(row('<img>', '0')[0].feedback, '');
});

test('coverage in a class name is a word from a fixed list', () => {
    for (const bad of ['x y', '"><img>', 'yes no', '__proto__', 'constructor']) assert.strictEqual(Mirror.coverageClass(bad), 'unknown', bad);
    for (const good of ['yes', 'no', 'unknown']) assert.strictEqual(Mirror.coverageClass(good), good);
});

test('safeLink accepts http and https in any case and nothing else', () => {
    for (const ok of ['https://a.test/x', 'http://a.test', 'HTTPS://A.TEST']) assert.strictEqual(Mirror.safeLink(ok), ok);
    for (const bad of ['javascript:alert(1)', 'data:text/html,<b>x</b>', '//a.test', ' https://a.test', '\thttps://a.test', 'HTTPS ://x', '', null, 5, undefined]) assert.strictEqual(Mirror.safeLink(bad), null, String(bad));
});

test('a link opens in a new tab with noopener', () => {
    const link = render(page('small', 'invoices')).elements.find((e) => e.type === 'a');
    assert.strictEqual(link.props.target, '_blank');
    assert.match(link.props.rel, /noopener/);
});

test('the file name is the hover title of a changed file', () => {
    const r = render(page('small', 'invoices'));
    assert.ok(r.elements.some((e) => e.type === 'td' && e.props.title === 'src/billing/InvoiceService.x'));
});

test('every page of every valid fixture draws its name and sections', () => {
    for (const name of ['small', 'predicted', 'sparse_page', 'hub', 'hostile', 'scale']) {
        for (const p of load(name).pages) {
            const r = render(p);
            assert.ok(r.text.includes(p.name), `${name} ${p.id}`);
            assert.ok(r.text.includes('Changed files') && r.text.includes('Trace'));
        }
    }
});

test('the page is not mutated and a mirror is frozen', () => {
    const p = JSON.parse(JSON.stringify(load('small').pages[2]));
    const before = JSON.stringify(p);
    const mirror = Mirror.from(p, new Temp());
    assert.strictEqual(JSON.stringify(p), before);
    assert.ok(Object.isFrozen(mirror));
    assert.throws(() => { 'use strict'; mirror.uiState = {}; });
});

test('the view is the chart by default, tables on request, and a page with no link has the tables only', () => {
    const small = load('small').pages[0];
    assert.strictEqual(Mirror.from(small, new Temp()).uiState.view, 'chart');
    assert.strictEqual(Mirror.from(small, new Temp([], 'tables')).uiState.view, 'tables');
    assert.strictEqual(Mirror.from(small, new Temp([], '__proto__')).uiState.view, 'chart');
    const lone = load('page_flow_no_chain').pages[0];
    const mirror = Mirror.from(lone, new Temp());
    assert.strictEqual(mirror.uiState.hasChart, false);
    assert.strictEqual(mirror.uiState.view, 'tables');
});

test('the swap keeps the lists that were opened, and the next temp data keeps the view', () => {
    const next = new Temp(['apis'], 'chart').viewed('tables');
    assert.deepStrictEqual([...next.open], ['apis']);
    assert.strictEqual(next.view, 'tables');
    assert.strictEqual(next.toggled('apis').view, 'tables');
});

