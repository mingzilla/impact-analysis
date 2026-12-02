class AppCentralStoreData {
    static create() {
        return CentralStoreData.create({ impactViewerStoreData: new ImpactViewerStoreData() });
    }
}

if (typeof module !== 'undefined') module.exports = AppCentralStoreData;
