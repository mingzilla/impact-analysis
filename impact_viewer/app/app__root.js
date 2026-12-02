class AppRoot {
    static reader(windowObject) {
        return {
            readFile: (file) => file.text(),
            fetchText: (url) => windowObject.fetch(url).then((response) => {
                if (!response.ok) throw new Error(`${response.status}`);
                return response.text();
            }),
        };
    }

    static start(windowObject) {
        const store = new CentralStore(AppCentralStoreData.create());
        const service = new ImpactViewerLoadService(store, AppRoot.reader(windowObject));
        const actions = { loadFile: (file) => service.loadFile(file) };
        const html = htm.bind(React.createElement);
        ReactDOM.createRoot(windowObject.document.getElementById('root')).render(html`<${ImpactViewerComp} context=${{ store }} actions=${actions} />`);
        const url = new URLSearchParams(windowObject.location.search).get('data');
        if (url) service.loadUrl(url);
    }
}

if (typeof window !== 'undefined' && window.document.getElementById('root')) AppRoot.start(window);
