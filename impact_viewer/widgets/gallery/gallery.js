const galleryHtml = htm.bind(React.createElement);
const GALLERY_RUN_FOLDER = new URLSearchParams(location.search).get('runs') || '';

function galleryParseListing(text) {
    const names = [];
    for (const match of text.matchAll(/href="([^"]+)"/g)) {
        const name = decodeURIComponent(match[1]);
        if (/^[A-Za-z0-9_.-]+\.json$/.test(name)) names.push(name);
    }
    return names.sort();
}

function galleryAccept(text, source, setView, setProblem) {
    let data;
    try {
        data = JSON.parse(text);
    } catch (error) {
        setView(null);
        setProblem(`${source}: not JSON`);
        return;
    }
    const first = ViewContract.first(data);
    if (first) {
        setView(null);
        setProblem(`${source}: ${first[0] || '(file)'} ${first[1]}`);
        return;
    }
    setProblem('');
    setView(data);
}

function GalleryComp({ fixtures, View }) {
    const [view, setView] = React.useState(null);
    const [problem, setProblem] = React.useState('');
    const [fixture, setFixture] = React.useState('');
    const [runName, setRunName] = React.useState('');
    const [runs, setRuns] = React.useState([]);
    const loadFixture = (name) => fetch(`../../../view_contract/fixtures/${name}.json`).then((r) => r.text()).then((t) => galleryAccept(t, name, setView, setProblem))
        .catch(() => { setView(null); setProblem(`${name}: cannot be fetched. Open this page from a local server, or pick the file below`); });
    const pickFile = (event) => {
        const file = event.target.files[0];
        if (file) file.text().then((t) => galleryAccept(t, file.name, setView, setProblem));
    };
    const dataUrl = new URLSearchParams(location.search).get('data');
    const chooseFixture = (name) => { setFixture(name); setRunName(''); if (name) loadFixture(name); };
    const chooseRun = (name) => { setRunName(name); setFixture(''); if (name) loadUrl(`${GALLERY_RUN_FOLDER}${name}`); };
    const loadUrl = (url) => fetch(url).then((r) => r.text()).then((t) => galleryAccept(t, url, setView, setProblem))
        .catch(() => { setView(null); setProblem(`${url}: cannot be fetched`); });
    React.useEffect(() => {
        if (GALLERY_RUN_FOLDER) fetch(GALLERY_RUN_FOLDER).then((r) => r.text()).then((t) => setRuns(galleryParseListing(t))).catch(() => setRuns([]));
        if (dataUrl) loadUrl(dataUrl); else chooseFixture(fixtures[0]);
    }, []);
    return galleryHtml`<div className="gallery">
        <div className="gallery__bar">
            <label>fixture <select value=${fixture} onChange=${(e) => chooseFixture(e.target.value)}><option value="">-</option>${fixtures.map((n) => galleryHtml`<option key=${n} value=${n}>${n}</option>`)}</select></label>
            ${runs.length ? galleryHtml`<label>run file <select value=${runName} onChange=${(e) => chooseRun(e.target.value)}><option value="">-</option>${runs.map((n) => galleryHtml`<option key=${n} value=${n}>${n.replace('__view.json', '')}</option>`)}</select></label>` : null}
            <label>or a view file <input type="file" accept=".json,application/json" onChange=${pickFile} /></label>
        </div>
        ${problem ? galleryHtml`<div className="gallery__problem" role="alert">${problem}</div>` : null}
        ${view ? galleryHtml`<${GalleryBoundary} key=${view.title}><${View} view=${view} /><//>` : null}
    </div>`;
}

class GalleryBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { message: '' };
    }

    static getDerivedStateFromError(error) {
        return { message: String(error.message || error) };
    }

    render() {
        if (this.state.message) return galleryHtml`<div className="gallery__problem" role="alert">the widget failed: ${this.state.message}</div>`;
        return this.props.children;
    }
}

function galleryMount(fixtures, View) {
    ReactDOM.createRoot(document.getElementById('root')).render(galleryHtml`<${GalleryBoundary}><${GalleryComp} fixtures=${fixtures} View=${View} /><//>`);
}
