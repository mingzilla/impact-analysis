const path = require('node:path');
const root = path.join(__dirname, '..', '..');

globalThis.React = require(path.join(root, 'vendor', 'react.production.min.js'));
globalThis.htm = require(path.join(root, 'vendor', 'htm.js'));
globalThis.DataMirror = require(path.join(root, 'common', 'util', 'data_mirror.js'));
Object.assign(globalThis, require(path.join(root, 'widgets', 'impact_viewer__page_detail.util.js')));
Object.assign(globalThis, require(path.join(root, 'widgets', 'impact_viewer__flow.util.js')));
const detail = require(path.join(root, 'widgets', 'impact_viewer__page_detail.comp.js'));
const flow = require(path.join(root, 'widgets', 'impact_viewer__flow.comp.js'));

function expand(node, sink) {
    if (node === null || node === undefined || typeof node === 'boolean') return;
    if (typeof node === 'string' || typeof node === 'number') {
        sink.texts.push(String(node));
        return;
    }
    if (Array.isArray(node)) {
        node.forEach((child) => expand(child, sink));
        return;
    }
    const { type, props } = node;
    sink.elements.push({ type: typeof type === 'string' ? type : type.name, props });
    if (typeof type === 'function' && !sink.leaves.includes(type.name)) {
        expand(type(props), sink);
        return;
    }
    expand(props.children, sink);
}

function walk(element, leaves = ['ImpactViewerFlowChart']) {
    const sink = { texts: [], elements: [], leaves };
    expand(element, sink);
    return { ...sink, text: sink.texts.join(' ') };
}

module.exports = { root, detail, flow, walk };
