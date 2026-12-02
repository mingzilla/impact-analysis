const impactViewerProblemHtml = htm.bind(React.createElement);

function ImpactViewerProblemComp({ context }) {
    const guard = useGuard(context, ImpactViewerProblemGuard, null, {});
    if (guard === null || guard.problem === '') return null;
    return impactViewerProblemHtml`<div className="impact-viewer__problem" role="alert" data-ui-id="problem">${guard.problem}</div>`;
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerProblemComp };
