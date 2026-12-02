const impactViewerFileLoaderHtml = htm.bind(React.createElement);

function ImpactViewerFileLoaderComp({ actions, compact }) {
    const onChange = (event) => {
        const file = event.target.files && event.target.files[0];
        if (file) actions.loadFile(file);
        event.target.value = '';
    };
    return impactViewerFileLoaderHtml`<label className=${compact ? 'impact-viewer__file-loader impact-viewer__file-loader--compact' : 'impact-viewer__file-loader'} data-ui-id="file-loader">
        <span className="impact-viewer__file-loader__text">${compact ? 'drop file here to open' : 'drop a view file here, or click to choose one'}</span>
        <input className="impact-viewer__file-loader__input" type="file" accept=".json,application/json" onChange=${onChange} data-ui-id="file-loader.picker" />
    </label>`;
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerFileLoaderComp };
