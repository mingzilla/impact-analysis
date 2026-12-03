const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const ViewContract = require('../view_contract.js');

const FIXTURES = path.join(__dirname, '..', '..', '..', '..', 'view_contract', 'fixtures');
const VALID = ['small', 'sections', 'sparse_page', 'empty', 'hub', 'scale', 'hostile', 'chart_shapes', 'page_flow_no_chain', 'color_slots', 'title'];
const FIRST_PROBLEM = {
    unsupported: 'contract',
    missing_field: 'pages[0].apis',
    missing_top: 'overview_sections',
    wrong_type: 'references[0].label',
    references_label_not_text: 'references[0].label',
    references_nine: 'references',
    references_label_empty: 'references[0].label',
    section_duplicate_id: 'overview_sections[9].page_section_id',
    section_bad_id: 'overview_sections[2].page_section_id',
    section_unknown_style: 'overview_sections[2].display_style',
    section_empty_title: 'overview_sections[0].title',
    section_collapsed_not_boolean: 'overview_sections[0].is_collapsed',
    section_fixed_id_as_bullets: 'overview_sections[5].display_style',
    section_summary_not_table: 'overview_sections[1].display_style',
    section_built_in_with_content: 'overview_sections[5].content',
    section_built_in_for_a_project_id: 'overview_sections[2].display_style',
    section_bullets_not_text: 'overview_sections[0].content[1]',
    section_table_row_width: 'overview_sections[2].content.rows[2]',
    section_table_no_header: 'overview_sections[2].content.header',
    section_table_footer_not_text: 'overview_sections[2].content.footer',
    bad_reference: 'pages[0].changed_files[1].symbol',
    empty_chain: 'pages[0].trace[0]',
    one_item_chain: 'pages[0].trace[0]',
    backward_link: 'flows[0].links[9]',
    duplicate_link: 'flows[0].links[9]',
    duplicate_column: 'flows[0].columns',
    too_many_columns: 'flows[0].columns',
    bad_title: 'flows[0].nodes[0].title',
    bad_color_slots_length: 'flows[0].color_slots',
    bad_color_slots_value: 'flows[0].color_slots[0]',
    version_2: 'contract',
    version_3: 'contract',
    version_4: 'contract',
    version_5: 'contract',
    missing_page_flow: 'pages[0].flow',
    bad_page_flow: 'pages[0].flow.links[11]',
    page_flow_page_set: 'pages[0].flow.nodes[0].page',
};
const load = (name) => JSON.parse(fs.readFileSync(path.join(FIXTURES, `${name}.json`), 'utf8'));

test('valid fixtures have no problem', () => {
    for (const name of VALID) assert.deepStrictEqual(ViewContract.problems(load(name)), [], name);
});

test('broken fixtures name the first path, as the python check does', () => {
    for (const [name, expected] of Object.entries(FIRST_PROBLEM)) assert.strictEqual(ViewContract.first(load(name))[0], expected, name);
});

test('every fixture is listed', () => {
    const listed = new Set([...VALID, ...Object.keys(FIRST_PROBLEM)]);
    const files = new Set(fs.readdirSync(FIXTURES).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)));
    assert.deepStrictEqual([...files].sort(), [...listed].sort());
});

test('the environments of a page are checked', () => {
    const run = (change) => { const data = load('small'); change(data.pages[0]); return ViewContract.first(data)[0]; };
    assert.strictEqual(run((page) => { delete page.environments; }), 'pages[0].environments');
    assert.strictEqual(run((page) => { page.environments[0].name = 5; }), 'pages[0].environments[0].name');
    assert.strictEqual(run((page) => { page.environments[0].url = null; }), 'pages[0].environments[0].url');
    assert.strictEqual(run((page) => { page.environments[1].link = 5; }), 'pages[0].environments[1].link');
});

test('a fixed section may be left out and the list of sections may be empty', () => {
    const data = load('small');
    data.overview_sections = data.overview_sections.filter((section) => section.page_section_id !== 'gaps');
    assert.deepStrictEqual(ViewContract.problems(data), []);
    data.overview_sections = [];
    assert.deepStrictEqual(ViewContract.problems(data), []);
});

test('a link that is not http is not refused by the check, the page draws it as text', () => {
    assert.deepStrictEqual(ViewContract.problems(load('hostile')), []);
    assert.ok(load('hostile').references[0].link.startsWith('javascript:'));
});

test('edited must be a boolean', () => {
    const data = load('small');
    data.flows[0].nodes[0].edited = 'yes';
    assert.strictEqual(ViewContract.first(data)[0], 'flows[0].nodes[0].edited');
});

test('the flow of a page is checked as a chart, and the old versions are refused', () => {
    const run = (change) => { const data = load('small'); change(data.pages[0].flow, data); return ViewContract.first(data); };
    assert.strictEqual(run((f) => { f.columns = [f.columns[0], f.columns[0]]; })[0], 'pages[0].flow.columns');
    assert.strictEqual(run((f) => { f.columns = Array.from({ length: 9 }, (_, i) => String(i)); })[0], 'pages[0].flow.columns');
    assert.strictEqual(run((f) => { f.nodes.push({ ...f.nodes[0] }); })[0], `pages[0].flow.nodes[${load('small').pages[0].flow.nodes.length}].id`);
    assert.strictEqual(run((f) => { f.nodes[0].type = 'nowhere'; })[0], 'pages[0].flow.nodes[0].type');
    assert.strictEqual(run((f) => { delete f.nodes; })[0], 'pages[0].flow.nodes');
    for (const version of ['1', '2', '3', '4', '5', '7', 6]) assert.strictEqual(run((f, data) => { data.contract = version; })[0], 'contract', String(version));
});

