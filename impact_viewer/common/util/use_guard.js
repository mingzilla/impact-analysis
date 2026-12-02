function useGuard(context, guardClass, tempData, params) {
    const held = React.useRef(null);
    const { store } = context;
    const subscribe = React.useCallback((onChange) => {
        const subscription = store.subscribe(onChange);
        return () => subscription.unsubscribe();
    }, [store]);
    const getSnapshot = () => {
        const deps = guardClass.getDataDeps(store.current, tempData, params);
        if (!ChangeDetection.ready(deps)) {
            held.current = null;
            return null;
        }
        const next = guardClass.fromDeps(deps, params);
        if (held.current !== null && !ChangeDetection.fieldsChanged(held.current, next)) return held.current;
        held.current = next;
        return next;
    };
    return React.useSyncExternalStore(subscribe, getSnapshot);
}

if (typeof module !== 'undefined') module.exports = useGuard;
