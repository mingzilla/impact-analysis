class CentralStoreData {
    constructor(fields) {
        Object.assign(this, fields);
    }

    static create(fields) {
        return Immutable.deepFreeze(new CentralStoreData(fields));
    }

    with(field, value) {
        return Immutable.deepFreeze(Object.assign(Object.create(Object.getPrototypeOf(this)), this, { [field]: value }));
    }
}

if (typeof module !== 'undefined') module.exports = CentralStoreData;
