const impactViewerFlowHtml = htm.bind(React.createElement);

function impactViewerFlowLegend(names, editedCount) {
    const html = impactViewerFlowHtml;
    return html`<ul className="impact-viewer__flow__legend">
        ${editedCount > 0 ? html`<li className="impact-viewer__flow__legend-edited"><span className="impact-viewer__flow__swatch impact-viewer__flow__swatch--edited"></span><strong>code changes</strong></li>` : null}
        ${names.map((name, index) => html`<li key=${index}>
        <span className="impact-viewer__flow__swatch" style=${{ background: `var(--series-${ImpactViewerFlowDataMirror.slot(index)})` }}></span>${name}</li>`)}</ul>`;
}

function impactViewerFlowTable(rows) {
    const html = impactViewerFlowHtml;
    return html`<table className="impact-viewer__flow__table">
        <thead><tr><th>column</th><th>count</th><th>code changes</th><th>items</th></tr></thead>
        <tbody>${rows.map((row, index) => html`<tr key=${index}><td>${row.column}</td><td>${row.count}</td><td>${row.edited}</td>
            <td>${row.items}${row.more > 0 ? html` and ${row.more} more` : null}</td></tr>`)}</tbody>
    </table>`;
}

function ImpactViewerFlowChart({ mirror, onPage, onError }) {
    const host = React.useRef(null);
    const chart = React.useRef(null);
    const colors = () => {
        const style = getComputedStyle(host.current);
        const read = (name) => style.getPropertyValue(name).trim();
        return {
            ink: read('--flow-ink'),
            surface: read('--flow-surface'),
            edited: read('--flow-edited'),
            columns: Array.from({ length: ImpactViewerFlowDataMirror.MAX_SLOTS }, (_, index) => read(`--series-${index + 1}`)),
        };
    };
    React.useEffect(() => {
        chart.current = echarts.init(host.current);
        chart.current.on('click', (info) => {
            if (info.dataType === 'node' && info.data.page && onPage) onPage(info.data.page);
        });
        const resize = () => chart.current.resize();
        window.addEventListener('resize', resize);
        return () => {
            window.removeEventListener('resize', resize);
            chart.current.dispose();
        };
    }, []);
    React.useEffect(() => {
        const draw = () => {
            try {
                chart.current.setOption(ImpactViewerFlowDataMirror.option(mirror, colors()), true);
                onError('');
            } catch (error) {
                onError(String(error.message || error));
            }
        };
        draw();
        const media = matchMedia('(prefers-color-scheme: dark)');
        media.addEventListener('change', draw);
        return () => media.removeEventListener('change', draw);
    }, [mirror]);
    return impactViewerFlowHtml`<div className="impact-viewer__flow__chart" ref=${host} style=${{ height: `${mirror.uiState.height}px` }} role="img" aria-label=${`chart: ${mirror.uiState.title}`}></div>`;
}

function ImpactViewerFlowView({ mirror, error, index = 0, compact = false, onPage, onError, onExpand, onCollapse, onTable }) {
    const html = impactViewerFlowHtml;
    const ui = mirror.uiState;
    const body = ui.empty ? html`<p className="impact-viewer__flow__none">none</p>`
        : ui.table || !ui.drawable ? impactViewerFlowTable(ui.tableRows)
        : html`<${ImpactViewerFlowChart} mirror=${mirror} onPage=${onPage} onError=${onError} />`;
    return html`<section className="impact-viewer__flow">
        <header className="impact-viewer__flow__header">
            ${compact ? null : html`<h2 className="impact-viewer__flow__title">${ui.title}</h2>`}
            <span className="impact-viewer__flow__summary">${ui.counts.map((count, index) => html`<span key=${index}>${index ? ' > ' : ''}${count} ${ui.columnNames[index]}</span>`)}</span>
            ${ui.drawable && !compact ? html`<button className="impact-viewer__flow__button" type="button" onClick=${onTable} data-ui-id=${`flow.${index}.table`}>${ui.table ? 'show as chart' : 'show as table'}</button>` : null}
            ${ui.canExpand ? html`<button className="impact-viewer__flow__button" type="button" onClick=${onExpand} data-ui-id=${`flow.${index}.expand`}>show all ${ui.nodeCount} nodes</button>` : null}
            ${ui.canCollapse ? html`<button className="impact-viewer__flow__button" type="button" onClick=${onCollapse} data-ui-id=${`flow.${index}.collapse`}>show counts only</button>` : null}
        </header>
        ${impactViewerFlowLegend(ui.columnNames, ui.editedCount)}
        ${ui.unlinkedCount > 0 ? html`<p className="impact-viewer__flow__note">${ui.unlinkedCount} ${ui.unlinkedCount === 1 ? 'node has' : 'nodes have'} no link and ${ui.unlinkedCount === 1 ? 'is' : 'are'} in the table only${ui.drawable ? '' : ': nothing to draw'}.</p>` : null}
        ${error ? html`<p className="impact-viewer__flow__error" role="alert">the chart cannot be drawn: ${error}. Use the table.</p>` : null}
        ${body}
    </section>`;
}

function ImpactViewerFlowComp({ flow, index = 0, compact = false, onPage }) {
    const [state, setState] = React.useState({ flow, tempData: new ImpactViewerFlowTempData() });
    if (state.flow !== flow) setState({ flow, tempData: new ImpactViewerFlowTempData() });
    const tempData = state.flow === flow ? state.tempData : new ImpactViewerFlowTempData();
    const [error, setError] = React.useState('');
    const mirror = React.useMemo(() => ImpactViewerFlowDataMirror.from(flow, tempData), [flow, tempData]);
    const change = (expanded, table) => setState({ flow, tempData: new ImpactViewerFlowTempData(expanded, table) });
    return impactViewerFlowHtml`<${ImpactViewerFlowView} mirror=${mirror} error=${error} index=${index} compact=${compact} onPage=${onPage} onError=${setError}
        onExpand=${() => change(true, tempData.table)} onCollapse=${() => change(false, tempData.table)} onTable=${() => change(tempData.expanded, !tempData.table)} />`;
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerFlowView, ImpactViewerFlowComp };
