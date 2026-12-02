class ImpactViewerLoadService {
    constructor(store, reader) {
        this.store = store;
        this.reader = reader;
    }

    write(result, source) {
        const loads = this.store.current.impactViewerStoreData.activeItems.loads + 1;
        this.store.patchActiveItems('impactViewerStoreData', ImpactViewerLoadServiceUtil.changes(result, source, loads));
    }

    accept(text, source) {
        this.write(ImpactViewerLoadServiceUtil.parse(text, source), source);
    }

    async loadFile(file) {
        let text;
        try {
            text = await this.reader.readFile(file);
        } catch (error) {
            this.write(ImpactViewerLoadServiceUtil.cannotRead(file.name), file.name);
            return;
        }
        this.accept(text, file.name);
    }

    async loadUrl(url) {
        let text;
        try {
            text = await this.reader.fetchText(url);
        } catch (error) {
            this.write(ImpactViewerLoadServiceUtil.cannotFetch(url), url);
            return;
        }
        this.accept(text, url);
    }
}

if (typeof module !== 'undefined') module.exports = ImpactViewerLoadService;
