class ImpactViewerOverviewWords {
    static SECTIONS = {
        charts: { title: 'Pages affected by the code changes', statement: 'How the code changes reach the pages: each chart reads from the left, a code change, to the right, the pages it can affect.' },
        pages: { title: 'Automation coverage of the affected pages', statement: 'Each row is one affected page, with the apis and components that lead to it, and whether an automation test covers it.' },
        tests: { title: 'Automation tests to run', statement: 'These are the existing automation tests that cover the affected pages. Run them to make sure they pass.' },
        excluded: { title: 'Changes excluded from tracing', statement: 'These changes are at file level and many files use them, so tracing them would flag most pages. Run a broad regression for them instead of reading a chain.' },
        untraced: { title: 'Code changes with no known impact', statement: 'The analysis found no path from these changes to a page. Their impact is not known, which is not the same as no impact.' },
        gaps: { title: 'Gaps', statement: 'What the analysis could not cover, apart from what the sections above already show.' },
        method: { title: 'How this was built', statement: null },
    };

    static VERDICTS = [
        ['maybe external', 'an api with no caller found. Something outside the system may call it. Ask, do not delete.'],
        ['likely dead', 'a client file no page uses. Probably unused code. Search for a lazy or dynamic use, then remove it.'],
        ['not followed', 'the scan cannot follow it (a name in a string, a support file). Check by hand.'],
    ];

    static EXCLUDED_COLUMNS = ['File', 'Why it is file level', 'Used by (files)', 'Threshold'];
    static HELP_COLUMNS = ['Reason', 'Level', 'Meaning'];

    static ROW_LABELS = new Map([['apis', 'APIs'], ['api_tests', 'API tests'], ['components', 'Affects: Components'], ['ui_tests', 'UI tests']]);
    static PAGE_HEADER = 'Affects: Pages';
    static COVERAGE_HEADER = 'Automation Coverage';
}

class ImpactViewerOverviewGuard {
    static getDataDeps(centralStoreData) {
        const view = centralStoreData.impactViewerStoreData.activeItems.view;
        return [view, view && view.summary, view && view.untraced, view && view.flows, view && view.method, view && view.excluded, view && view.excluded_help];
    }

    static fromDeps(deps) {
        const [, summary, untraced, flows, method, excluded, excludedHelp] = deps;
        return { summary, untraced, flows, method, excluded, excludedHelp };
    }
}

class ImpactViewerOverviewDataMirror extends DataMirror {
    static VERDICT_MODIFIERS = new Map([['maybe external', 'maybe-external'], ['likely dead', 'likely-dead'], ['not followed', 'not-followed']]);

    static from(guard) {
        return new ImpactViewerOverviewDataMirror({
            uiState: {
                verify: guard.summary.verify,
                gapCount: guard.summary.gaps.length,
                untracedCount: guard.untraced.length,
                excludedCount: guard.excluded.length,
                flowCount: guard.flows.length,
                methodCount: guard.method.length,
            },
            methods: guard.method.map((table, index) => ({
                key: index,
                title: table.title,
                columns: table.columns.map((text, column) => ({ key: column, text })),
                rows: table.rows.map((row, line) => ({ key: line, cells: row.map((text, cell) => ({ key: cell, text })) })),
            })),
            counts: guard.summary.counts.map((count) => ({ label: count.label, value: count.value })),
            gaps: guard.summary.gaps.map((text, index) => ({ key: index, text })),
            excludedHelp: guard.excludedHelp.map((help, index) => ({ key: index, title: help.title, reasons: help.reasons.map((reason, line) => ({ key: line, reason: reason.reason, level: reason.level, meaning: reason.meaning })) })),
            excludedRows: guard.excluded.map((row, index) => ({ key: index, file: row.file, reason: row.reason, users: row.users, threshold: row.threshold })),
            untracedRows: guard.untraced.map((row, index) => ({
                key: index,
                file: row.file,
                reason: row.reason,
                verdict: row.verdict,
                modifier: ImpactViewerOverviewDataMirror.VERDICT_MODIFIERS.get(row.verdict) || 'not-followed',
            })),
        });
    }
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerOverviewWords, ImpactViewerOverviewGuard, ImpactViewerOverviewDataMirror };
