const impactViewerExplorerHtml = htm.bind(React.createElement);

function ImpactViewerExplorerComp({ context }) {
    const guard = useGuard(context, ImpactViewerExplorerGuard, null, {});
    const mirror = React.useMemo(() => (guard ? ImpactViewerExplorerDataMirror.from(guard) : null), [guard]);
    if (guard === null) return null;
    const select = (key) => context.store.patchActiveItems('impactViewerStoreData', { selected: key });
    const ui = mirror.uiState;
    const onKeyDown = (event) => {
        const items = [...event.currentTarget.querySelectorAll('button')];
        const next = ImpactViewerExplorerDataMirror.nextFocus(event.key, items.indexOf(event.target), items.length);
        if (next === null) return;
        event.preventDefault();
        items[next].focus();
    };
    return impactViewerExplorerHtml`<nav className="impact-viewer__explorer" aria-label="pages" onKeyDown=${onKeyDown} data-ui-id="explorer">
        <ul className="impact-viewer__explorer__list">
            <li><button type="button" className=${ui.overviewSelected ? 'impact-viewer__explorer__item impact-viewer__explorer__item--selected' : 'impact-viewer__explorer__item'}
                aria-current=${ui.overviewSelected ? 'page' : null} onClick=${() => select(ImpactViewerActiveItems.OVERVIEW)} data-ui-id="explorer.overview">Overview</button></li>
        </ul>
        <h2 className="impact-viewer__explorer__heading" data-ui-id="explorer.heading">Pages (${ui.count})</h2>
        ${ui.none ? impactViewerExplorerHtml`<p className="impact-viewer__explorer__none">none</p>` : null}
        <ul className="impact-viewer__explorer__list">${mirror.rows.map((row) => impactViewerExplorerHtml`<li key=${row.key}>
            <button type="button" className=${row.selected ? 'impact-viewer__explorer__item impact-viewer__explorer__item--selected' : 'impact-viewer__explorer__item'}
                aria-current=${row.selected ? 'page' : null} onClick=${() => select(row.key)} data-ui-id=${`explorer.${row.key}`}>${row.name}</button></li>`)}</ul>
    </nav>`;
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerExplorerComp };
