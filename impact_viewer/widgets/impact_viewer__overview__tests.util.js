class ImpactViewerOverviewTestsTempData {
    constructor(done = '', how = '') {
        this.done = done;
        this.how = how;
        Object.freeze(this);
    }
}

class ImpactViewerOverviewTestsGuard {
    static getDataDeps(centralStoreData, tempData) {
        const view = centralStoreData.impactViewerStoreData.activeItems.view;
        return [view && view.tests, view && view.pages, tempData];
    }

    static fromDeps(deps) {
        const [tests, pages, tempData] = deps;
        return { tests, pages, done: tempData.done, how: tempData.how };
    }
}

class ImpactViewerOverviewTestsDataMirror extends DataMirror {
    static FEEDBACK = new Map([['copied', 'copied'], ['selected', 'selected: press Ctrl+C']]);

    static feedback(guard, key) {
        return guard.done === key ? ImpactViewerOverviewTestsDataMirror.FEEDBACK.get(guard.how) || '' : '';
    }

    static group(guard, id, title, list, command, note) {
        const names = new Map(guard.pages.map((page) => [page.id, page.name]));
        const feedback = ImpactViewerOverviewTestsDataMirror.feedback;
        return {
            id,
            title,
            count: list.length,
            all: { key: `${id}:all`, command, note, feedback: feedback(guard, `${id}:all`) },
            rows: list.map((test, index) => ({
                key: `${id}:${index}`,
                name: test.name,
                command: test.command,
                note: test.note,
                feedback: feedback(guard, `${id}:${index}`),
                pages: test.pages.map((pageId) => ({ key: ImpactViewerActiveItems.pageKey(pageId), name: names.get(pageId) })),
            })),
        };
    }

    static from(guard) {
        const tests = guard.tests;
        return new ImpactViewerOverviewTestsDataMirror({
            groups: [
                ImpactViewerOverviewTestsDataMirror.group(guard, 'automation', 'Automation tests', tests.automation, tests.automation_command, tests.automation_note),
                ImpactViewerOverviewTestsDataMirror.group(guard, 'api', 'Api tests', tests.api, tests.api_command, tests.api_note),
            ],
        });
    }
}

if (typeof module !== 'undefined') module.exports = { ImpactViewerOverviewTestsTempData, ImpactViewerOverviewTestsGuard, ImpactViewerOverviewTestsDataMirror };
