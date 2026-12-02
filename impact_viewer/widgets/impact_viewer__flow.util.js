class ImpactViewerFlowTempData {
    constructor(expanded = false, table = false) {
        this.expanded = expanded;
        this.table = table;
        Object.freeze(this);
    }
}

class ImpactViewerFlowDataMirror extends DataMirror {
    static CAP_NODES = 120;
    static MAX_SLOTS = 8;
    static TABLE_ITEMS = 12;
    static LABEL_WIDTH = 150;
    static ROW_HEIGHT = 30;

    static escape(value) {
        return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    static slot(column) {
        return Math.min(column, ImpactViewerFlowDataMirror.MAX_SLOTS - 1) + 1;
    }

    static slots(flow) {
        return flow.color_slots || flow.columns.map((_, index) => ImpactViewerFlowDataMirror.slot(index));
    }

    static columnOf(flow, node) {
        return flow.columns.indexOf(node.type);
    }

    static counts(flow) {
        const counts = flow.columns.map(() => 0);
        flow.nodes.forEach((node) => { counts[ImpactViewerFlowDataMirror.columnOf(flow, node)] += 1; });
        return counts;
    }

    static columnLinks(flow) {
        const columnOf = new Map(flow.nodes.map((node) => [node.id, ImpactViewerFlowDataMirror.columnOf(flow, node)]));
        const total = new Map();
        flow.links.forEach((link) => {
            const key = `${columnOf.get(link.source)}>${columnOf.get(link.target)}`;
            total.set(key, (total.get(key) || 0) + 1);
        });
        return [...total.entries()].map(([key, value]) => {
            const [from, to] = key.split('>').map(Number);
            return { from, to, value };
        }).sort((a, b) => a.from - b.from || a.to - b.to);
    }

    static fullSeries(flow) {
        const slots = ImpactViewerFlowDataMirror.slots(flow);
        return {
            nodes: flow.nodes.map((node) => {
                const column = ImpactViewerFlowDataMirror.columnOf(flow, node);
                return { name: node.id, label: node.label, title: node.title || node.label, column, slot: slots[column], edited: node.edited, page: node.page };
            }),
            links: flow.links.map((link) => ({ source: link.source, target: link.target, value: 1 })),
        };
    }

    static collapsedSeries(flow, counts) {
        const slots = ImpactViewerFlowDataMirror.slots(flow);
        return {
            nodes: flow.columns.map((column, index) => ({ name: `column:${index}`, label: `${column} (${counts[index]})`, title: `${column} (${counts[index]})`, column: index, slot: slots[index], edited: false, page: null })).filter((node) => counts[node.column] > 0),
            links: ImpactViewerFlowDataMirror.columnLinks(flow).map((link) => ({ source: `column:${link.from}`, target: `column:${link.to}`, value: link.value })),
        };
    }

    static unlinkedCount(flow) {
        const linked = new Set();
        flow.links.forEach((link) => { linked.add(link.source); linked.add(link.target); });
        return flow.nodes.filter((node) => !linked.has(node.id)).length;
    }

    static tableRows(flow) {
        const items = ImpactViewerFlowDataMirror.TABLE_ITEMS;
        return flow.columns.map((column, index) => {
            const nodes = flow.nodes.filter((node) => ImpactViewerFlowDataMirror.columnOf(flow, node) === index);
            const edited = nodes.filter((node) => node.edited).length;
            return { column, count: nodes.length, edited, items: nodes.map((node) => node.label).slice(0, items).join(', '), more: Math.max(0, nodes.length - items) };
        });
    }

    static tooltipHtml(info) {
        const escape = ImpactViewerFlowDataMirror.escape;
        if (info.dataType === 'edge') return `${escape(info.data.sourceText)} to ${escape(info.data.targetText)}: ${escape(info.data.value)}`;
        return escape(info.data.title) + (info.data.edited ? ' (code change)' : '');
    }

    static labelText(info) {
        return info.data.text;
    }

    static option(mirror, colors) {
        const textOf = new Map(mirror.series.nodes.map((node) => [node.name, node.title]));
        return {
            animation: false,
            tooltip: { trigger: 'item', triggerOn: 'mousemove', confine: true, formatter: ImpactViewerFlowDataMirror.tooltipHtml },
            series: [{
                type: 'sankey',
                orient: 'horizontal',
                left: 8,
                right: 170,
                top: 8,
                bottom: 8,
                nodeWidth: 14,
                nodeGap: 8,
                nodeAlign: 'left',
                draggable: false,
                emphasis: { focus: 'adjacency' },
                lineStyle: { color: 'source', opacity: 0.35, curveness: 0.5 },
                label: { color: colors.ink, fontSize: 12, position: 'right', formatter: ImpactViewerFlowDataMirror.labelText, width: ImpactViewerFlowDataMirror.LABEL_WIDTH, overflow: 'truncate', ellipsis: '...' },
                data: mirror.series.nodes.map((node) => ({
                    name: node.name,
                    text: node.label,
                    title: node.title,
                    page: node.page,
                    depth: node.column,
                    edited: node.edited,
                    itemStyle: { color: colors.columns[node.slot - 1], borderColor: node.edited ? colors.edited : colors.surface, borderWidth: node.edited ? 4 : 2 },
                    label: { fontWeight: node.edited ? 'bold' : 'normal' },
                })),
                links: mirror.series.links.map((link) => ({ ...link, sourceText: textOf.get(link.source), targetText: textOf.get(link.target) })),
            }],
        };
    }

    static from(flow, tempData) {
        const counts = ImpactViewerFlowDataMirror.counts(flow);
        const collapsed = flow.nodes.length > ImpactViewerFlowDataMirror.CAP_NODES && !tempData.expanded;
        const series = collapsed ? ImpactViewerFlowDataMirror.collapsedSeries(flow, counts) : ImpactViewerFlowDataMirror.fullSeries(flow);
        const perStage = collapsed ? 1 : Math.max(1, ...counts);
        return new ImpactViewerFlowDataMirror({
            uiState: {
                title: flow.title,
                columnNames: flow.columns,
                columnSlots: ImpactViewerFlowDataMirror.slots(flow),
                counts,
                collapsed,
                canExpand: collapsed,
                canCollapse: tempData.expanded && flow.nodes.length > ImpactViewerFlowDataMirror.CAP_NODES,
                editedCount: flow.nodes.filter((node) => node.edited).length,
                unlinkedCount: ImpactViewerFlowDataMirror.unlinkedCount(flow),
                drawable: flow.links.length > 0,
                nodeCount: flow.nodes.length,
                table: tempData.table,
                height: Math.max(220, perStage * ImpactViewerFlowDataMirror.ROW_HEIGHT + 24),
                empty: flow.nodes.length === 0,
                tableRows: ImpactViewerFlowDataMirror.tableRows(flow),
            },
            series,
        });
    }
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerFlowTempData, ImpactViewerFlowDataMirror };
