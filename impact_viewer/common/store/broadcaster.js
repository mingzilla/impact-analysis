const broadcasterEmptyFn = () => {};

class BroadcasterObservable {
    #subject;
    #nextFn;

    constructor(subject, nextFn) {
        this.#subject = subject;
        this.#nextFn = nextFn;
    }

    subscribe(next) {
        this.#nextFn = next;
        return this;
    }

    unsubscribe() {
        if (this.#subject) {
            this.#subject.removeObservable(this);
        }
        this.#subject = null;
        this.#nextFn = broadcasterEmptyFn;
    }

    next(data) {
        this.#nextFn(data);
    }
}

class Broadcaster {
    #observables = [];

    asObservable() {
        const observable = new BroadcasterObservable(this, broadcasterEmptyFn);
        this.#observables.push(observable);
        return observable;
    }

    removeObservable(observable) {
        const index = this.#observables.indexOf(observable);
        if (index > -1) {
            this.#observables.splice(index, 1);
        }
    }

    next(data) {
        [...this.#observables].forEach((o) => o.next(data));
    }

    clear() {
        [...this.#observables].forEach((o) => o.unsubscribe());
    }
}

if (typeof module !== 'undefined') module.exports = Broadcaster;
