class ImpactViewerLoadServiceUtil {
    static problemText(source, first) {
        return `${source}: ${first[0] || '(file)'} ${first[1]}`;
    }

    static parse(text, source) {
        let data;
        try {
            data = JSON.parse(text);
        } catch (error) {
            return { view: null, problem: `${source}: not JSON` };
        }
        const first = ViewContract.first(data);
        if (first) return { view: null, problem: ImpactViewerLoadServiceUtil.problemText(source, first) };
        return { view: data, problem: '' };
    }

    static cannotRead(source) {
        return { view: null, problem: `${source}: cannot be read` };
    }

    static cannotFetch(source) {
        return { view: null, problem: `${source}: cannot be fetched` };
    }

    static changes(result, source, loads) {
        return { loads, view: result.view, source, problem: result.problem, selected: ImpactViewerActiveItems.OVERVIEW, sortColumn: '', sortDirection: 'ascending' };
    }
}

if (typeof module !== 'undefined') module.exports = ImpactViewerLoadServiceUtil;
