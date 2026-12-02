const impactViewerOverviewHtml = htm.bind(React.createElement);

function impactViewerOverviewSection(id, title, count, children, showCount = true, statement = null) {
    const html = impactViewerOverviewHtml;
    return html`<section className="impact-viewer__overview__section" data-ui-id=${`overview.${id}`}>
        <h3 className="impact-viewer__overview__heading">${title}${count === null || !showCount ? null : html` <span className="impact-viewer__overview__count">${count}</span>`}</h3>
        ${statement === null ? null : html`<p className="impact-viewer__overview__statement" data-ui-id=${`overview.${id}.statement`}>${statement}</p>`}
        ${count === 0 ? html`<p className="impact-viewer__overview__none">none</p>` : children}
    </section>`;
}

function impactViewerOverviewSummary(mirror) {
    const html = impactViewerOverviewHtml;
    return impactViewerOverviewSection('summary', 'Summary', null, html`<div>
        <table className="impact-viewer__overview__counts" data-ui-id="overview.summary.table"><tbody>${mirror.counts.map((count, index) => html`<tr key=${index}><th scope="row">${count.label}</th><td>${count.value}</td></tr>`)}</tbody></table>
        <p className="impact-viewer__overview__verify" data-ui-id="overview.verify">${mirror.uiState.verify}</p>
    </div>`);
}

function impactViewerOverviewGaps(mirror) {
    const html = impactViewerOverviewHtml;
    const words = ImpactViewerOverviewWords.SECTIONS.gaps;
    if (mirror.uiState.gapCount === 0) return null;
    return impactViewerOverviewSection('gaps', words.title, mirror.uiState.gapCount, html`<ul className="impact-viewer__overview__gaps">${mirror.gaps.map((gap) => html`<li key=${gap.key}>${gap.text}</li>`)}</ul>`, true, words.statement);
}

function impactViewerOverviewUntraced(mirror) {
    const html = impactViewerOverviewHtml;
    const words = ImpactViewerOverviewWords;
    return impactViewerOverviewSection('untraced', words.SECTIONS.untraced.title, mirror.uiState.untracedCount, html`<div>
    <dl className="impact-viewer__overview__verdicts" data-ui-id="overview.untraced.verdicts">${words.VERDICTS.map(([verdict, meaning]) => html`<div key=${verdict}><dt>${verdict}</dt><dd>${meaning}</dd></div>`)}</dl>
    <table className="impact-viewer__overview__table">
        <thead><tr><th>file</th><th>verdict</th><th>reason</th></tr></thead>
        <tbody>${mirror.untracedRows.map((row) => html`<tr key=${row.key}>
            <td className="impact-viewer__overview__file">${row.file}</td>
            <td><span className=${`impact-viewer__overview__verdict impact-viewer__overview__verdict--${row.modifier}`}>${row.verdict}</span></td>
            <td>${row.reason}</td></tr>`)}</tbody>
    </table></div>`, true, words.SECTIONS.untraced.statement);
}

function impactViewerOverviewExcluded(mirror) {
    const html = impactViewerOverviewHtml;
    const words = ImpactViewerOverviewWords;
    return impactViewerOverviewSection('excluded', words.SECTIONS.excluded.title, mirror.uiState.excludedCount, html`<div>
    <table className="impact-viewer__overview__table" data-ui-id="overview.excluded.table">
        <thead><tr>${words.EXCLUDED_COLUMNS.map((column) => html`<th key=${column}>${column}</th>`)}</tr></thead>
        <tbody>${mirror.excludedRows.map((row) => html`<tr key=${row.key}>
            <td className="impact-viewer__overview__file">${row.file}</td>
            <td>${row.reason}</td>
            <td>${row.users}</td>
            <td>${row.threshold}</td></tr>`)}</tbody>
    </table>
    ${mirror.excludedHelp.map((help) => html`<details key=${help.key} className="impact-viewer__overview__help" data-ui-id=${`overview.excluded.help:${help.key}`}>
        <summary className="impact-viewer__overview__help-summary" data-ui-id=${`overview.excluded.help:${help.key}.toggle`}>${help.title}</summary>
        <table className="impact-viewer__overview__table">
            <thead><tr>${words.HELP_COLUMNS.map((column) => html`<th key=${column}>${column}</th>`)}</tr></thead>
            <tbody>${help.reasons.map((reason) => html`<tr key=${reason.key}><td>${reason.reason}</td><td>${reason.level}</td><td>${reason.meaning}</td></tr>`)}</tbody>
        </table>
    </details>`)}
    </div>`, true, words.SECTIONS.excluded.statement);
}

function impactViewerOverviewMethod(mirror) {
    const html = impactViewerOverviewHtml;
    return html`<section className="impact-viewer__overview__section" data-ui-id="overview.method">
        <details className="impact-viewer__overview__method">
            <summary className="impact-viewer__overview__method-summary" data-ui-id="overview.method.toggle">${ImpactViewerOverviewWords.SECTIONS.method.title}</summary>
            ${mirror.uiState.methodCount === 0 ? html`<p className="impact-viewer__overview__none">none</p>` : mirror.methods.map((table) => html`<div key=${table.key}>
                <h4 className="impact-viewer__overview__method-title">${table.title}</h4>
                <table className="impact-viewer__overview__table">
                    <thead><tr>${table.columns.map((column) => html`<th key=${column.key}>${column.text}</th>`)}</tr></thead>
                    <tbody>${table.rows.map((row) => html`<tr key=${row.key}>${row.cells.map((cell) => html`<td key=${cell.key}>${cell.text}</td>`)}</tr>`)}</tbody>
                </table></div>`)}
        </details>
    </section>`;
}

function ImpactViewerOverviewComp({ context }) {
    const html = impactViewerOverviewHtml;
    const guard = useGuard(context, ImpactViewerOverviewGuard, null, {});
    const mirror = React.useMemo(() => (guard ? ImpactViewerOverviewDataMirror.from(guard) : null), [guard]);
    if (guard === null) return null;
    const sections = ImpactViewerOverviewWords.SECTIONS;
    const onPage = (pageId) => context.store.patchActiveItems('impactViewerStoreData', { selected: ImpactViewerActiveItems.pageKey(pageId) });
    return html`<article className="impact-viewer__overview" data-ui-id="overview">
        <h2 className="impact-viewer__overview__title">Overview</h2>
        ${impactViewerOverviewSummary(mirror)}
        ${impactViewerOverviewSection('charts', sections.charts.title, mirror.uiState.flowCount, html`<div className="impact-viewer__overview__charts">${guard.flows.map((flow, index) => html`<${ImpactViewerFlowComp} key=${index} index=${index} flow=${flow} onPage=${onPage} />`)}</div>`, false, sections.charts.statement)}
        <section className="impact-viewer__overview__section" data-ui-id="overview.pages">
            <h3 className="impact-viewer__overview__heading">${sections.pages.title}</h3>
            <p className="impact-viewer__overview__statement" data-ui-id="overview.pages.statement">${sections.pages.statement}</p>
            <${ImpactViewerOverviewPageTableComp} context=${context} />
        </section>
        ${impactViewerOverviewGaps(mirror)}
        <section className="impact-viewer__overview__section" data-ui-id="overview.tests">
            <h3 className="impact-viewer__overview__heading">${sections.tests.title}</h3>
            <p className="impact-viewer__overview__statement" data-ui-id="overview.tests.statement">${sections.tests.statement}</p>
            <${ImpactViewerOverviewTestsComp} context=${context} />
        </section>
        ${impactViewerOverviewExcluded(mirror)}
        ${impactViewerOverviewUntraced(mirror)}
        ${impactViewerOverviewMethod(mirror)}
    </article>`;
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerOverviewComp };
