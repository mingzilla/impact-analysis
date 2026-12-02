const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const FIXTURES = path.join(__dirname, '..', 'fixtures');
const SCRIPT = path.join(__dirname, '..', 'scripts', 'view_check.py');
const ViewContract = require(process.env.VIEW_CONTRACT_JS || path.join(__dirname, '..', '..', 'impact_viewer', 'common', 'util', 'view_contract.js'));

test('the same problems and messages as the python check on every fixture', () => {
    const names = fs.readdirSync(FIXTURES).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
    assert.ok(names.length > 0);
    for (const name of names) {
        const file = path.join(FIXTURES, `${name}.json`);
        const run = spawnSync('python3', ['-I', SCRIPT, '--all', file], { encoding: 'utf8' });
        assert.ok(run.status === 0 || run.status === 1, `${name}: python exited ${run.status} ${run.stderr}`);
        const python = run.stdout.split('\n').filter((l) => l.startsWith('FAIL')).map((l) => l.slice(l.indexOf(': ') + 2).replace(/^\(file\) /, ' '));
        const js = ViewContract.problems(JSON.parse(fs.readFileSync(file, 'utf8'))).map((p) => `${p[0]} ${p[1]}`);
        assert.deepStrictEqual(js.map((l) => l.trim()), python.map((l) => l.trim()), name);
    }
});
