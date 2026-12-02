const path = require('node:path');
const fs = require('node:fs');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..', '..');
const FIXTURES = path.join(ROOT, '..', 'view_contract', 'fixtures');

class JsdomHarness {
    static fixtureText(name) {
        return fs.readFileSync(path.join(FIXTURES, `${name}.json`), 'utf8');
    }

    static fixtureNames() {
        return fs.readdirSync(FIXTURES).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -5)).sort();
    }

    static async open(search = '') {
        const state = { dropAttached: false, errors: [] };
        const virtualConsole = new VirtualConsole();
        virtualConsole.on('jsdomError', (error) => state.errors.push(String(error.stack || error)));
        virtualConsole.on('error', (...args) => state.errors.push(args.map(String).join(' ')));
        const dom = await JSDOM.fromFile(path.join(ROOT, 'index.html'), {
            runScripts: 'dangerously',
            resources: 'usable',
            pretendToBeVisual: true,
            virtualConsole,
            url: `${new URL(`file:///${path.join(ROOT, 'index.html').replace(/\\/g, '/')}`).href}${search}`,
            beforeParse(window) {
                window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
                const add = window.addEventListener.bind(window);
                window.addEventListener = (type, ...rest) => {
                    if (type === 'drop') state.dropAttached = true;
                    add(type, ...rest);
                };
            },
        });
        await new Promise((resolve) => dom.window.addEventListener('load', resolve));
        const harness = new JsdomHarness(dom.window, state.errors);
        await harness.waitFor(() => harness.ui('app') !== null && state.dropAttached, 'the app did not draw and listen for a drop');
        harness.stubChart();
        return harness;
    }

    constructor(window, errors) {
        this.errors = errors;
        this.window = window;
        this.document = window.document;
    }

    stubChart() {
        const window = this.window;
        const html = window.htm.bind(window.React.createElement);
        window.ImpactViewerFlowChart = function ChartStub({ mirror, onPage }) {
            const pages = mirror.series.nodes.filter((node) => node.page);
            return html`<div data-nodes=${mirror.series.nodes.length} data-links=${mirror.series.links.length} data-ui-id=${`chart-stub.${mirror.uiState.title}`}>${pages.map((node) => html`<button type="button" key=${node.name} onClick=${() => onPage(node.page)} data-ui-id=${`chart-stub.${mirror.uiState.title}.page:${node.page}`}>${node.label}</button>`)}</div>`;
        };
    }

    close() {
        this.window.close();
    }

    ui(id) {
        return this.document.querySelector(`[data-ui-id="${id}"]`);
    }

    uiAll(prefix) {
        return [...this.document.querySelectorAll('[data-ui-id]')].filter((element) => element.getAttribute('data-ui-id').startsWith(prefix));
    }

    async waitFor(condition, message, timeout = 5000) {
        const started = Date.now();
        while (!condition()) {
            if (Date.now() - started > timeout) throw new Error(`timeout: ${message}`);
            await new Promise((resolve) => this.window.setTimeout(resolve, 2));
        }
    }

    file(name, text) {
        return new this.window.File([text], name, { type: 'application/json' });
    }

    drop(file) {
        const event = new this.window.Event('drop', { bubbles: true, cancelable: true });
        event.dataTransfer = { files: file ? [file] : [] };
        this.window.dispatchEvent(event);
    }

    pick(file) {
        const input = this.document.querySelector('[data-ui-id="file-loader.picker"]');
        Object.defineProperty(input, 'files', { value: [file], configurable: true });
        input.dispatchEvent(new this.window.Event('change', { bubbles: true }));
    }

    click(id) {
        this.ui(id).click();
    }

    type(id, text) {
        const input = this.ui(id);
        const setter = Object.getOwnPropertyDescriptor(this.window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, text);
        input.dispatchEvent(new this.window.Event('input', { bubbles: true }));
    }

    async load(name) {
        this.drop(this.file(`${name}.json`, JsdomHarness.fixtureText(name)));
        await this.waitFor(() => this.ui('header') !== null || this.ui('problem') !== null, `${name} did not load`);
    }
}

module.exports = JsdomHarness;
