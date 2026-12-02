class ImpactViewerOverviewTestsDom {
    static select(windowObject, element) {
        const selection = windowObject.getSelection();
        const range = windowObject.document.createRange();
        range.selectNodeContents(element);
        selection.removeAllRanges();
        selection.addRange(range);
    }

    static async copy(windowObject, text, element) {
        const clipboard = windowObject.navigator && windowObject.navigator.clipboard;
        if (clipboard && windowObject.isSecureContext !== false) {
            try {
                await clipboard.writeText(text);
                return 'copied';
            } catch (error) {
                ImpactViewerOverviewTestsDom.select(windowObject, element);
                return 'selected';
            }
        }
        ImpactViewerOverviewTestsDom.select(windowObject, element);
        return 'selected';
    }
}

if (typeof module !== 'undefined') module.exports = ImpactViewerOverviewTestsDom;
