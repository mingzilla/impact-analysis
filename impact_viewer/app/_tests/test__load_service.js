const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
require('./load_app_classes.js');

const fixture = (name) => fs.readFileSync(path.join(__dirname, '..', '..', '..', 'view_contract', 'fixtures', `${name}.json`), 'utf8');

function make(reader) {
    const store = new CentralStore(AppCentralStoreData.create());
    return { store, service: new ImpactViewerLoadService(store, reader), items: () => store.current.impactViewerStoreData.activeItems };
}

const file = (name, text) => ({ name, text });
const reading = { readFile: async (f) => f.text, fetchText: async (url) => fixture('small') };

test('a good file puts the view, its source and the overview in the store', async () => {
    const { service, items } = make(reading);
    await service.loadFile(file('small.json', fixture('small')));
    assert.strictEqual(items().view.title, JSON.parse(fixture('small')).title);
    assert.strictEqual(items().source, 'small.json');
    assert.strictEqual(items().problem, '');
    assert.strictEqual(items().selected, 'overview');
});

test('a failing file clears the view and says why, and a good file clears the problem', async () => {
    const { service, items } = make(reading);
    await service.loadFile(file('small.json', fixture('small')));
    await service.loadFile(file('missing_field.json', fixture('missing_field')));
    assert.strictEqual(items().view, null);
    assert.strictEqual(items().problem, 'missing_field.json: pages[0].apis is missing');
    await service.loadFile(file('predicted.json', fixture('predicted')));
    assert.strictEqual(items().problem, '');
    assert.notStrictEqual(items().view, null);
});

test('text that is not JSON is named', async () => {
    const { service, items } = make(reading);
    await service.loadFile(file('a.json', '{'));
    assert.strictEqual(items().problem, 'a.json: not JSON');
});

test('a file that cannot be read is named, with no view', async () => {
    const { service, items } = make({ readFile: async () => { throw new Error('x'); }, fetchText: async () => '' });
    await service.loadFile(file('a.json', ''));
    assert.strictEqual(items().problem, 'a.json: cannot be read');
    assert.strictEqual(items().view, null);
});

test('an address is fetched through the reader, and a failing fetch is named', async () => {
    const good = make(reading);
    await good.service.loadUrl('/fixtures/small.json');
    assert.strictEqual(good.items().source, '/fixtures/small.json');
    assert.notStrictEqual(good.items().view, null);
    const bad = make({ readFile: async () => '', fetchText: async () => { throw new Error('404'); } });
    await bad.service.loadUrl('/x.json');
    assert.strictEqual(bad.items().problem, '/x.json: cannot be fetched');
});

test('the view in the store is frozen, so a reader cannot change it', async () => {
    const { service, items } = make(reading);
    await service.loadFile(file('small.json', fixture('small')));
    assert.ok(Object.isFrozen(items().view));
    assert.ok(Object.isFrozen(items().view.pages[0]));
});

test('every broken fixture gives the problem the contract check gives, with the source in front', async () => {
    const { service, items } = make(reading);
    for (const name of ['unsupported', 'missing_top', 'wrong_type', 'bad_reference', 'backward_link', 'empty_chain', 'duplicate_column', 'too_many_columns']) {
        await service.loadFile(file(`${name}.json`, fixture(name)));
        const first = ViewContract.first(JSON.parse(fixture(name)));
        assert.strictEqual(items().problem, `${name}.json: ${first[0]} ${first[1]}`, name);
        assert.strictEqual(items().view, null, name);
    }
});

test('every load counts, so the same file loaded twice is a new load', async () => {
    const { service, items } = make(reading);
    assert.strictEqual(items().loads, 0);
    await service.loadFile(file('small.json', fixture('small')));
    await service.loadFile(file('small.json', fixture('small')));
    await service.loadFile(file('bad.json', '{'));
    assert.strictEqual(items().loads, 3);
});
