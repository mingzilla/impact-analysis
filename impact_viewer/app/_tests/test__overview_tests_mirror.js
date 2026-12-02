const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
require('./load_app_classes.js');
Object.assign(globalThis, require('../../widgets/impact_viewer__overview__tests.util.js'));
const Dom = require('../../widgets/impact_viewer__overview__tests__dom.js');

const view = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'view_contract', 'fixtures', `${name}.json`), 'utf8'));
const mirrorOf = (data, done = '', how = '') => ImpactViewerOverviewTestsDataMirror.from(ImpactViewerOverviewTestsGuard.fromDeps([data.tests, data.pages, new ImpactViewerOverviewTestsTempData(done, how)]));

test('the groups are the automation tests and the api tests, each with its combined command and note', () => {
    const data = view('small');
    const mirror = mirrorOf(data);
    assert.deepStrictEqual(mirror.groups.map((g) => g.id), ['automation', 'api']);
    assert.strictEqual(mirror.groups[0].all.command, data.tests.automation_command);
    assert.strictEqual(mirror.groups[0].all.note, data.tests.automation_note);
    assert.strictEqual(mirror.groups[1].all.command, data.tests.api_command);
    assert.strictEqual(mirror.groups[1].all.note, data.tests.api_note);
});

test('a test row has its command or its note as the file gives them, and its pages by name', () => {
    const data = view('small');
    const names = new Map(data.pages.map((p) => [p.id, p.name]));
    data.tests.automation.forEach((test, index) => {
        const row = mirrorOf(data).groups[0].rows[index];
        assert.strictEqual(row.name, test.name);
        assert.strictEqual(row.command, test.command);
        assert.strictEqual(row.note, test.note);
        assert.deepStrictEqual(row.pages.map((p) => p.name), test.pages.map((id) => names.get(id)));
    });
});

test('a test with no pages has none', () => {
    const data = view('sparse_page');
    const rows = mirrorOf(data).groups.flatMap((g) => g.rows).filter((row) => row.pages.length === 0);
    assert.ok(rows.length > 0);
});

test('the feedback is on the row that was copied, in words the page owns', () => {
    const data = view('small');
    const copied = mirrorOf(data, 'automation:0', 'copied');
    assert.strictEqual(copied.groups[0].rows[0].feedback, 'copied');
    assert.strictEqual(copied.groups[0].rows[1].feedback, '');
    assert.strictEqual(mirrorOf(data, 'automation:all', 'selected').groups[0].all.feedback, 'selected: press Ctrl+C');
    assert.strictEqual(mirrorOf(data, 'automation:0', '__proto__').groups[0].rows[0].feedback, '');
});

function fakeWindow(clipboard) {
    const calls = [];
    const selection = { removeAllRanges() { calls.push('clear'); }, addRange() { calls.push('add'); } };
    return {
        calls,
        navigator: clipboard === undefined ? {} : { clipboard },
        isSecureContext: true,
        getSelection: () => selection,
        document: { createRange: () => ({ selectNodeContents() { calls.push('range'); } }) },
    };
}

test('copy writes to the clipboard when there is one', async () => {
    const written = [];
    const window = fakeWindow({ writeText: async (text) => written.push(text) });
    assert.strictEqual(await Dom.copy(window, 'cmd', {}), 'copied');
    assert.deepStrictEqual(written, ['cmd']);
    assert.deepStrictEqual(window.calls, []);
});

test('with no clipboard the text is selected instead', async () => {
    const window = fakeWindow(undefined);
    assert.strictEqual(await Dom.copy(window, 'cmd', {}), 'selected');
    assert.deepStrictEqual(window.calls, ['range', 'clear', 'add']);
});

test('a clipboard that refuses also falls back to the selection', async () => {
    const window = fakeWindow({ writeText: async () => { throw new Error('denied'); } });
    assert.strictEqual(await Dom.copy(window, 'cmd', {}), 'selected');
    assert.deepStrictEqual(window.calls, ['range', 'clear', 'add']);
});

test('a page that says it is not a secure context does not use the clipboard', async () => {
    const window = fakeWindow({ writeText: async () => { throw new Error('must not be called'); } });
    window.isSecureContext = false;
    assert.strictEqual(await Dom.copy(window, 'cmd', {}), 'selected');
});
