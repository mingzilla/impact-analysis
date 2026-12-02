class ImpactViewerHeaderGuard {
    static getDataDeps(centralStoreData) {
        return [centralStoreData.impactViewerStoreData.activeItems.view];
    }

    static fromDeps(deps) {
        const [view] = deps;
        return { title: view.title, badge: view.badge, badgeLabel: view.badge_label };
    }
}

class ImpactViewerHeaderDataMirror extends DataMirror {
    static BADGE_MODIFIERS = new Map([['actual', 'actual'], ['predicted', 'predicted']]);

    static from(guard) {
        return new ImpactViewerHeaderDataMirror({
            uiState: {
                title: guard.title,
                badgeLabel: guard.badgeLabel,
                badgeModifier: ImpactViewerHeaderDataMirror.BADGE_MODIFIERS.get(guard.badge) || 'actual',
            },
        });
    }
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerHeaderGuard, ImpactViewerHeaderDataMirror };
