const fs = require('node:fs');

class ComponentContract {
    static pascal(stem) {
        return stem.split('_').filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join('');
    }

    static exportsOf(file) {
        const exported = require(file);
        return typeof exported === 'function' ? { [exported.name]: exported } : exported;
    }

    static guardsIn(utilFiles, problems) {
        const guards = [];
        utilFiles.forEach((file) => {
            const code = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/`[^`]*`/g, '');
            if (/(?<![.\w$])(document|window|React|htm)\b/.test(code)) problems.push(`${file}: a util must not use the dom or a framework`);
            if (/\binputs: \{/.test(code)) problems.push(`${file}: inputs must be a <Component>MirrorInputs, not a plain object`);
            let exported;
            try {
                exported = ComponentContract.exportsOf(file);
            } catch (error) {
                problems.push(`${file}: does not load in bare node (${error.message})`);
                return;
            }
            Object.entries(exported)
                .filter(([name, each]) => name.endsWith('MirrorInputs') && !Object.hasOwn(each, 'FIELDS'))
                .forEach(([name]) => problems.push(`${name}: missing static FIELDS (a list of keys, or null when they are dynamic)`));
            Object.entries(exported)
                .filter(([name, each]) => name.endsWith('DataMirror') && typeof each.from !== 'function')
                .forEach(([name]) => problems.push(`${name}: missing static from`));
            Object.entries(exported)
                .filter(([name, each]) => name.endsWith('DataMirror') && Object.hasOwn(each, 'effects') && typeof each.effects !== 'function')
                .forEach(([name]) => problems.push(`${name}: effects must be a static function`));
            Object.entries(exported)
                .filter(([name]) => name.endsWith('Guard'))
                .forEach(([name, guard]) => guards.push({ file, name, guard, exported }));
        });
        return guards;
    }

    static plainCompProblems(file, text, problems) {
        const starts = [...text.matchAll(/^class (\w+Comp)\b/gm)];
        starts.forEach((match, index) => {
            const body = text.slice(match.index, index + 1 < starts.length ? starts[index + 1].index : text.length);
            ['initialDraw', 'change', 'destroy'].filter((method) => !new RegExp(`\\b${method}\\(`).test(body))
                .forEach((method) => problems.push(`${file}: ${match[1]} has no ${method}`));
        });
    }

    static guardProblems({ name, guard, exported }, { central, guardParams }, problems) {
        ['getDataDeps', 'fromDeps'].forEach((method) => {
            if (typeof guard[method] !== 'function') problems.push(`${name}: missing static ${method}`);
        });
        if (typeof guard.getDataDeps !== 'function' || typeof guard.fromDeps !== 'function') return;
        const TempData = exported[name.replace(/Guard$/, 'TempData')];
        const tempData = TempData ? new TempData() : null;
        const params = guardParams[name] || {};
        const build = () => {
            const deps = guard.getDataDeps(central, tempData, params);
            return ChangeDetection.ready(deps) ? guard.fromDeps(deps, params) : null;
        };
        let one;
        try {
            one = build();
        } catch (error) {
            problems.push(`${name}: throws on a fresh store (${error.message})`);
            return;
        }
        if (one === null) {
            problems.push(`${name}: not ready on a fresh store`);
            return;
        }
        if (ChangeDetection.fieldsChanged(one, build())) problems.push(`${name}: builds something new in layer 1 or 2, so every update would redraw`);
    }

    static problems({ utilFiles, compFiles = [], central, guardParams = {}, strictNames = true }) {
        const problems = [];
        const guards = ComponentContract.guardsIn(utilFiles, problems);
        guards.forEach((entry) => ComponentContract.guardProblems(entry, { central, guardParams }, problems));
        const known = guards.map((entry) => entry.name);
        compFiles.forEach((file) => {
            const text = fs.readFileSync(file, 'utf8');
            [...text.matchAll(/useGuard\(\w+, (\w+Guard),/g)].forEach((match) => {
                if (!known.includes(match[1])) problems.push(`${file}: uses ${match[1]}, which no .util.js exports`);
            });
            ComponentContract.plainCompProblems(file, text, problems);
            const expected = `${ComponentContract.pascal(file.split(/[\\/]/).pop().replace('.comp.js', ''))}Comp`;
            if (strictNames && !new RegExp(`(function|const|class) ${expected}\\b`).test(text)) problems.push(`${file}: defines no ${expected}`);
        });
        return problems;
    }
}

if (typeof module !== 'undefined') module.exports = ComponentContract;
