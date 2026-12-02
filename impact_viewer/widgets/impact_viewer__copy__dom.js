class ImpactViewerCopyDom {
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
                ImpactViewerCopyDom.select(windowObject, element);
                return 'selected';
            }
        }
        ImpactViewerCopyDom.select(windowObject, element);
        return 'selected';
    }
}

if (typeof module !== 'undefined') module.exports = ImpactViewerCopyDom;
