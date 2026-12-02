const test = require('node:test');
const assert = require('node:assert');
require('./load_app_classes.js');

const next = ImpactViewerExplorerDataMirror.nextFocus;

test('the arrow keys move one item and stop at the ends', () => {
    assert.strictEqual(next('ArrowDown', -1, 5), 0);
    assert.strictEqual(next('ArrowDown', 2, 5), 3);
    assert.strictEqual(next('ArrowDown', 4, 5), 4);
    assert.strictEqual(next('ArrowUp', 3, 5), 2);
    assert.strictEqual(next('ArrowUp', 0, 5), null);
    assert.strictEqual(next('ArrowUp', -1, 5), null);
});

test('Home and End jump, any other key and an empty list do nothing', () => {
    assert.strictEqual(next('Home', 3, 5), 0);
    assert.strictEqual(next('End', 1, 5), 4);
    assert.strictEqual(next('a', 1, 5), null);
    assert.strictEqual(next('ArrowDown', -1, 0), null);
});
