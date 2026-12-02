const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
require('./load_app_classes.js');
globalThis.MirrorInputs = require('../../common/util/mirror_inputs.js');
const ComponentContract = require('./component_contract.js');
const JsdomHarness = require('./jsdom_harness.js');

const root = path.join(__dirname, '..', '..');
const widgets = path.join(root, 'widgets');
const utilFiles = fs.readdirSync(widgets).filter((file) => file.endsWith('.util.js') && file.startsWith('impact_viewer')).map((file) => path.join(widgets, file));
const compFiles = fs.readdirSync(widgets).filter((file) => file.endsWith('.comp.js')).map((file) => path.join(widgets, file));

function centralWithView() {
    const store = new CentralStore(AppCentralStoreData.create());
    const view = JSON.parse(JsdomHarness.fixtureText('small'));
    store.patchActiveItems('impactViewerStoreData', { view });
    return store.current;
}

test('every util and component of the app keeps the component contract of the frontend skill', () => {
    assert.ok(utilFiles.length >= 9);
    assert.ok(compFiles.length >= 10);
    const problems = ComponentContract.problems({ utilFiles, compFiles, central: centralWithView(), guardParams: {} });
    assert.deepStrictEqual(problems, []);
});

test('the contract finds a guard that is not ready: the app has a fresh store with no file loaded', () => {
    const problems = ComponentContract.problems({ utilFiles: utilFiles.filter((file) => file.includes('header')), central: AppCentralStoreData.create() });
    assert.ok(problems.some((each) => each.includes('ImpactViewerHeaderGuard') && each.includes('not ready')));
});
