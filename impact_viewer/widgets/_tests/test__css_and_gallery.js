const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const widgets = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(widgets, file), 'utf8');
const GALLERIES = ['page_detail', 'flow'];
const STEMS = fs.readdirSync(widgets).filter((file) => /^impact_viewer(__.+)?\.css$/.test(file)).map((file) => file.slice(0, -4));
const blockOf = (stem) => stem.split('__').map((part) => part.replace(/_/g, '-')).join('__');

function classesWritten(source) {
    const found = new Set();
    for (const match of source.matchAll(/impact-viewer__[a-z-]+(?:__[a-z-]+)?(?:--[a-z$\{]+)?/g)) {
        if (!match[0].includes('$') && !match[0].includes('{')) found.add(match[0]);
    }
    return found;
}

test('every class a component writes is a selector of its own css file', () => {
    assert.ok(STEMS.length >= 9);
    for (const stem of STEMS) {
        const css = read(`${stem}.css`);
        for (const cls of classesWritten(read(`${stem}.comp.js`))) assert.ok(css.includes(`.${cls}`), `${stem}: ${cls}`);
    }
});

test('every modifier class that a component builds from a value has a selector', () => {
    const css = read('impact_viewer__page_detail.css');
    for (const value of ['yes', 'no', 'unknown']) assert.ok(css.includes(`.impact-viewer__page-detail__coverage--${value}`), value);
});

test('a css selector of a widget belongs to its block', () => {
    for (const stem of STEMS.filter((s) => s !== 'impact_viewer')) {
        const block = blockOf(stem);
        for (const match of read(`${stem}.css`).matchAll(/\.(impact-viewer__[a-z-]+(?:__[a-z-]+)?)/g)) assert.ok(match[1].startsWith(block), `${stem}: ${match[1]}`);
    }
});

test('each gallery page links every file it needs once, and the files exist', () => {
    for (const name of GALLERIES) {
        const html = read(`gallery/${name}.html`);
        const sources = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
        assert.strictEqual(new Set(sources).size, sources.length, `${name}: a file is linked twice`);
        for (const source of sources) assert.ok(fs.existsSync(path.join(widgets, 'gallery', source)), `${name}: ${source}`);
        assert.ok(sources.includes(`../impact_viewer__${name}.css`));
        assert.ok(!/<script>/.test(html), `${name}: inline script`);
        assert.match(html, /Content-Security-Policy/);
    }
});

test('the widget code has no html sink', () => {
    for (const file of fs.readdirSync(widgets).filter((f) => f.endsWith('.js'))) {
        const source = read(file);
        for (const sink of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'dangerouslySetInnerHTML', 'eval(', 'new Function']) assert.ok(!source.includes(sink), `${file}: ${sink}`);
    }
});
