const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { root, flow, walk } = require('./load_widgets.js');

const Mirror = globalThis.ImpactViewerFlowDataMirror;
const Temp = globalThis.ImpactViewerFlowTempData;
const load = (name) => JSON.parse(fs.readFileSync(path.join(root, '..', 'view_contract', 'fixtures', `${name}.json`), 'utf8'));
const chart = (name, index = 0) => load(name).flows[index];
const COLORS = { ink: '#191919', surface: '#ffffff', edited: '#191919', columns: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'] };
const noop = () => {};
const view = (mirror) => walk(flow.ImpactViewerFlowView({ mirror, onPage: noop, onExpand: noop, onCollapse: noop, onTable: noop }));

function svg(mirror) {
    const echarts = require(path.join(root, 'vendor', 'echarts.min.js'));
    const drawn = echarts.init(null, null, { renderer: 'svg', ssr: true, width: 900, height: mirror.uiState.height });
    try {
        drawn.setOption(Mirror.option(mirror, COLORS));
        return drawn.renderToSVGString();
    } finally {
        drawn.dispose();
    }
}

function luminance(hex) {
    const channel = (i) => { const v = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

test('a chart keeps every node and link, one depth per column', () => {
    const f = chart('small');
    const mirror = Mirror.from(f, new Temp());
    assert.strictEqual(mirror.uiState.collapsed, false);
    assert.strictEqual(mirror.series.nodes.length, f.nodes.length);
    assert.strictEqual(mirror.series.links.length, f.links.length);
    const option = Mirror.option(mirror, COLORS);
    assert.deepStrictEqual(option.series[0].data.map((d) => d.depth), f.nodes.map((n) => f.columns.indexOf(n.type)));
});

test('two charts of different columns each get their own columns, title and legend', () => {
    const [a, b] = load('small').flows;
    const va = view(Mirror.from(a, new Temp()));
    const vb = view(Mirror.from(b, new Temp()));
    assert.ok(va.text.includes(a.title) && vb.text.includes(b.title));
    for (const column of a.columns) assert.ok(va.text.includes(column), column);
    for (const column of b.columns) assert.ok(vb.text.includes(column), column);
    assert.notDeepStrictEqual(a.columns, b.columns);
});

test('a large chart collapses to one node per column with the count of links between columns', () => {
    const f = chart('scale');
    const mirror = Mirror.from(f, new Temp());
    assert.strictEqual(mirror.uiState.collapsed, true);
    assert.strictEqual(mirror.series.nodes.length, f.columns.length);
    assert.deepStrictEqual(mirror.series.nodes.map((n) => n.label), f.columns.map((c, i) => `${c} (${mirror.uiState.counts[i]})`));
    assert.strictEqual(mirror.series.links.reduce((sum, l) => sum + l.value, 0), f.links.length);
    const open = Mirror.from(f, new Temp(true));
    assert.strictEqual(open.uiState.collapsed, false);
    assert.strictEqual(open.series.nodes.length, f.nodes.length);
    assert.strictEqual(open.uiState.canCollapse, true);
});

test('each chart collapses on its own: the small chart of the same view stays drawn in full', () => {
    const [big, small] = load('scale').flows;
    assert.strictEqual(Mirror.from(big, new Temp()).uiState.collapsed, true);
    assert.strictEqual(Mirror.from(small, new Temp()).uiState.collapsed, false);
});

test('the cap boundary: exactly the cap is drawn in full, one more collapses', () => {
    const make = (count) => ({ title: 't', columns: ['a', 'b'], nodes: Array.from({ length: count }, (_, i) => ({ id: `n${i}`, type: i % 2 ? 'b' : 'a', label: `n${i}`, edited: false, page: null })), links: [] });
    assert.strictEqual(Mirror.from(make(Mirror.CAP_NODES), new Temp()).uiState.collapsed, false);
    assert.strictEqual(Mirror.from(make(Mirror.CAP_NODES + 1), new Temp()).uiState.collapsed, true);
});

test('a collapsed chart leaves out a column with no node', () => {
    const f = { title: 't', columns: ['a', 'b', 'c'], nodes: Array.from({ length: 130 }, (_, i) => ({ id: `n${i}`, type: i % 2 ? 'c' : 'a', label: `n${i}`, edited: false, page: null })), links: [{ source: 'n0', target: 'n1' }] };
    const mirror = Mirror.from(f, new Temp());
    assert.strictEqual(mirror.uiState.collapsed, true);
    assert.deepStrictEqual(mirror.series.nodes.map((n) => n.column), [0, 2]);
    assert.deepStrictEqual(mirror.series.links.map((l) => [l.source, l.target, l.value]), [['column:0', 'column:2', 1]]);
});

test('a page node carries its page id for the click, other nodes carry none', () => {
    const f = chart('small');
    const option = Mirror.option(Mirror.from(f, new Temp()), COLORS);
    assert.deepStrictEqual(option.series[0].data.filter((d) => d.page).map((d) => d.page).sort(), ['invoices', 'orders']);
    assert.ok(option.series[0].data.filter((d) => d.depth < 3).every((d) => d.page === null));
});

test('an edited node has the edited outline and a bold label, in every column, and others do not', () => {
    const f = chart('small');
    const option = Mirror.option(Mirror.from(f, new Temp()), COLORS);
    const columnsWithEdited = new Set();
    for (const d of option.series[0].data) {
        if (d.edited) {
            columnsWithEdited.add(d.depth);
            assert.strictEqual(d.itemStyle.borderColor, COLORS.edited);
            assert.ok(d.itemStyle.borderWidth >= 3);
            assert.strictEqual(d.label.fontWeight, 'bold');
        } else {
            assert.strictEqual(d.itemStyle.borderColor, COLORS.surface);
            assert.strictEqual(d.label.fontWeight, 'normal');
        }
        assert.strictEqual(d.itemStyle.color, COLORS.columns[d.depth]);
    }
    assert.ok(columnsWithEdited.has(0) && columnsWithEdited.has(2), 'an edited node in the first and in a middle column');
});

test('the edited outline stays visible in the drawn svg', () => {
    const markup = svg(Mirror.from(chart('small'), new Temp()));
    assert.ok(markup.includes('stroke="#191919"') || markup.includes('stroke:#191919'));
});

test('the edited colour reads against every column colour, on the light and the dark surface', () => {
    const css = fs.readFileSync(path.join(root, 'widgets', 'impact_viewer__flow.css'), 'utf8');
    
    const light = css.match(/\.impact-viewer__flow \{([^}]*)\}/)[1];
    const dark = css.match(/data-theme="dark"\] \.impact-viewer__flow \{([^}]*)\}/)[1];
    for (const [block, floor] of [[light, 3], [dark, 2.7]]) {
        const read = (name) => block.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))[1];
        const edited = read('flow-edited');
        for (let i = 1; i <= 8; i += 1) assert.ok(contrast(edited, read(`series-${i}`)) >= floor, `series-${i} against ${edited}`);
        assert.ok(contrast(edited, read('flow-surface')) >= 3);
    }
});

test('the legend names the code changes mark only when a node has one, and puts it first, before the columns', () => {
    const edited = view(Mirror.from(chart('small'), new Temp()));
    assert.ok(edited.text.includes('code changes'));
    assert.ok(!/\bedited\b/.test(edited.text));
    const items = edited.elements.filter((e) => e.type === 'li');
    assert.strictEqual(items[0].props.className, 'impact-viewer__flow__legend-edited');
    assert.ok(items.length > 1 && items.slice(1).every((e) => e.props.className === undefined));
    const none = { title: 't', columns: ['a', 'b'], nodes: [{ id: 'x', type: 'a', label: 'x', edited: false, page: null }, { id: 'y', type: 'b', label: 'y', edited: false, page: null }], links: [{ source: 'x', target: 'y' }] };
    assert.ok(!view(Mirror.from(none, new Temp())).elements.some((e) => e.props.className === 'impact-viewer__flow__legend-edited'));
});

test('the tooltip escapes node and link text and says code change', () => {
    const hostile = '<img src=x onerror=alert(1)>';
    const node = Mirror.tooltipHtml({ dataType: 'node', data: { title: hostile, edited: true } });
    const edge = Mirror.tooltipHtml({ dataType: 'edge', data: { sourceText: hostile, targetText: '"><script>', value: '<b>' } });
    for (const out of [node, edge]) assert.ok(!out.includes('<img') && !out.includes('<script') && !out.includes('<b>'), out);
    assert.ok(node.includes('&lt;img') && node.endsWith('(code change)'));
});

test('the hostile chart is drawn as text in the svg, with no element made from it', () => {
    const f = chart('hostile');
    const markup = svg(Mirror.from(f, new Temp()));
    assert.ok(markup.startsWith('<svg'));
    assert.ok(!markup.includes('<img') && !markup.includes('<script'));
    assert.ok(markup.includes('&lt;img src=x'));
    const v = view(Mirror.from(f, new Temp()));
    assert.ok(v.text.includes('<img src=x onerror=alert(15)>'), 'the title is text');
    assert.ok(!v.elements.some((e) => 'dangerouslySetInnerHTML' in e.props));
});

test('every normal node label appears in the svg', () => {
    const f = chart('small');
    const markup = svg(Mirror.from(f, new Temp()));
    for (const node of f.nodes) assert.ok(markup.includes(node.label), node.label);
});

test('the large chart draws collapsed and expanded without error', () => {
    const f = chart('scale');
    assert.ok(svg(Mirror.from(f, new Temp())).includes('backend (60)'));
    assert.ok(svg(Mirror.from(f, new Temp(true))).length > 10000);
});

test('a chart with one column and a chart with an empty column draw', () => {
    for (const f of load('chart_shapes').flows) assert.ok(svg(Mirror.from(f, new Temp())).startsWith('<svg'), f.title);
});

test('column colours come from the palette slots, in order, never cycled past the last', () => {
    assert.deepStrictEqual([0, 1, 2, 3, 7, 8, 20].map(Mirror.slot), [1, 2, 3, 4, 8, 8, 8]);
});

test('the hover of a node is its title and its label when there is no title, and a link hover uses the titles', () => {
    const f = { ...chart('small'), nodes: chart('small').nodes.map((n, i) => (i === 0 ? { ...n, title: `${n.label} someMethod, otherMethod` } : n)) };
    const mirror = Mirror.from(f, new Temp());
    const option = Mirror.option(mirror, COLORS);
    assert.deepStrictEqual(option.series[0].data.map((d) => d.title), f.nodes.map((n) => n.title || n.label));
    assert.deepStrictEqual(option.series[0].data.map((d) => d.text), f.nodes.map((n) => n.label));
    const link = option.series[0].links.find((l) => l.source === f.nodes[0].id);
    assert.strictEqual(link.sourceText, f.nodes[0].title);
});

test('color_slots give a column its slot in the chart and in the legend, and absent slots follow the position', () => {
    const f = { ...chart('small'), color_slots: [] };
    f.color_slots = f.columns.map((_, i) => 8 - i);
    const mirror = Mirror.from(f, new Temp());
    assert.deepStrictEqual(mirror.uiState.columnSlots, f.color_slots);
    assert.deepStrictEqual(mirror.series.nodes.map((n) => n.slot), f.nodes.map((n) => f.color_slots[f.columns.indexOf(n.type)]));
    const plain = Mirror.from(chart('small'), new Temp());
    assert.deepStrictEqual(plain.uiState.columnSlots, plain.uiState.columnNames.map((_, i) => i + 1));
});

test('the table view lists every column with its count, its edited count and the first items', () => {
    const mirror = Mirror.from(chart('scale'), new Temp(false, true));
    assert.strictEqual(mirror.uiState.tableRows.length, 4);
    assert.strictEqual(mirror.uiState.tableRows[1].count, 300);
    assert.strictEqual(mirror.uiState.tableRows[0].edited, 9);
    assert.strictEqual(mirror.uiState.tableRows[1].more, 300 - Mirror.TABLE_ITEMS);
    const v = view(mirror);
    assert.ok(v.text.includes('show as chart'));
    assert.ok(v.elements.some((e) => e.type === 'table'));
});

test('the view has the expand button only for a collapsed chart', () => {
    const small = view(Mirror.from(chart('small'), new Temp()));
    assert.strictEqual(small.elements.filter((e) => e.type === 'button').length, 1);
    const big = view(Mirror.from(chart('scale'), new Temp()));
    assert.strictEqual(big.elements.filter((e) => e.type === 'button').length, 2);
});

test('a chart with no nodes says none', () => {
    const mirror = Mirror.from({ title: 't', columns: ['a'], nodes: [], links: [] }, new Temp());
    assert.ok(view(mirror).text.includes('none'));
});

test('the chart is not mutated', () => {
    const f = JSON.parse(JSON.stringify(chart('small')));
    const before = JSON.stringify(f);
    Mirror.from(f, new Temp());
    assert.strictEqual(JSON.stringify(f), before);
});

test('the widget source holds no type name of a fixture', () => {
    const sources = ['impact_viewer__flow.util.js', 'impact_viewer__flow.comp.js'].map((f) => fs.readFileSync(path.join(root, 'widgets', f), 'utf8')).join('\n');
    const names = new Set();
    for (const name of ['small', 'scale', 'chart_shapes']) for (const f of load(name).flows) for (const c of f.columns) names.add(c);
    for (const name of names) assert.ok(!sources.includes(`'${name}'`) && !sources.includes(`"${name}"`), name);
});

test('a chart with no link shows the table and says nothing is drawn; a node without a link is counted', () => {
    const lone = load('chart_shapes').flows[0];
    const mirror = Mirror.from(lone, new Temp());
    assert.strictEqual(mirror.uiState.drawable, false);
    assert.strictEqual(mirror.uiState.unlinkedCount, 1);
    const v = view(mirror);
    assert.ok(v.elements.some((e) => e.type === 'table'));
    assert.match(v.text.replace(/\s+/g, ' '), /1 node has no link/);
    assert.ok(!v.elements.some((e) => e.type === 'ImpactViewerFlowChart'));
    const linked = Mirror.from(load('small').flows[0], new Temp());
    assert.strictEqual(linked.uiState.unlinkedCount, 0);
    assert.strictEqual(linked.uiState.drawable, true);
});
