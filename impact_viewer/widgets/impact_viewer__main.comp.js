const impactViewerMainHtml = htm.bind(React.createElement);

function ImpactViewerMainComp({ context }) {
    const guard = useGuard(context, ImpactViewerMainGuard, null, {});
    const mirror = React.useMemo(() => (guard ? ImpactViewerMainDataMirror.from(guard) : null), [guard]);
    if (guard === null) return null;
    const kind = mirror.uiState.kind;
    const body = kind === 'page' ? impactViewerMainHtml`<${ImpactViewerPageDetailComp} page=${mirror.page} />`
        : kind === 'missing' ? impactViewerMainHtml`<p className="impact-viewer__main__none">none</p>`
        : impactViewerMainHtml`<${ImpactViewerOverviewComp} context=${context} />`;
    return impactViewerMainHtml`<main className="impact-viewer__main" data-ui-id="main">${body}</main>`;
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerMainComp };
