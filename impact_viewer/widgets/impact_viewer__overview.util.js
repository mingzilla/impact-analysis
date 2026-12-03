class ImpactViewerOverviewWords {
    static STATEMENTS = {
        pages_affected: 'How the code changes reach the pages: each chart reads from the left, a code change, to the right, the pages it can affect.',
        automation_coverage: 'Each row is one affected page, with the apis and components that lead to it, and whether an automation test covers it.',
        tests_to_run: 'These are the existing automation tests that cover the affected pages. Run them to make sure they pass.',
        excluded: 'These changes are at file level and many files use them, so tracing them would flag most pages. Run a broad regression for them instead of reading a chain.',
        no_known_impact: 'The analysis found no path from these changes to a page. Their impact is not known, which is not the same as no impact.',
        gaps: 'What the analysis could not cover, apart from what the sections above already show.',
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
        return [view && view.overview_sections, view && view.references, view && view.gaps, view && view.untraced, view && view.flows, view && view.excluded, view && view.excluded_help];
    }

    static fromDeps(deps) {
        const [sections, references, gaps, untraced, flows, excluded, excludedHelp] = deps;
        return { sections, references, gaps, untraced, flows, excluded, excludedHelp };
    }
}

class ImpactViewerOverviewDataMirror extends DataMirror {
    static VERDICT_MODIFIERS = new Map([['maybe external', 'maybe-external'], ['likely dead', 'likely-dead'], ['not followed', 'not-followed']]);

    static openable(link) {
        return typeof link === 'string' && /^https?:\/\//.test(link) ? link : null;
    }

    static section(section, index) {
        const cells = (row) => row.map((text, cell) => ({ key: cell, text }));
        const content = section.content;
        return {
            key: index,
            id: section.page_section_id,
            title: section.title,
            style: section.display_style,
            collapsed: section.is_collapsed,
            bullets: section.display_style === 'bullets' ? content.map((text, line) => ({ key: line, text })) : [],
            table: section.display_style === 'table' ? { header: cells(content.header), rows: content.rows.map((row, line) => ({ key: line, cells: cells(row) })), footer: content.footer } : null,
        };
    }

    static from(guard) {
        return new ImpactViewerOverviewDataMirror({
            uiState: {
                gapCount: guard.gaps.length,
                untracedCount: guard.untraced.length,
                excludedCount: guard.excluded.length,
                flowCount: guard.flows.length,
            },
            sections: guard.sections.map((section, index) => ImpactViewerOverviewDataMirror.section(section, index)),
            references: guard.references.map((reference, index) => ({ key: index, label: reference.label, link: ImpactViewerOverviewDataMirror.openable(reference.link), title: reference.title })),
            gaps: guard.gaps.map((text, index) => ({ key: index, text })),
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
