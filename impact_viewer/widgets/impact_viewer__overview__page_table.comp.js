const impactViewerOverviewPageTableHtml = htm.bind(React.createElement);

function ImpactViewerOverviewPageTableComp({ context }) {
    const html = impactViewerOverviewPageTableHtml;
    const guard = useGuard(context, ImpactViewerOverviewPageTableGuard, null, {});
    const mirror = React.useMemo(() => (guard ? ImpactViewerOverviewPageTableDataMirror.from(guard) : null), [guard]);
    if (guard === null) return null;
    if (mirror.uiState.none) return html`<p className="impact-viewer__overview__page-table-none">none</p>`;
    const select = (key) => context.store.patchActiveItems('impactViewerStoreData', { selected: key });
    const sortBy = (id) => context.store.patchActiveItems('impactViewerStoreData', ImpactViewerOverviewPageTableDataMirror.next(guard, id));
    return html`<table className="impact-viewer__overview__page-table" data-ui-id="page-table">
        <thead><tr>${mirror.headers.map((header) => html`<th key=${header.id} aria-sort=${header.sort}>
            <button type="button" className="impact-viewer__overview__page-table-sort" onClick=${() => sortBy(header.id)} data-ui-id=${`page-table.sort.${header.id}`}>${header.label}${header.sort === 'ascending' ? ' ▲' : header.sort === 'descending' ? ' ▼' : ''}</button></th>`)}</tr></thead>
        <tbody>${mirror.rows.map((row) => html`<tr key=${row.key}>
            ${row.cells.map((cell) => html`<td key=${cell.key}>${cell.text}</td>`)}
            <td><button type="button" className="impact-viewer__overview__page-table-page" onClick=${() => select(row.key)} data-ui-id=${`page-table.${row.key}`}>${row.name}</button></td>
            <td><span className=${`impact-viewer__overview__page-table-coverage impact-viewer__overview__page-table-coverage--${row.coverageModifier}`}>${row.coverage}</span></td></tr>`)}</tbody>
    </table>`;
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerOverviewPageTableComp };
