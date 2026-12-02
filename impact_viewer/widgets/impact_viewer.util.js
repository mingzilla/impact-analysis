class ImpactViewerGuard {
    static getDataDeps(centralStoreData) {
        return [centralStoreData.impactViewerStoreData.activeItems];
    }

    static fromDeps(deps) {
        const [activeItems] = deps;
        return { hasView: activeItems.view !== null, loads: activeItems.loads };
    }
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerGuard };
