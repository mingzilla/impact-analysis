class ViewMarkdown:
    @staticmethod
    def cell(value):
        text = "" if value is None else str(value)
        return text.replace("\\", "\\\\").replace("|", "\\|").replace("\r", " ").replace("\n", " ")

    @staticmethod
    def table(columns, rows):
        if not rows:
            return ["none"]
        out = ["| " + " | ".join(ViewMarkdown.cell(c) for c in columns) + " |", "|" + "|".join("---" for _ in columns) + "|"]
        out += ["| " + " | ".join(ViewMarkdown.cell(c) for c in row) + " |" for row in rows]
        return out

    @staticmethod
    def render(view):
        out = [f"# {view['title']}", "", f"Badge: {view['badge_label']} ({view['badge']})", ""]
        out += ViewMarkdown.summary(view)
        out += ViewMarkdown.pages_table(view)
        out += ViewMarkdown.excluded(view)
        out += ViewMarkdown.untraced(view)
        out += ViewMarkdown.tests(view)
        for page in view["pages"]:
            out += ViewMarkdown.page(page)
        out += ViewMarkdown.method(view)
        return "\n".join(out).rstrip("\n") + "\n"

    @staticmethod
    def summary(view):
        summary = view["summary"]
        out = ["## Summary", "", summary["verify"], ""]
        out += ViewMarkdown.table(["what", "count"], [[c["label"], c["value"]] for c in summary["counts"]])
        out += ["", "Gaps:"] + ([f"- {g}" for g in summary["gaps"]] or ["- none"]) + [""]
        return out

    @staticmethod
    def pages_table(view):
        columns = ["page", "url", "coverage"] + view["row_columns"]
        rows = [[p["name"], p["url"], p["coverage"]] + [p["row"][key] for key in view["row_columns"]] for p in view["pages"]]
        return ["## Pages", ""] + ViewMarkdown.table(columns, rows) + [""]

    @staticmethod
    def excluded(view):
        rows = [[e["file"], e["reason"], e["users"], e["threshold"]] for e in view["excluded"]]
        out = ["## Changes excluded from tracing", "", "These changes are at file level and many files use them, so tracing them would flag most pages. Run a broad regression for them instead of reading a chain.", ""] + ViewMarkdown.table(["file", "why it is file level", "used by (files)", "threshold"], rows) + [""]
        for help in view["excluded_help"]:
            out += [f"### {help['title']}", ""] + ViewMarkdown.table(["reason", "level", "meaning"], [[r["reason"], r["level"], r["meaning"]] for r in help["reasons"]]) + [""]
        return out

    @staticmethod
    def untraced(view):
        rows = [[u["file"], u["verdict"], u["reason"]] for u in view["untraced"]]
        legend = [
            "- maybe external: an api with no caller found. Something outside the system may call it. Ask, do not delete",
            "- likely dead: a client file no page uses. Probably unused code. Search for a lazy or dynamic use, then remove it",
            "- not followed: the scan cannot follow it (a name in a string, a support file). Check by hand",
        ]
        return ["## Changed things not traced", "", "Their impact is not known: the scan found no path from them. It is not the same as no impact.", ""] + legend + [""] + ViewMarkdown.table(["file", "verdict", "reason"], rows) + [""]

    @staticmethod
    def tests(view):
        tests = view["tests"]
        names = {p["id"]: p["name"] for p in view["pages"]}
        out = ["## Tests to rerun", "", "### Automation tests", ""]
        out += [f"All at once: `{tests['automation_command']}`" if tests["automation_command"] else "All at once: no single command"]
        out += [f"Note: {tests['automation_note']}"] if tests["automation_note"] else []
        out += [""]
        out += ViewMarkdown.table(["test", "pages", "command", "note"], [[t["name"], ", ".join(names[i] for i in t["pages"]) or "none", t["command"] or "", t["note"] or ""] for t in tests["automation"]])
        out += ["", "### Api tests", ""]
        out += [f"All at once: `{tests['api_command']}`" if tests["api_command"] else "All at once: no single command"]
        out += [f"Note: {tests['api_note']}"] if tests["api_note"] else []
        out += [""]
        out += ViewMarkdown.table(["test", "apis", "pages", "command", "note"], [[t["name"], ", ".join(t["apis"]), ", ".join(names[i] for i in t["pages"]) or "none", t["command"] or "", t["note"] or ""] for t in tests["api"]])
        return out + [""]

    @staticmethod
    def page(page):
        out = [f"## Page: {page['name']}", "", f"- id: {page['id']}", f"- routes: {', '.join(page['urls'])}", f"- automation coverage: {page['coverage']}", ""]
        out += ["### Changed files", ""] + ViewMarkdown.table(["file", "change", "level"], [[c["label"], c["change"], c["level_label"]] for c in page["changed_files"]]) + [""]
        out += ["### Apis", ""] + ViewMarkdown.table(["api", "coverage", "tests"], [[a["name"], a["coverage"], ", ".join(a["tests"])] for a in page["apis"]]) + [""]
        out += ["### Components (where to check on the page)", ""] + ViewMarkdown.table(["component", "coverage", "tests"], [[c["name"], c["coverage"], ", ".join(c["tests"])] for c in page["components"]]) + [""]
        out += ["### Automation features", ""] + ViewMarkdown.table(["feature", "reason"], [[a["name"], a["reason"]] for a in page["automation"]]) + [""]
        out += ["### Open in", ""] + ViewMarkdown.table(["name", "url"], [[e["name"], e["url"]] for e in page["environments"]]) + [""] if page["environments"] else []
        out += ["### Chains (changed thing to page)", ""]
        out += [f"{number}. " + " -> ".join(ViewMarkdown.hop(item) for item in chain) for number, chain in enumerate(page["trace"], 1)] or ["none"]
        return out + [""]

    @staticmethod
    def hop(item):
        return f"{item['label']} [{item['kind']}]" + (f" ({item['note']})" if item["note"] else "")

    @staticmethod
    def method(view):
        out = ["## How this was built", ""]
        for table in view["method"]:
            out += [f"### {table['title']}", ""] + ViewMarkdown.table(table["columns"], table["rows"]) + [""]
        return out if view["method"] else []
