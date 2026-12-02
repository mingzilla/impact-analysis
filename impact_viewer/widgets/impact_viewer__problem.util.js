class ImpactViewerProblemGuard {
    static getDataDeps(centralStoreData) {
        return [centralStoreData.impactViewerStoreData.activeItems];
    }

    static fromDeps(deps) {
        const [activeItems] = deps;
        return { problem: activeItems.problem };
    }
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerProblemGuard };
