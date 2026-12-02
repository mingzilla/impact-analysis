function PageDetailGalleryView({ view }) {
    const [pageId, setPageId] = React.useState(view.pages.length ? view.pages[0].id : '');
    const page = view.pages.find((p) => p.id === pageId) || (view.pages.length ? view.pages[0] : null);
    if (!page) return galleryHtml`<p className="gallery__note">this view has no pages</p>`;
    return galleryHtml`<div className="gallery">
        <label>page <select value=${page.id} onChange=${(e) => setPageId(e.target.value)}>${view.pages.map((p) => galleryHtml`<option key=${p.id} value=${p.id}>${p.name}</option>`)}</select></label>
        <${ImpactViewerPageDetailComp} page=${page} />
    </div>`;
}

galleryMount(['small', 'predicted', 'sparse_page', 'hub', 'hostile', 'scale', 'empty', 'unsupported', 'missing_field', 'empty_chain'], PageDetailGalleryView);
