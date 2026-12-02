class MirrorInputs {
    constructor(fields) {
        const shape = new.target.FIELDS;
        if (shape) MirrorInputs.checkShape(new.target.name, shape, fields);
        Object.assign(this, fields);
        Object.freeze(this);
    }

    static checkShape(name, shape, fields) {
        const given = Object.keys(fields);
        const missing = shape.filter((key) => !given.includes(key));
        const extra = given.filter((key) => !shape.includes(key));
        if (missing.length || extra.length) throw new Error(`${name} takes ${shape.join(', ')}: missing [${missing.join(', ')}], unexpected [${extra.join(', ')}]`);
    }

    with(changes) {
        return Immutable.with(this, changes);
    }

    changedKeys(other) {
        return Object.keys(this).filter((key) => !ChangeDetection.same(this[key], other[key]));
    }
}

if (typeof module !== 'undefined') module.exports = MirrorInputs;
