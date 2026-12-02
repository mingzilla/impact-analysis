const impactViewerHtml = htm.bind(React.createElement);

function ImpactViewerComp({ context, actions }) {
    const guard = useGuard(context, ImpactViewerGuard, null, {});
    React.useEffect(() => ImpactViewerFileDropDom.attach(window, actions.loadFile), [actions]);
    if (guard === null) return null;
    return impactViewerHtml`<div className="impact-viewer__shell" data-ui-id="app">
        ${guard.hasView ? impactViewerHtml`<div className="impact-viewer__body" key=${guard.loads}>
            <aside className="impact-viewer__side" data-ui-id="side">
                <${ImpactViewerHeaderComp} context=${context} />
                <div className="impact-viewer__side-list"><${ImpactViewerExplorerComp} context=${context} /></div>
                <${ImpactViewerFileLoaderComp} actions=${actions} compact=${true} />
            </aside>
            <${ImpactViewerMainComp} context=${context} />
        </div>` : impactViewerHtml`<section className="impact-viewer__empty" data-ui-id="empty">
            <h1 className="impact-viewer__empty-title">Impact view</h1>
            <${ImpactViewerProblemComp} context=${context} />
            <p className="impact-viewer__empty-text">Drop a view file on this window, or choose one.</p>
            <${ImpactViewerFileLoaderComp} actions=${actions} compact=${false} />
        </section>`}
    </div>`;
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerComp };
