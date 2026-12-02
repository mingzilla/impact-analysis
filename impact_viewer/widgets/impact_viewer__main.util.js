class ImpactViewerMainGuard {
    static getDataDeps(centralStoreData) {
        const activeItems = centralStoreData.impactViewerStoreData.activeItems;
        return [activeItems.view, activeItems.selected];
    }

    static fromDeps(deps) {
        const [view, selected] = deps;
        return { view, selected };
    }
}

class ImpactViewerMainDataMirror extends DataMirror {
    static from(guard) {
        const pageId = ImpactViewerActiveItems.pageIdOf(guard.selected);
        const page = pageId === null ? null : guard.view.pages.find((candidate) => candidate.id === pageId) || null;
        const kind = pageId === null ? 'overview' : page ? 'page' : 'missing';
        return new ImpactViewerMainDataMirror({
            uiState: { kind },
            page,
        });
    }
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerMainGuard, ImpactViewerMainDataMirror };
