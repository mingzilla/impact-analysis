class ImpactViewerPageDetailTempData {
    constructor(open = [], view = 'chart', copiedKey = '', copiedHow = '') {
        this.open = Object.freeze([...open]);
        this.view = view;
        this.copiedKey = copiedKey;
        this.copiedHow = copiedHow;
        Object.freeze(this);
    }

    toggled(section) {
        return new ImpactViewerPageDetailTempData(this.open.includes(section) ? this.open.filter((item) => item !== section) : [...this.open, section], this.view, this.copiedKey, this.copiedHow);
    }

    viewed(view) {
        return new ImpactViewerPageDetailTempData(this.open, view, this.copiedKey, this.copiedHow);
    }

    copied(key, how) {
        return new ImpactViewerPageDetailTempData(this.open, this.view, key, how);
    }
}

class ImpactViewerPageDetailDataMirror extends DataMirror {
    static CAP = 15;
    static VIEWS = new Map([['chart', 'chart'], ['tables', 'tables']]);
    static COPY_FEEDBACK = new Map([['copied', 'copied'], ['selected', 'selected: press Ctrl+C']]);
    static COVERAGE_CLASSES = new Map([['yes', 'yes'], ['no', 'no'], ['unknown', 'unknown']]);

    static safeLink(link) {
        return typeof link === 'string' && /^https?:\/\//i.test(link) ? link : null;
    }

    static environmentRows(environments, tempData) {
        const mirror = ImpactViewerPageDetailDataMirror;
        return environments.map((environment, index) => ({
            key: String(index),
            name: environment.name,
            url: environment.url,
            href: mirror.safeLink(environment.link),
            feedback: tempData.copiedKey === String(index) ? mirror.COPY_FEEDBACK.get(tempData.copiedHow) || '' : '',
        }));
    }

    static testsText(tests) {
        return tests.length ? tests.join(', ') : 'none';
    }

    static coverageClass(value) {
        return ImpactViewerPageDetailDataMirror.COVERAGE_CLASSES.get(value) || 'unknown';
    }

    static coverageRow(item) {
        return { name: item.name, coverage: item.coverage, coverageClass: ImpactViewerPageDetailDataMirror.coverageClass(item.coverage), tests: ImpactViewerPageDetailDataMirror.testsText(item.tests) };
    }

    static capped(list, section, tempData) {
        const cap = ImpactViewerPageDetailDataMirror.CAP;
        const open = tempData.open.includes(section);
        const shown = open ? list : list.slice(0, cap);
        const hidden = list.length - shown.length;
        return { section, rows: shown, count: list.length, hidden, canExpand: hidden > 0, showToggle: hidden > 0 || (open && list.length > cap) };
    }

    static from(page, tempData) {
        const capped = ImpactViewerPageDetailDataMirror.capped;
        const changed = capped(page.changed_files, 'changed-files', tempData);
        const apis = capped(page.apis, 'apis', tempData);
        const components = capped(page.components, 'components', tempData);
        const traces = capped(page.trace, 'trace', tempData);
        const hasChart = page.trace.length > 0 && page.flow.links.length > 0;
        return new ImpactViewerPageDetailDataMirror({
            uiState: {
                flow: page.flow,
                hasChart,
                view: hasChart ? ImpactViewerPageDetailDataMirror.VIEWS.get(tempData.view) || 'chart' : 'tables',
                title: page.name,
                routes: page.urls.join(', '),
                environments: ImpactViewerPageDetailDataMirror.environmentRows(page.environments, tempData),
                coverage: page.coverage,
                coverageClass: ImpactViewerPageDetailDataMirror.coverageClass(page.coverage),
                changedFiles: { ...changed, rows: changed.rows.map((c) => ({ label: c.label, change: c.change, levelLabel: c.level_label, title: c.file })) },
                apis: { ...apis, rows: apis.rows.map(ImpactViewerPageDetailDataMirror.coverageRow) },
                components: { ...components, rows: components.rows.map(ImpactViewerPageDetailDataMirror.coverageRow) },
                automationRows: page.automation.map((a) => ({ name: a.name, reason: a.reason === null ? '' : a.reason })),
                traces: {
                    ...traces,
                    rows: traces.rows.map((chain, index) => ({
                        number: index + 1,
                        first: chain.length ? chain[0].label : '',
                        last: chain.length ? chain[chain.length - 1].label : '',
                        hops: chain.map((item) => ({ kind: item.kind, label: item.label, note: item.note })),
                    })),
                },
            },
        });
    }
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerPageDetailTempData, ImpactViewerPageDetailDataMirror };
