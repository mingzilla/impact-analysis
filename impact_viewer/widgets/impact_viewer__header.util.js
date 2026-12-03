class ImpactViewerHeaderGuard {
    static getDataDeps(centralStoreData) {
        return [centralStoreData.impactViewerStoreData.activeItems.view];
    }

    static fromDeps(deps) {
        const [view] = deps;
        return { title: view.title };
    }
}

class ImpactViewerHeaderDataMirror extends DataMirror {
    static from(guard) {
        return new ImpactViewerHeaderDataMirror({
            uiState: {
                title: guard.title,
            },
        });
    }
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerHeaderGuard, ImpactViewerHeaderDataMirror };
