const impactViewerPageDetailHtml = htm.bind(React.createElement);

function impactViewerPageDetailCoverage(value, cssClass) {
    return impactViewerPageDetailHtml`<span className=${`impact-viewer__page-detail__coverage impact-viewer__page-detail__coverage--${cssClass}`}>${value}</span>`;
}

function impactViewerPageDetailSection(title, count, hint, children, cap, onToggle) {
    const html = impactViewerPageDetailHtml;
    return html`<section className="impact-viewer__page-detail__section">
        <h3 className="impact-viewer__page-detail__heading">${title} <span className="impact-viewer__page-detail__count">${count}</span>${hint ? html` <span className="impact-viewer__page-detail__hint">${hint}</span>` : null}</h3>
        ${count === 0 ? html`<p className="impact-viewer__page-detail__none">none</p>` : html`<div>${children}
            ${cap.showToggle ? html`<button className="impact-viewer__page-detail__toggle" type="button" onClick=${() => onToggle(cap.section)} data-ui-id=${`page-detail.${cap.section}.toggle`}>${cap.canExpand ? html`+${cap.hidden} more` : 'show fewer'}</button>` : null}
        </div>`}
    </section>`;
}

function impactViewerPageDetailTable(columns, rows) {
    return impactViewerPageDetailHtml`<table className="impact-viewer__page-detail__table">
        <thead><tr>${columns.map((name) => impactViewerPageDetailHtml`<th key=${name}>${name}</th>`)}</tr></thead>
        <tbody>${rows.map((cells, index) => impactViewerPageDetailHtml`<tr key=${index}>${cells.map((cell, slot) => impactViewerPageDetailHtml`<td key=${slot} title=${cell.title}>${cell.content}</td>`)}</tr>`)}</tbody>
    </table>`;
}

function impactViewerPageDetailEnvironments(rows, onCopy) {
    const html = impactViewerPageDetailHtml;
    if (rows.length === 0) return null;
    return html`<section className="impact-viewer__page-detail__section" data-ui-id="page-detail.environments">
        <h3 className="impact-viewer__page-detail__heading">Open in</h3>
        <table className="impact-viewer__page-detail__table">
            <thead><tr><th>name</th><th>url</th></tr></thead>
            <tbody>${rows.map((row) => html`<tr key=${row.key}>
                <td>${row.name}</td>
                <td><div className="impact-viewer__page-detail__environment">
                    ${row.href
        ? html`<a className="impact-viewer__page-detail__environment-url" href=${row.href} title=${row.href} target="_blank" rel="noopener noreferrer" data-ui-id=${`page-detail.environments.${row.key}.link`}>${row.url}</a>`
        : html`<span className="impact-viewer__page-detail__environment-url" data-ui-id=${`page-detail.environments.${row.key}.text`}>${row.url}</span>`}
                    <span className="impact-viewer__page-detail__environment-copy">
                        ${row.feedback ? html`<span className="impact-viewer__page-detail__hint" role="status" data-ui-id=${`page-detail.environments.${row.key}.feedback`}>${row.feedback}</span>` : null}
                        <button type="button" className="impact-viewer__page-detail__copy" onClick=${(event) => onCopy(row.key, row.url, event.currentTarget.closest('td').querySelector('.impact-viewer__page-detail__environment-url'))} data-ui-id=${`page-detail.environments.${row.key}.copy`}>copy</button>
                    </span>
                </div></td>
            </tr>`)}</tbody>
        </table>
    </section>`;
}

function ImpactViewerPageDetailView({ mirror, onToggle, onView, onCopy }) {
    const ui = mirror.uiState;
    const html = impactViewerPageDetailHtml;
    const plain = (content) => ({ content });
    return html`<article className="impact-viewer__page-detail">
        <header className="impact-viewer__page-detail__header">
            <h2 className="impact-viewer__page-detail__title">${ui.title}</h2>
            <span className="impact-viewer__page-detail__routes">${ui.routes}</span>
            <span className="impact-viewer__page-detail__coverage-label">automation coverage: ${impactViewerPageDetailCoverage(ui.coverage, ui.coverageClass)}</span>
        </header>
        ${ui.hasChart ? html`<div className="impact-viewer__page-detail__switch" role="group" aria-label="view">
            <button type="button" className=${ui.view === 'chart' ? 'impact-viewer__page-detail__switch-button impact-viewer__page-detail__switch-button--on' : 'impact-viewer__page-detail__switch-button'} aria-pressed=${ui.view === 'chart'} onClick=${() => onView('chart')} data-ui-id="page-detail.view.chart">chart</button>
            <button type="button" className=${ui.view === 'tables' ? 'impact-viewer__page-detail__switch-button impact-viewer__page-detail__switch-button--on' : 'impact-viewer__page-detail__switch-button'} aria-pressed=${ui.view === 'tables'} onClick=${() => onView('tables')} data-ui-id="page-detail.view.tables">tables</button>
        </div>` : null}
        ${ui.view === 'tables' ? html`<div className="impact-viewer__page-detail__tables" data-ui-id="page-detail.tables">
        ${impactViewerPageDetailSection('Changed files', ui.changedFiles.count, null,
            impactViewerPageDetailTable(['file', 'change', 'level'], ui.changedFiles.rows.map((row) => [{ content: row.label, title: row.title }, plain(row.change), plain(row.levelLabel)])), ui.changedFiles, onToggle)}
        ${impactViewerPageDetailSection('Apis', ui.apis.count, null,
            impactViewerPageDetailTable(['api', 'coverage', 'api tests'], ui.apis.rows.map((row) => [plain(row.name), plain(impactViewerPageDetailCoverage(row.coverage, row.coverageClass)), plain(row.tests)])), ui.apis, onToggle)}
        ${impactViewerPageDetailSection('Components', ui.components.count, 'where to check on the page',
            impactViewerPageDetailTable(['component', 'coverage', 'ui tests'], ui.components.rows.map((row) => [plain(row.name), plain(impactViewerPageDetailCoverage(row.coverage, row.coverageClass)), plain(row.tests)])), ui.components, onToggle)}
        ${impactViewerPageDetailSection('Automation features', ui.automationRows.length, null,
            impactViewerPageDetailTable(['feature', 'why it covers this page'], ui.automationRows.map((row) => [plain(row.name), plain(row.reason)])), { showToggle: false }, onToggle)}
        </div>` : html`<div className="impact-viewer__page-detail__chart" data-ui-id="page-detail.chart"><${ImpactViewerFlowComp} flow=${ui.flow} index=${0} compact=${true} /></div>`}
        <details className="impact-viewer__page-detail__trace-section" data-ui-id="page-detail.trace.section">
            <summary className="impact-viewer__page-detail__trace-summary" data-ui-id="page-detail.trace.summary">Trace <span className="impact-viewer__page-detail__count">${ui.traces.count}</span> <span className="impact-viewer__page-detail__hint">changed thing to page</span></summary>
            ${ui.traces.count === 0 ? html`<p className="impact-viewer__page-detail__none">none</p>` : html`<div>${ui.traces.rows.map((chain) => html`<details className="impact-viewer__page-detail__trace" key=${chain.number}>
            <summary data-ui-id=${`page-detail.trace.${chain.number}`}>chain ${chain.number}: <span>${chain.first}</span> to <span>${chain.last}</span></summary>
            ${chain.hops.length === 0 ? html`<p className="impact-viewer__page-detail__none">empty chain</p>` : html`<ol className="impact-viewer__page-detail__hops">${chain.hops.map((hop, index) => html`<li key=${index}>
                <span className="impact-viewer__page-detail__kind">${hop.kind}</span> ${hop.label}${hop.note ? html` <em className="impact-viewer__page-detail__note">(${hop.note})</em>` : null}</li>`)}</ol>`}
        </details>`)}
            ${ui.traces.showToggle ? html`<button className="impact-viewer__page-detail__toggle" type="button" onClick=${() => onToggle(ui.traces.section)} data-ui-id=${`page-detail.${ui.traces.section}.toggle`}>${ui.traces.canExpand ? html`+${ui.traces.hidden} more` : 'show fewer'}</button>` : null}</div>`}
        </details>
        ${impactViewerPageDetailEnvironments(ui.environments, onCopy)}
    </article>`;
}

function ImpactViewerPageDetailComp({ page }) {
    const [state, setState] = React.useState({ page, tempData: new ImpactViewerPageDetailTempData() });
    if (state.page !== page) setState({ page, tempData: new ImpactViewerPageDetailTempData() });
    const tempData = state.page === page ? state.tempData : new ImpactViewerPageDetailTempData();
    const mirror = React.useMemo(() => ImpactViewerPageDetailDataMirror.from(page, tempData), [page, tempData]);
    const onToggle = (section) => setState({ page, tempData: tempData.toggled(section) });
    const onView = (view) => setState({ page, tempData: tempData.viewed(view) });
    const onCopy = async (key, text, element) => {
        const how = await ImpactViewerCopyDom.copy(window, text, element);
        setState({ page, tempData: tempData.copied(key, how) });
    };
    return impactViewerPageDetailHtml`<${ImpactViewerPageDetailView} mirror=${mirror} onToggle=${onToggle} onView=${onView} onCopy=${onCopy} />`;
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerPageDetailView, ImpactViewerPageDetailComp };
