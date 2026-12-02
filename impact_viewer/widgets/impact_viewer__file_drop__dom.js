class ImpactViewerFileDropDom {
    static attach(target, onFile) {
        const over = (event) => event.preventDefault();
        const drop = (event) => {
            event.preventDefault();
            const files = event.dataTransfer && event.dataTransfer.files;
            if (files && files.length > 0) onFile(files[0]);
        };
        target.addEventListener('dragover', over);
        target.addEventListener('drop', drop);
        return () => {
            target.removeEventListener('dragover', over);
            target.removeEventListener('drop', drop);
        };
    }
}

if (typeof module !== 'undefined') module.exports = ImpactViewerFileDropDom;
