const impactViewerOverviewHtml = htm.bind(React.createElement);

function impactViewerOverviewSection(section, count, children, showCount = true, statement = null) {
    const html = impactViewerOverviewHtml;
    const number = count === null || !showCount ? null : html` <span className="impact-viewer__overview__count">${count}</span>`;
    const statementNode = statement === null ? null : html`<p className="impact-viewer__overview__statement" data-ui-id=${`overview.${section.id}.statement`}>${statement}</p>`;
    const bodyNode = count === 0 ? html`<p className="impact-viewer__overview__none">none</p>` : children;
    if (section.collapsed) {
        return html`<section className="impact-viewer__overview__section" data-ui-id=${`overview.${section.id}`}>
            <details className="impact-viewer__overview__collapsible" data-ui-id=${`overview.${section.id}.details`}>
                <summary className="impact-viewer__overview__collapsible-summary" data-ui-id=${`overview.${section.id}.toggle`}>${section.title}${number}</summary>
                ${statementNode}
                ${bodyNode}
            </details>
        </section>`;
    }
    return html`<section className="impact-viewer__overview__section" data-ui-id=${`overview.${section.id}`}>
        <h3 className="impact-viewer__overview__heading">${section.title}${number}</h3>
        ${statementNode}
        ${bodyNode}
    </section>`;
}

function impactViewerOverviewBullets(section) {
    const html = impactViewerOverviewHtml;
    return impactViewerOverviewSection(section, section.bullets.length, html`<ul className="impact-viewer__overview__bullets" data-ui-id=${`overview.${section.id}.bullets`}>${section.bullets.map((item) => html`<li key=${item.key}>${item.text}</li>`)}</ul>`, false);
}

function impactViewerOverviewTable(section) {
    const html = impactViewerOverviewHtml;
    const table = section.table;
    return impactViewerOverviewSection(section, null, html`<div>
        <table className="impact-viewer__overview__counts" data-ui-id=${`overview.${section.id}.table`}>
            <thead><tr>${table.header.map((cell) => html`<th scope="col" key=${cell.key}>${cell.text}</th>`)}</tr></thead>
            <tbody>${table.rows.map((row) => html`<tr key=${row.key}>${row.cells.map((cell) => (cell.key === 0 ? html`<th scope="row" key=${cell.key}>${cell.text}</th>` : html`<td key=${cell.key}>${cell.text}</td>`))}</tr>`)}</tbody>
        </table>
        ${table.footer === null ? null : html`<p className="impact-viewer__overview__verify" data-ui-id=${`overview.${section.id}.footer`}>${table.footer}</p>`}
    </div>`, false);
}

function impactViewerOverviewReferences(mirror) {
    const html = impactViewerOverviewHtml;
    if (mirror.references.length === 0) return null;
    return html`<ul className="impact-viewer__overview__references" data-ui-id="overview.references">${mirror.references.map((reference) => html`<li key=${reference.key}>${reference.link === null
        ? html`<span className="impact-viewer__overview__reference" title=${reference.title} data-ui-id=${`overview.references.${reference.key}`}>${reference.label}</span>`
        : html`<a className="impact-viewer__overview__reference" href=${reference.link} target="_blank" rel="noopener noreferrer" title=${reference.title} data-ui-id=${`overview.references.${reference.key}`}>${reference.label}</a>`}</li>`)}</ul>`;
}

function impactViewerOverviewGaps(section, mirror) {
    const html = impactViewerOverviewHtml;
    if (mirror.uiState.gapCount === 0) return null;
    return impactViewerOverviewSection(section, mirror.uiState.gapCount, html`<ul className="impact-viewer__overview__gaps">${mirror.gaps.map((gap) => html`<li key=${gap.key}>${gap.text}</li>`)}</ul>`, true, ImpactViewerOverviewWords.STATEMENTS.gaps);
}

function impactViewerOverviewUntraced(section, mirror) {
    const html = impactViewerOverviewHtml;
    const words = ImpactViewerOverviewWords;
    return impactViewerOverviewSection(section, mirror.uiState.untracedCount, html`<div>
    <dl className="impact-viewer__overview__verdicts" data-ui-id="overview.no_known_impact.verdicts">${words.VERDICTS.map(([verdict, meaning]) => html`<div key=${verdict}><dt>${verdict}</dt><dd>${meaning}</dd></div>`)}</dl>
    <table className="impact-viewer__overview__table">
        <thead><tr><th>file</th><th>verdict</th><th>reason</th></tr></thead>
        <tbody>${mirror.untracedRows.map((row) => html`<tr key=${row.key}>
            <td className="impact-viewer__overview__file">${row.file}</td>
            <td><span className=${`impact-viewer__overview__verdict impact-viewer__overview__verdict--${row.modifier}`}>${row.verdict}</span></td>
            <td>${row.reason}</td></tr>`)}</tbody>
    </table></div>`, true, words.STATEMENTS.no_known_impact);
}

function impactViewerOverviewExcluded(section, mirror) {
    const html = impactViewerOverviewHtml;
    const words = ImpactViewerOverviewWords;
    return impactViewerOverviewSection(section, mirror.uiState.excludedCount, html`<div>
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
    </div>`, true, words.STATEMENTS.excluded);
}

function impactViewerOverviewBuiltIn(section, mirror, guard, context, onPage) {
    const html = impactViewerOverviewHtml;
    const statements = ImpactViewerOverviewWords.STATEMENTS;
    if (section.id === 'pages_affected') {
        return impactViewerOverviewSection(section, mirror.uiState.flowCount, html`<div className="impact-viewer__overview__charts">${guard.flows.map((flow, index) => html`<${ImpactViewerFlowComp} key=${index} index=${index} flow=${flow} onPage=${onPage} />`)}</div>`, false, statements.pages_affected);
    }
    if (section.id === 'automation_coverage') return impactViewerOverviewSection(section, null, html`<${ImpactViewerOverviewPageTableComp} context=${context} />`, false, statements.automation_coverage);
    if (section.id === 'tests_to_run') return impactViewerOverviewSection(section, null, html`<${ImpactViewerOverviewTestsComp} context=${context} />`, false, statements.tests_to_run);
    if (section.id === 'gaps') return impactViewerOverviewGaps(section, mirror);
    if (section.id === 'excluded') return impactViewerOverviewExcluded(section, mirror);
    if (section.id === 'no_known_impact') return impactViewerOverviewUntraced(section, mirror);
    return null;
}

function impactViewerOverviewDraw(section, mirror, guard, context, onPage) {
    if (section.style === 'bullets') return impactViewerOverviewBullets(section);
    if (section.style === 'table') return impactViewerOverviewTable(section);
    return impactViewerOverviewBuiltIn(section, mirror, guard, context, onPage);
}

function ImpactViewerOverviewComp({ context }) {
    const html = impactViewerOverviewHtml;
    const guard = useGuard(context, ImpactViewerOverviewGuard, null, {});
    const mirror = React.useMemo(() => (guard ? ImpactViewerOverviewDataMirror.from(guard) : null), [guard]);
    if (guard === null) return null;
    const onPage = (pageId) => context.store.patchActiveItems('impactViewerStoreData', { selected: ImpactViewerActiveItems.pageKey(pageId) });
    return html`<article className="impact-viewer__overview" data-ui-id="overview">
        <div className="impact-viewer__overview__title-row" data-ui-id="overview.title-row">
            <h2 className="impact-viewer__overview__title">Overview</h2>
            ${impactViewerOverviewReferences(mirror)}
        </div>
        ${mirror.sections.map((section) => html`<${React.Fragment} key=${section.key}>${impactViewerOverviewDraw(section, mirror, guard, context, onPage)}<//>`)}
    </article>`;
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerOverviewComp };
