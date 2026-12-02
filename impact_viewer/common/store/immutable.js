class Immutable {
    static deepFreeze(value) {
        if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return value;
        Object.freeze(value);
        Object.values(value).forEach(Immutable.deepFreeze);
        return value;
    }

    static checkField(source, key, value) {
        const name = source.constructor.name;
        if (!Object.hasOwn(source, key)) throw new Error(`${name} has no field ${key}`);
        const current = source[key];
        const empty = (each) => each === null || each === undefined;
        if (!empty(current) && !empty(value) && typeof current !== typeof value) {
            throw new Error(`${name}.${key} holds ${typeof current}, not ${typeof value}`);
        }
    }

    static checkSameClass(current, value, field) {
        if (current === undefined) throw new Error(`no field ${field}`);
        if (Object.getPrototypeOf(value) !== Object.getPrototypeOf(current)) {
            throw new Error(`${field} holds ${current.constructor.name}, not ${value.constructor.name}`);
        }
    }

    static with(source, changes) {
        Object.keys(changes).forEach((key) => Immutable.checkField(source, key, changes[key]));
        return Immutable.deepFreeze(Object.assign(Object.create(Object.getPrototypeOf(source)), source, changes));
    }
}

if (typeof module !== 'undefined') module.exports = Immutable;
