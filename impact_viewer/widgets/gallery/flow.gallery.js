function FlowGalleryView({ view }) {
    const [clicked, setClicked] = React.useState('');
    if (view.flows.length === 0) return galleryHtml`<p className="gallery__note">this view has no chart</p>`;
    const page = view.pages.find((p) => p.id === clicked);
    return galleryHtml`<div className="gallery">
        ${view.flows.map((flow, index) => galleryHtml`<${ImpactViewerFlowComp} key=${index} index=${index} flow=${flow} onPage=${setClicked} />`)}
        ${page ? galleryHtml`<p className="gallery__note">clicked page: ${page.name}</p>` : null}
    </div>`;
}

galleryMount(['small', 'scale', 'chart_shapes', 'predicted', 'hostile', 'sparse_page', 'empty', 'unsupported', 'backward_link'], FlowGalleryView);
