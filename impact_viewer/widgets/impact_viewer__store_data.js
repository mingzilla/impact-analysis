class ImpactViewerActiveItems {
    static OVERVIEW = 'overview';
    static PAGE_PREFIX = 'page:';

    static pageKey(id) {
        return `${ImpactViewerActiveItems.PAGE_PREFIX}${id}`;
    }

    static pageIdOf(selected) {
        return selected.startsWith(ImpactViewerActiveItems.PAGE_PREFIX) ? selected.slice(ImpactViewerActiveItems.PAGE_PREFIX.length) : null;
    }

    constructor() {
        this.loads = 0;
        this.view = null;
        this.source = '';
        this.problem = '';
        this.selected = ImpactViewerActiveItems.OVERVIEW;
        this.sortColumn = '';
        this.sortDirection = 'ascending';
    }
}

class ImpactViewerStoreData {
    constructor() {
        this.activeItems = new ImpactViewerActiveItems();
    }
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerActiveItems, ImpactViewerStoreData };
