class DataMirror {
    constructor(fields) {
        Object.assign(this, fields);
        Object.freeze(this);
    }
}

if (typeof module !== 'undefined') module.exports = DataMirror;
