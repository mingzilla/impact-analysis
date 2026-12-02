const impactViewerHeaderHtml = htm.bind(React.createElement);

function ImpactViewerHeaderComp({ context }) {
    const guard = useGuard(context, ImpactViewerHeaderGuard, null, {});
    const mirror = React.useMemo(() => (guard ? ImpactViewerHeaderDataMirror.from(guard) : null), [guard]);
    if (guard === null) return null;
    const ui = mirror.uiState;
    return impactViewerHeaderHtml`<header className="impact-viewer__header" data-ui-id="header">
        <h1 className="impact-viewer__header__title" data-ui-id="header.title">${ui.title}</h1>
        <span className=${`impact-viewer__header__badge impact-viewer__header__badge--${ui.badgeModifier}`} data-ui-id="header.badge">${ui.badgeLabel}</span>
    </header>`;
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerHeaderComp };
