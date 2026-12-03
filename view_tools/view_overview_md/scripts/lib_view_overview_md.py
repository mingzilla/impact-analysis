import re
from urllib.parse import quote


class ViewOverviewMd:
    CAP_NODES = 120
    SECTIONS = {
        "charts": ("Pages affected by the code changes", "How the code changes reach the pages: each chart reads from the left, a code change, to the right, the pages it can affect."),
        "pages": ("Automation coverage of the affected pages", "Each row is one affected page, with the apis and components that lead to it, and whether an automation test covers it."),
        "gaps": ("Gaps", "What the analysis could not cover, apart from what the sections above already show."),
        "tests": ("Automation tests to run", "These are the existing automation tests that cover the affected pages. Run them to make sure they pass."),
        "excluded": ("Changes excluded from tracing", "These changes are at file level and many files use them, so tracing them would flag most pages. Run a broad regression for them instead of reading a chain."),
        "untraced": ("Code changes with no known impact", "The analysis found no path from these changes to a page. Their impact is not known, which is not the same as no impact."),
    }
    VERDICTS = [
        ("maybe external", "an api with no caller found. Something outside the system may call it. Ask, do not delete."),
        ("likely dead", "a client file no page uses. Probably unused code. Search for a lazy or dynamic use, then remove it."),
        ("not followed", "the scan cannot follow it (a name in a string, a support file). Check by hand."),
    ]
    ROW_LABELS = {"apis": "APIs", "api_tests": "API tests", "components": "Affects: Components", "ui_tests": "UI tests"}
    CHANGED = " (changed)"
    LINK_SAFE = ":/?#@!$&'*+,;=%~-._"

    @staticmethod
    def text(value):
        text = "" if value is None else str(value)
        return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("`", "&#96;").replace("\\", "\\\\").replace("[", "\\[").replace("]", "\\]").replace("\r", " ").replace("\n", " ")

    @staticmethod
    def cell(value):
        return ViewOverviewMd.text(value).replace("|", "\\|").replace("\r", " ").replace("\n", " ")

    @staticmethod
    def code(value):
        text = str(value).replace("\r", " ").replace("\n", " ")
        fence = "`" * (max((len(run) for run in re.findall("`+", text)), default=0) + 1)
        return f"{fence} {text} {fence}"

    @staticmethod
    def table(columns, rows):
        if not rows:
            return ["none"]
        out = ["| " + " | ".join(ViewOverviewMd.cell(c) for c in columns) + " |", "|" + "|".join("---" for _ in columns) + "|"]
        return out + ["| " + " | ".join(ViewOverviewMd.cell(c) for c in row) + " |" for row in rows]

    @staticmethod
    def heading(key, title):
        return [f"## {ViewOverviewMd.text(title)}", "", ViewOverviewMd.SECTIONS[key][1], ""]

    BUILT_IN = {"pages_affected": "charts", "automation_coverage": "pages", "gaps": "gaps", "tests_to_run": "tests", "excluded": "excluded", "no_known_impact": "untraced"}

    @staticmethod
    def render(view):
        text = ViewOverviewMd.text
        out = [f"# {text(view['title'])}", ""]
        out += ViewOverviewMd.references(view)
        for section in view["overview_sections"]:
            out += ViewOverviewMd.section(view, section)
        return "\n".join(out).rstrip("\n") + "\n"

    @staticmethod
    def references(view):
        links = [ViewOverviewMd.reference(item) for item in view["references"]]
        return [" · ".join(links), ""] if links else []

    @staticmethod
    def reference(item):
        label = ViewOverviewMd.text(item["label"])
        link = item["link"]
        if isinstance(link, str) and re.match(r"https?://", link):
            return f"[{label}]({quote(link, safe=ViewOverviewMd.LINK_SAFE)})"
        return label

    @staticmethod
    def section(view, section):
        style, title = section["display_style"], section["title"]
        if style == "bullets":
            return [f"## {ViewOverviewMd.text(title)}", ""] + [f"- {ViewOverviewMd.text(line)}" for line in section["content"]] + [""]
        if style == "table":
            content = section["content"]
            out = [f"## {ViewOverviewMd.text(title)}", ""] + ViewOverviewMd.table(content["header"], content["rows"])
            return out + (["", ViewOverviewMd.text(content["footer"])] if content["footer"] is not None else []) + [""]
        key = ViewOverviewMd.BUILT_IN[section["page_section_id"]]
        return getattr(ViewOverviewMd, key)(view, title)

    @staticmethod
    def charts(view, title):
        out = ViewOverviewMd.heading("charts", title)
        if not view["flows"]:
            return out + ["none", ""]
        for flow in view["flows"]:
            out += [f"### {ViewOverviewMd.text(flow['title'])}", "", "```mermaid", "sankey-beta", ""] + ViewOverviewMd.sankey(flow) + ["```", ""]
            unlinked = ViewOverviewMd.unlinked(flow)
            out += [f"Not drawn, with no link: {unlinked}", ""] if unlinked else []
        return out

    @staticmethod
    def sankey(flow):
        if len(flow["nodes"]) > ViewOverviewMd.CAP_NODES:
            return ViewOverviewMd.by_column(flow)
        names = ViewOverviewMd.names(flow)
        return [f"{ViewOverviewMd.csv(names[link['source']])},{ViewOverviewMd.csv(names[link['target']])},1" for link in flow["links"]]

    @staticmethod
    def by_column(flow):
        column = {node["id"]: flow["columns"].index(node["type"]) for node in flow["nodes"]}
        counts = [sum(1 for node in flow["nodes"] if node["type"] == name) for name in flow["columns"]]
        totals = {}
        for link in flow["links"]:
            key = (column[link["source"]], column[link["target"]])
            totals[key] = totals.get(key, 0) + 1
        changed = [sum(1 for node in flow["nodes"] if node["type"] == name and node["edited"]) for name in flow["columns"]]
        label = lambda index: ViewOverviewMd.csv(f"{flow['columns'][index]} ({counts[index]}" + (f", {changed[index]} changed)" if changed[index] else ")"))
        return [f"{label(a)},{label(b)},{value}" for (a, b), value in sorted(totals.items())]

    @staticmethod
    def names(flow):
        names = {node["id"]: node["label"] + (ViewOverviewMd.CHANGED if node["edited"] else "") for node in flow["nodes"]}
        names = ViewOverviewMd.unique(names, lambda node: f"{names[node['id']]} [{node['type']}]", flow["nodes"])
        numbers = {}

        def numbered(node):
            numbers[names[node["id"]]] = numbers.get(names[node["id"]], 0) + 1
            return f"{names[node['id']]} {numbers[names[node['id']]]}"

        return ViewOverviewMd.unique(names, numbered, flow["nodes"])

    @staticmethod
    def unique(names, rename, nodes):
        counts = {}
        for name in names.values():
            counts[name] = counts.get(name, 0) + 1
        return {node["id"]: rename(node) if counts[names[node["id"]]] > 1 else names[node["id"]] for node in nodes}

    @staticmethod
    def csv(text):
        return '"' + str(text).replace('"', '""').replace("<", "").replace(">", "").replace("\r", " ").replace("\n", " ") + '"'

    @staticmethod
    def unlinked(flow):
        linked = {link["source"] for link in flow["links"]} | {link["target"] for link in flow["links"]}
        return sum(1 for node in flow["nodes"] if node["id"] not in linked)

    @staticmethod
    def pages(view, title):
        keys = view["row_columns"]
        columns = [ViewOverviewMd.ROW_LABELS.get(key, key) for key in keys] + ["Affects: Pages", "Automation Coverage"]
        rows = [[page["row"][key] for key in keys] + [page["name"], page["coverage"]] for page in view["pages"]]
        return ViewOverviewMd.heading("pages", title) + ViewOverviewMd.table(columns, rows) + [""]

    @staticmethod
    def gaps(view, title):
        notes = view["gaps"]
        return ViewOverviewMd.heading("gaps", title) + [f"- {ViewOverviewMd.text(note)}" for note in notes] + [""] if notes else []

    @staticmethod
    def tests(view, title):
        tests = view["tests"]
        out = ViewOverviewMd.heading("tests", title)
        for title, kind in (("Automation tests", "automation"), ("Api tests", "api")):
            command, note = tests[f"{kind}_command"], tests[f"{kind}_note"]
            out += [f"### {title} ({len(tests[kind])})", ""]
            out += [f"All at once: {ViewOverviewMd.code(command)}" if command else "All at once: no single command"]
            out += ["", f"Note: {ViewOverviewMd.text(note)}"] if note else []
            out += [""]
        return out

    @staticmethod
    def excluded(view, title):
        rows = [[item["file"], item["reason"], item["users"], item["threshold"]] for item in view["excluded"]]
        out = ViewOverviewMd.heading("excluded", title) + ViewOverviewMd.table(["File", "Why it is file level", "Used by (files)", "Threshold"], rows) + [""]
        for help in view["excluded_help"]:
            out += [f"### {ViewOverviewMd.text(help['title'])}", ""] + ViewOverviewMd.table(["Reason", "Level", "Meaning"], [[r["reason"], r["level"], r["meaning"]] for r in help["reasons"]]) + [""]
        return out

    @staticmethod
    def untraced(view, title):
        rows = [[item["file"], item["verdict"], item["reason"]] for item in view["untraced"]]
        legend = [f"- {verdict}: {meaning}" for verdict, meaning in ViewOverviewMd.VERDICTS]
        return ViewOverviewMd.heading("untraced", title) + legend + [""] + ViewOverviewMd.table(["file", "verdict", "reason"], rows) + [""]
