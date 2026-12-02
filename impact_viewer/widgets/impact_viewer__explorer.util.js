class ImpactViewerExplorerGuard {
    static getDataDeps(centralStoreData) {
        const activeItems = centralStoreData.impactViewerStoreData.activeItems;
        return [activeItems.view, activeItems.selected];
    }

    static fromDeps(deps) {
        const [view, selected] = deps;
        return { pages: view.pages, selected };
    }
}

class ImpactViewerExplorerDataMirror extends DataMirror {
    static nextFocus(key, current, count) {
        if (count === 0) return null;
        if (key === 'ArrowDown') return Math.min(current + 1, count - 1);
        if (key === 'ArrowUp') return current <= 0 ? null : current - 1;
        if (key === 'Home') return 0;
        if (key === 'End') return count - 1;
        return null;
    }

    static from(guard) {
        const rows = guard.pages
            .map((page) => ({ key: ImpactViewerActiveItems.pageKey(page.id), name: page.name, selected: guard.selected === ImpactViewerActiveItems.pageKey(page.id) }));
        return new ImpactViewerExplorerDataMirror({
            uiState: {
                overviewSelected: guard.selected === ImpactViewerActiveItems.OVERVIEW,
                count: rows.length,
                none: rows.length === 0,
            },
            rows,
        });
    }
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerExplorerGuard, ImpactViewerExplorerDataMirror };
