const impactViewerOverviewTestsHtml = htm.bind(React.createElement);

function impactViewerOverviewTestsCommand(command, key, feedback, onCopy) {
    const html = impactViewerOverviewTestsHtml;
    return html`<span className="impact-viewer__overview__tests-command">
        <code className="impact-viewer__overview__tests-code" data-ui-id=${`tests.${key}.command`}>${command}</code>
        <button type="button" className="impact-viewer__overview__tests-copy" onClick=${(event) => onCopy(key, command, event.currentTarget.parentElement.querySelector('code'))} data-ui-id=${`tests.${key}.copy`}>copy</button>
        ${feedback ? html`<span className="impact-viewer__overview__tests-feedback" role="status" data-ui-id=${`tests.${key}.feedback`}>${feedback}</span>` : null}
    </span>`;
}

function impactViewerOverviewTestsGroup(group, onCopy, onPage) {
    const html = impactViewerOverviewTestsHtml;
    const all = group.all;
    return html`<section className="impact-viewer__overview__tests-group" data-ui-id=${`tests.${group.id}`} key=${group.id}>
        <h4 className="impact-viewer__overview__tests-heading">${group.title} <span className="impact-viewer__overview__tests-count">${group.count}</span></h4>
        <p className="impact-viewer__overview__tests-all" data-ui-id=${`tests.${group.id}.all`}>All at once: ${all.command === null ? html`<span>no single command</span>` : impactViewerOverviewTestsCommand(all.command, all.key, all.feedback, onCopy)}</p>
        ${all.note === null ? null : html`<p className="impact-viewer__overview__tests-note" data-ui-id=${`tests.${group.id}.note`}>${all.note}</p>`}
        ${group.count === 0 ? html`<p className="impact-viewer__overview__tests-none">none</p>` : html`<details className="impact-viewer__overview__tests-details" data-ui-id=${`tests.${group.id}.details`}>
            <summary className="impact-viewer__overview__tests-summary" data-ui-id=${`tests.${group.id}.toggle`}>Individual tests ${group.count}</summary>
            <table className="impact-viewer__overview__tests-table">
            <thead><tr><th>test</th><th>pages</th><th>command</th></tr></thead>
            <tbody>${group.rows.map((row) => html`<tr key=${row.key}>
                <td>${row.name}</td>
                <td>${row.pages.length === 0 ? html`<span className="impact-viewer__overview__tests-none">none</span>` : row.pages.map((page) => html`<button type="button" className="impact-viewer__overview__tests-page" key=${page.key} onClick=${() => onPage(page.key)} data-ui-id=${`tests.${row.key}.${page.key}`}>${page.name}</button>`)}</td>
                <td>${row.command === null ? html`<span className="impact-viewer__overview__tests-note">${row.note}</span>` : impactViewerOverviewTestsCommand(row.command, row.key, row.feedback, onCopy)}</td></tr>`)}</tbody>
            </table>
        </details>`}
    </section>`;
}

function ImpactViewerOverviewTestsComp({ context }) {
    const html = impactViewerOverviewTestsHtml;
    const [tempData, setTempData] = React.useState(new ImpactViewerOverviewTestsTempData());
    const guard = useGuard(context, ImpactViewerOverviewTestsGuard, tempData, {});
    const mirror = React.useMemo(() => (guard ? ImpactViewerOverviewTestsDataMirror.from(guard) : null), [guard]);
    if (guard === null) return null;
    const onCopy = async (key, text, element) => {
        const how = await ImpactViewerOverviewTestsDom.copy(window, text, element);
        setTempData(new ImpactViewerOverviewTestsTempData(key, how));
    };
    const onPage = (key) => context.store.patchActiveItems('impactViewerStoreData', { selected: key });
    return html`<div className="impact-viewer__overview__tests">${mirror.groups.map((group) => impactViewerOverviewTestsGroup(group, onCopy, onPage))}</div>`;
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerOverviewTestsComp };
