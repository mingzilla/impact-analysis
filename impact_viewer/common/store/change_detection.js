class ChangeDetection {
    static same(previous, next) {
        if (Array.isArray(previous) && Array.isArray(next)) {
            return previous.length === next.length && previous.every((item, index) => Object.is(item, next[index]));
        }
        return Object.is(previous, next);
    }

    static fieldsChanged(previous, next) {
        if (previous == null || next == null) return previous !== next;
        const keys = Object.keys(previous);
        if (keys.length !== Object.keys(next).length) return true;
        return keys.some((key) => !Object.hasOwn(next, key) || !ChangeDetection.same(previous[key], next[key]));
    }

    static ifFieldsChanged(previous, next, whenChanged) {
        if (!ChangeDetection.fieldsChanged(previous, next)) return previous;
        whenChanged(next);
        return next;
    }

    static ready(deps) {
        return Array.isArray(deps) && deps.every((dep) => dep != null);
    }
}

if (typeof module !== 'undefined') module.exports = ChangeDetection;
