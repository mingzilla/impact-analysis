class ViewContract {
    static YES_NO = ['yes', 'no'];
    static YES_NO_UNKNOWN = ['yes', 'no', 'unknown'];
    static ROW_KEYS = ['apis', 'api_tests', 'components', 'ui_tests'];
    static VERDICTS = ['maybe external', 'likely dead', 'not followed'];
    static STYLES = ['bullets', 'table', 'built_in'];
    static FIXED_SECTIONS = {
        summary: 'table',
        pages_affected: 'built_in',
        automation_coverage: 'built_in',
        gaps: 'built_in',
        tests_to_run: 'built_in',
        no_known_impact: 'built_in',
        excluded: 'built_in',
    };
    static SECTION_ID = /^[a-z][a-z0-9_]*$/;

    static text() { return ['text']; }
    static bool() { return ['bool']; }
    static textOrNull() { return ['text_or_null']; }
    static enumOf(values) { return ['enum', values]; }
    static listOf(item, minimum = 0, maximum = null) { return ['list', item, minimum, maximum]; }
    static objOf(fields) { return ['obj', fields]; }
    static optional(spec) { return ['optional', spec]; }
    static int(minimum, maximum) { return ['int', minimum, maximum]; }
    static any() { return ['any']; }

    static spec() {
        const { text, bool, textOrNull, enumOf, listOf, objOf, optional, int, any } = ViewContract;
        const rowFields = Object.fromEntries(ViewContract.ROW_KEYS.map((key) => [key, text()]));
        const coverage = () => enumOf(ViewContract.YES_NO_UNKNOWN);
        const flow = () => objOf({
            title: text(),
            columns: listOf(text(), 1, 8),
            nodes: listOf(objOf({ id: text(), type: text(), label: text(), edited: bool(), page: textOrNull(), title: optional(text()) })),
            links: listOf(objOf({ source: text(), target: text() })),
            color_slots: optional(listOf(int(1, 8))),
        });
        return objOf({
            contract: enumOf(['6']),
            title: text(),
            references: listOf(objOf({ label: text(), link: textOrNull(), title: textOrNull() }), 0, 8),
            overview_sections: listOf(objOf({ page_section_id: text(), title: text(), display_style: enumOf(ViewContract.STYLES), is_collapsed: bool(), content: any() })),
            gaps: listOf(text()),
            row_columns: listOf(enumOf(ViewContract.ROW_KEYS)),
            excluded: listOf(objOf({ file: text(), reason: text(), users: text(), threshold: text() })),
            excluded_help: listOf(objOf({ title: text(), reasons: listOf(objOf({ reason: text(), level: text(), meaning: text() })) })),
            untraced: listOf(objOf({ file: text(), reason: text(), verdict: enumOf(ViewContract.VERDICTS) })),
            pages: listOf(objOf({
                id: text(), name: text(), url: text(), urls: listOf(text()), environments: listOf(objOf({ name: text(), url: text(), link: textOrNull() })),
                coverage: enumOf(ViewContract.YES_NO),
                automation: listOf(objOf({ name: text(), reason: textOrNull() })),
                row: objOf(rowFields),
                changed_files: listOf(objOf({
                    label: text(), file: text(), symbol: textOrNull(),
                    change: enumOf(['edited', 'added', 'removed']), level: enumOf(['declaration', 'file']), level_label: text(),
                })),
                apis: listOf(objOf({ name: text(), coverage: coverage(), tests: listOf(text()) })),
                components: listOf(objOf({ name: text(), coverage: coverage(), tests: listOf(text()) })),
                trace: listOf(listOf(objOf({ kind: text(), label: text(), note: textOrNull() }), 2)),
                flow: flow(),
            })),
            tests: objOf({
                api: listOf(objOf({ name: text(), apis: listOf(text()), pages: listOf(text()), command: textOrNull(), note: textOrNull() })),
                api_command: textOrNull(),
                api_note: textOrNull(),
                automation: listOf(objOf({ name: text(), pages: listOf(text()), command: textOrNull(), note: textOrNull() })),
                automation_command: textOrNull(),
                automation_note: textOrNull(),
            }),
            flows: listOf(flow()),
        });
    }

    static problems(data) {
        if (data === null || typeof data !== 'object' || Array.isArray(data)) return [['', 'the file is not an object']];
        if ('contract' in data && data.contract !== '6') return [['contract', `unsupported contract ${JSON.stringify(data.contract)}`]];
        const found = [];
        ViewContract.checkShape(ViewContract.spec(), data, '', found);
        if (found.length === 0) ViewContract.checkReferences(data, found);
        return found;
    }

    static first(data) {
        const found = ViewContract.problems(data);
        return found.length ? found[0] : null;
    }

    static isObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    static checkShape(spec, value, path, found) {
        const kind = spec[0];
        if (kind === 'obj') {
            if (!ViewContract.isObject(value)) {
                found.push([path, 'must be an object']);
                return;
            }
            for (const [name, sub] of Object.entries(spec[1])) {
                const child = path ? `${path}.${name}` : name;
                if (sub[0] === 'optional') {
                    if (name in value) ViewContract.checkShape(sub[1], value[name], child, found);
                } else if (!(name in value)) found.push([child, 'is missing']);
                else ViewContract.checkShape(sub, value[name], child, found);
            }
        } else if (kind === 'obj_or_null') {
            if (value !== null) ViewContract.checkShape(['obj', spec[1]], value, path, found);
        } else if (kind === 'list') {
            if (!Array.isArray(value)) {
                found.push([path, 'must be a list']);
                return;
            }
            if (value.length < spec[2]) found.push([path, `must have at least ${spec[2]} items`]);
            if (spec[3] !== null && value.length > spec[3]) found.push([path, `must have at most ${spec[3]} items`]);
            value.forEach((item, index) => ViewContract.checkShape(spec[1], item, `${path}[${index}]`, found));
        } else if (kind === 'int') {
            if (!Number.isInteger(value) || value < spec[1] || value > spec[2]) found.push([path, `must be a whole number from ${spec[1]} to ${spec[2]}`]);
        } else if (kind === 'bool') {
            if (typeof value !== 'boolean') found.push([path, 'must be true or false']);
        } else if (kind === 'text') {
            if (typeof value !== 'string') found.push([path, 'must be text']);
        } else if (kind === 'text_or_null') {
            if (value !== null && typeof value !== 'string') found.push([path, 'must be text or null']);
        } else if (kind === 'enum') {
            if (!spec[1].includes(value)) found.push([path, `must be one of ${spec[1].join(', ')}`]);
        }
    }

    static tableSpec() {
        const { text, textOrNull, listOf, objOf } = ViewContract;
        return objOf({ header: listOf(text(), 1), rows: listOf(listOf(text())), footer: textOrNull() });
    }

    static checkSections(sections, found) {
        const seen = new Map();
        sections.forEach((section, index) => {
            const where = `overview_sections[${index}]`;
            const identifier = section.page_section_id;
            const style = section.display_style;
            if (!ViewContract.SECTION_ID.test(identifier)) found.push([`${where}.page_section_id`, 'must start with a lower case letter and hold only lower case letters, digits and _']);
            if (seen.has(identifier)) found.push([`${where}.page_section_id`, `duplicate of overview_sections[${seen.get(identifier)}].page_section_id`]);
            else seen.set(identifier, index);
            if (section.title === '') found.push([`${where}.title`, 'must not be empty']);
            const expected = Object.prototype.hasOwnProperty.call(ViewContract.FIXED_SECTIONS, identifier) ? ViewContract.FIXED_SECTIONS[identifier] : null;
            if (expected !== null && style !== expected) found.push([`${where}.display_style`, `must be ${expected} for ${identifier}`]);
            if (expected === null && style === 'built_in') found.push([`${where}.display_style`, 'built_in is only for a fixed id']);
            ViewContract.checkContent(section.content, style, `${where}.content`, found);
        });
    }

    static checkContent(content, style, path, found) {
        if (style === 'built_in') {
            if (content !== null) found.push([path, 'must be null for built_in']);
        } else if (style === 'bullets') {
            ViewContract.checkShape(ViewContract.listOf(ViewContract.text()), content, path, found);
        } else if (style === 'table') {
            const before = found.length;
            ViewContract.checkShape(ViewContract.tableSpec(), content, path, found);
            if (found.length === before) {
                content.rows.forEach((row, index) => {
                    if (row.length !== content.header.length) found.push([`${path}.rows[${index}]`, 'must have as many cells as the header']);
                });
            }
        }
    }

    static checkReferences(data, found) {
        const seen = new Map();
        data.pages.forEach((page, index) => {
            if (seen.has(page.id)) found.push([`pages[${index}].id`, `duplicate of pages[${seen.get(page.id)}].id`]);
            else seen.set(page.id, index);
            page.changed_files.forEach((change, row) => {
                const where = `pages[${index}].changed_files[${row}]`;
                if (change.level === 'file' && change.symbol !== null) found.push([`${where}.symbol`, 'must be null when level is file']);
                if (change.level === 'declaration' && change.symbol === null) found.push([`${where}.symbol`, 'is required when level is declaration']);
            });
            ViewContract.checkFlow(page.flow, `pages[${index}].flow`, new Set(), true, found);
        });
        for (const group of ['api', 'automation']) {
            data.tests[group].forEach((test, index) => {
                test.pages.forEach((pageId, slot) => {
                    if (!seen.has(pageId)) found.push([`tests.${group}[${index}].pages[${slot}]`, `unknown page id ${JSON.stringify(pageId)}`]);
                });
            });
        }
        data.flows.forEach((flow, flowIndex) => ViewContract.checkFlow(flow, `flows[${flowIndex}]`, seen, false, found));
        data.references.forEach((reference, index) => {
            if (reference.label === '') found.push([`references[${index}].label`, 'must not be empty']);
        });
        ViewContract.checkSections(data.overview_sections, found);
    }

    static checkFlow(flow, where, ids, ofPage, found) {
        if (new Set(flow.columns).size !== flow.columns.length) found.push([`${where}.columns`, 'must be unique']);
        if ('color_slots' in flow && flow.color_slots.length !== flow.columns.length) found.push([`${where}.color_slots`, 'must have one slot per column']);
        const nodes = new Map();
        const seenLinks = new Set();
        flow.nodes.forEach((node, index) => {
            if (nodes.has(node.id)) found.push([`${where}.nodes[${index}].id`, 'duplicate node id']);
            nodes.set(node.id, node);
            if (!flow.columns.includes(node.type)) found.push([`${where}.nodes[${index}].type`, 'is not one of columns']);
            if (ofPage && node.page !== null) found.push([`${where}.nodes[${index}].page`, 'must be null in the flow of a page']);
            else if (!ofPage && node.page !== null && !ids.has(node.page)) found.push([`${where}.nodes[${index}].page`, `unknown page id ${JSON.stringify(node.page)}`]);
        });
        flow.links.forEach((link, index) => {
            const pair = JSON.stringify([link.source, link.target]);
            if (seenLinks.has(pair)) found.push([`${where}.links[${index}]`, 'is repeated']);
            seenLinks.add(pair);
            for (const end of ['source', 'target']) {
                if (!nodes.has(link[end])) found.push([`${where}.links[${index}].${end}`, `unknown node id ${JSON.stringify(link[end])}`]);
            }
            if (nodes.has(link.source) && nodes.has(link.target)) {
                const from = flow.columns.indexOf(nodes.get(link.source).type);
                const to = flow.columns.indexOf(nodes.get(link.target).type);
                if (from >= 0 && to >= 0 && from >= to) found.push([`${where}.links[${index}]`, 'must go to a later column']);
            }
        });
    }
}

if (typeof module !== 'undefined') module.exports = ViewContract;
