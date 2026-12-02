class CentralStore {
    #broadcaster = new Broadcaster();
    #centralStoreData;

    constructor(centralStoreData) {
        this.#centralStoreData = centralStoreData;
    }

    get current() {
        return this.#centralStoreData;
    }

    subscribe(fn) {
        return this.#broadcaster.asObservable().subscribe(fn);
    }

    next(centralStoreData) {
        this.#centralStoreData = centralStoreData;
        this.#broadcaster.next(centralStoreData);
    }

    put(field, value) {
        if (this.#centralStoreData[field] === value) return;
        Immutable.checkSameClass(this.#centralStoreData[field], value, field);
        this.next(this.#centralStoreData.with(field, Immutable.deepFreeze(value)));
    }

    patchActiveItems(field, changes) {
        const holder = this.#centralStoreData[field];
        if (Object.keys(changes).every((key) => ChangeDetection.same(holder.activeItems[key], changes[key]))) return;
        this.put(field, Immutable.with(holder, { activeItems: Immutable.with(holder.activeItems, changes) }));
    }

    patch(field, changes) {
        const current = this.#centralStoreData[field];
        if (Object.keys(changes).every((key) => ChangeDetection.same(current[key], changes[key]))) return;
        this.put(field, Immutable.with(current, changes));
    }
}

if (typeof module !== 'undefined') module.exports = CentralStore;
