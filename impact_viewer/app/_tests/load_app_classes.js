const path = require('node:path');
const root = path.join(__dirname, '..', '..');
const from = (file) => require(path.join(root, file));

globalThis.DataMirror = from('common/util/data_mirror.js');
Object.assign(globalThis, {
    ViewContract: from('common/util/view_contract.js'),
    Immutable: from('common/store/immutable.js'),
    ChangeDetection: from('common/store/change_detection.js'),
    Broadcaster: from('common/store/broadcaster.js'),
    CentralStoreData: from('common/store/central_store_data.js'),
    CentralStore: from('common/store/central_store.js'),
    ...from('widgets/impact_viewer__store_data.js'),
    ImpactViewerLoadServiceUtil: from('widgets/impact_viewer__load__service.util.js'),
    ...from('widgets/impact_viewer__overview.util.js'),
    ...from('widgets/impact_viewer__overview__page_table.util.js'),
    ...from('widgets/impact_viewer__explorer.util.js'),
    ...from('widgets/impact_viewer__overview__tests.util.js'),
    ...from('widgets/impact_viewer__header.util.js'),
    ...from('widgets/impact_viewer__main.util.js'),
    ...from('widgets/impact_viewer__problem.util.js'),
    ...from('widgets/impact_viewer.util.js'),
});
globalThis.AppCentralStoreData = from('app/app_central_store_data.js');
globalThis.ImpactViewerLoadService = from('widgets/impact_viewer__load__service.js');

module.exports = { root };
