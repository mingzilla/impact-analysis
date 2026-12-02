class ImpactViewerOverviewPageTableGuard {
    static getDataDeps(centralStoreData) {
        const activeItems = centralStoreData.impactViewerStoreData.activeItems;
        const view = activeItems.view;
        return [view && view.pages, view && view.row_columns, activeItems.sortColumn, activeItems.sortDirection];
    }

    static fromDeps(deps) {
        const [pages, rowColumns, column, direction] = deps;
        return { pages, rowColumns, column, direction };
    }
}

class ImpactViewerOverviewPageTableDataMirror extends DataMirror {
    static COVERAGE_MODIFIERS = new Map([['yes', 'yes'], ['no', 'no']]);
    static ROW_PREFIX = 'row:';

    static next(guard, column) {
        if (guard.column !== column) return { sortColumn: column, sortDirection: 'ascending' };
        return { sortColumn: column, sortDirection: guard.direction === 'ascending' ? 'descending' : 'ascending' };
    }

    static headers(guard) {
        const prefix = ImpactViewerOverviewPageTableDataMirror.ROW_PREFIX;
        const words = ImpactViewerOverviewWords;
        const all = [...guard.rowColumns.map((key) => ({ id: `${prefix}${key}`, label: words.ROW_LABELS.get(key) || key })), { id: 'name', label: words.PAGE_HEADER }, { id: 'coverage', label: words.COVERAGE_HEADER }];
        return all.map((header) => ({ ...header, sort: guard.column === header.id ? guard.direction : 'none' }));
    }

    static valueOf(page, column) {
        const prefix = ImpactViewerOverviewPageTableDataMirror.ROW_PREFIX;
        if (column === 'name') return page.name;
        if (column === 'coverage') return page.coverage;
        return page.row[column.slice(prefix.length)];
    }

    static ordered(guard) {
        if (guard.column === '') return [...guard.pages];
        const sign = guard.direction === 'ascending' ? 1 : -1;
        const valueOf = ImpactViewerOverviewPageTableDataMirror.valueOf;
        return [...guard.pages].sort((a, b) => sign * String(valueOf(a, guard.column)).localeCompare(String(valueOf(b, guard.column)), undefined, { numeric: true, sensitivity: 'base' }));
    }

    static from(guard) {
        const modifiers = ImpactViewerOverviewPageTableDataMirror.COVERAGE_MODIFIERS;
        return new ImpactViewerOverviewPageTableDataMirror({
            uiState: { none: guard.pages.length === 0 },
            headers: ImpactViewerOverviewPageTableDataMirror.headers(guard),
            rows: ImpactViewerOverviewPageTableDataMirror.ordered(guard).map((page) => ({
                key: ImpactViewerActiveItems.pageKey(page.id),
                name: page.name,
                coverage: page.coverage,
                coverageModifier: modifiers.get(page.coverage) || 'no',
                cells: guard.rowColumns.map((key) => ({ key, text: page.row[key] })),
            })),
        });
    }
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerOverviewPageTableGuard, ImpactViewerOverviewPageTableDataMirror };
