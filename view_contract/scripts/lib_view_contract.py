import json
import re

YES_NO = ("yes", "no")
YES_NO_UNKNOWN = ("yes", "no", "unknown")
ROW_KEYS = ("apis", "api_tests", "components", "ui_tests")
VERDICTS = ("maybe external", "likely dead", "not followed")
STYLES = ("bullets", "table", "built_in")
FIXED_SECTIONS = {
    "summary": "table",
    "pages_affected": "built_in",
    "automation_coverage": "built_in",
    "gaps": "built_in",
    "tests_to_run": "built_in",
    "no_known_impact": "built_in",
    "excluded": "built_in",
}
SECTION_ID = re.compile(r"[a-z][a-z0-9_]*")


def _text(): return ("text",)
def _bool(): return ("bool",)
def _text_or_null(): return ("text_or_null",)
def _enum(*values): return ("enum", values)
def _list(item, minimum=0, maximum=None): return ("list", item, minimum, maximum)
def _obj(**fields): return ("obj", fields)
def _optional(spec): return ("optional", spec)
def _int(minimum, maximum): return ("int", minimum, maximum)
def _any(): return ("any",)


FLOW = _obj(
    title=_text(),
    columns=_list(_text(), 1, 8),
    nodes=_list(_obj(id=_text(), type=_text(), label=_text(), edited=_bool(), page=_text_or_null(), title=_optional(_text()))),
    links=_list(_obj(source=_text(), target=_text())),
    color_slots=_optional(_list(_int(1, 8))),
)

REFERENCE = _obj(label=_text(), link=_text_or_null(), title=_text_or_null())
SECTION = _obj(page_section_id=_text(), title=_text(), display_style=_enum(*STYLES), is_collapsed=_bool(), content=_any())
TABLE = _obj(header=_list(_text(), 1), rows=_list(_list(_text())), footer=_text_or_null())

SPEC = _obj(
    contract=_enum("6"),
    title=_text(),
    references=_list(REFERENCE, 0, 8),
    overview_sections=_list(SECTION),
    gaps=_list(_text()),
    row_columns=_list(_enum(*ROW_KEYS)),
    excluded=_list(_obj(file=_text(), reason=_text(), users=_text(), threshold=_text())),
    excluded_help=_list(_obj(title=_text(), reasons=_list(_obj(reason=_text(), level=_text(), meaning=_text())))),
    untraced=_list(_obj(file=_text(), reason=_text(), verdict=_enum(*VERDICTS))),
    pages=_list(_obj(
        id=_text(), name=_text(), url=_text(), urls=_list(_text()), environments=_list(_obj(name=_text(), url=_text(), link=_text_or_null())),
        coverage=_enum(*YES_NO),
        automation=_list(_obj(name=_text(), reason=_text_or_null())),
        row=_obj(**{key: _text() for key in ROW_KEYS}),
        changed_files=_list(_obj(
            label=_text(), file=_text(), symbol=_text_or_null(),
            change=_enum("edited", "added", "removed"), level=_enum("declaration", "file"), level_label=_text())),
        apis=_list(_obj(name=_text(), coverage=_enum(*YES_NO_UNKNOWN), tests=_list(_text()))),
        components=_list(_obj(name=_text(), coverage=_enum(*YES_NO_UNKNOWN), tests=_list(_text()))),
        trace=_list(_list(_obj(kind=_text(), label=_text(), note=_text_or_null()), 2)),
        flow=FLOW,
    )),
    tests=_obj(
        api=_list(_obj(name=_text(), apis=_list(_text()), pages=_list(_text()), command=_text_or_null(), note=_text_or_null())),
        api_command=_text_or_null(),
        api_note=_text_or_null(),
        automation=_list(_obj(name=_text(), pages=_list(_text()), command=_text_or_null(), note=_text_or_null())),
        automation_command=_text_or_null(),
        automation_note=_text_or_null(),
    ),
    flows=_list(FLOW),
)


class ViewContract:
    @staticmethod
    def load(text):
        def reject(constant):
            raise ValueError(f"{constant} is not JSON")

        return json.loads(text, parse_constant=reject)

    @staticmethod
    def problems(data):
        found = []
        if not isinstance(data, dict):
            return [("", "the file is not an object")]
        if data.get("contract") != "6" and "contract" in data:
            return [("contract", f"unsupported contract {json.dumps(data['contract'])}")]
        ViewContract.check_shape(SPEC, data, "", found)
        if not found:
            ViewContract.check_references(data, found)
        return found

    @staticmethod
    def first(data):
        found = ViewContract.problems(data)
        return found[0] if found else None

    @staticmethod
    def check_shape(spec, value, path, found):
        kind = spec[0]
        if kind == "obj":
            if not isinstance(value, dict):
                found.append((path, "must be an object"))
                return
            for name, sub in spec[1].items():
                child = f"{path}.{name}" if path else name
                if sub[0] == "optional":
                    if name in value:
                        ViewContract.check_shape(sub[1], value[name], child, found)
                elif name not in value:
                    found.append((child, "is missing"))
                else:
                    ViewContract.check_shape(sub, value[name], child, found)
        elif kind == "obj_or_null":
            if value is not None:
                ViewContract.check_shape(("obj", spec[1]), value, path, found)
        elif kind == "list":
            if not isinstance(value, list):
                found.append((path, "must be a list"))
                return
            if len(value) < spec[2]:
                found.append((path, f"must have at least {spec[2]} items"))
            if spec[3] is not None and len(value) > spec[3]:
                found.append((path, f"must have at most {spec[3]} items"))
            for index, item in enumerate(value):
                ViewContract.check_shape(spec[1], item, f"{path}[{index}]", found)
        elif kind == "int":
            if isinstance(value, bool) or not isinstance(value, int) or not spec[1] <= value <= spec[2]:
                found.append((path, f"must be a whole number from {spec[1]} to {spec[2]}"))
        elif kind == "text":
            if not isinstance(value, str):
                found.append((path, "must be text"))
        elif kind == "bool":
            if not isinstance(value, bool):
                found.append((path, "must be true or false"))
        elif kind == "text_or_null":
            if value is not None and not isinstance(value, str):
                found.append((path, "must be text or null"))
        elif kind == "enum":
            if value not in spec[1]:
                found.append((path, f"must be one of {', '.join(spec[1])}"))
        elif kind == "any":
            return

    @staticmethod
    def check_references(data, found):
        seen = {}
        for index, page in enumerate(data["pages"]):
            if page["id"] in seen:
                found.append((f"pages[{index}].id", f"duplicate of pages[{seen[page['id']]}].id"))
            seen.setdefault(page["id"], index)
            for row, change in enumerate(page["changed_files"]):
                where = f"pages[{index}].changed_files[{row}]"
                if change["level"] == "file" and change["symbol"] is not None:
                    found.append((f"{where}.symbol", "must be null when level is file"))
                if change["level"] == "declaration" and change["symbol"] is None:
                    found.append((f"{where}.symbol", "is required when level is declaration"))
            ViewContract.check_flow(page["flow"], f"pages[{index}].flow", set(), True, found)
        ids = set(seen)
        for group in ("api", "automation"):
            for index, test in enumerate(data["tests"][group]):
                for slot, page_id in enumerate(test["pages"]):
                    if page_id not in ids:
                        found.append((f"tests.{group}[{index}].pages[{slot}]", f"unknown page id {json.dumps(page_id)}"))
        for flow_index, flow in enumerate(data["flows"]):
            ViewContract.check_flow(flow, f"flows[{flow_index}]", ids, False, found)
        for index, reference in enumerate(data["references"]):
            if reference["label"] == "":
                found.append((f"references[{index}].label", "must not be empty"))
        ViewContract.check_sections(data["overview_sections"], found)

    @staticmethod
    def check_sections(sections, found):
        seen = {}
        for index, section in enumerate(sections):
            where = f"overview_sections[{index}]"
            identifier, style = section["page_section_id"], section["display_style"]
            if not SECTION_ID.fullmatch(identifier):
                found.append((f"{where}.page_section_id", "must start with a lower case letter and hold only lower case letters, digits and _"))
            if identifier in seen:
                found.append((f"{where}.page_section_id", f"duplicate of overview_sections[{seen[identifier]}].page_section_id"))
            seen.setdefault(identifier, index)
            if section["title"] == "":
                found.append((f"{where}.title", "must not be empty"))
            expected = FIXED_SECTIONS.get(identifier)
            if expected is not None and style != expected:
                found.append((f"{where}.display_style", f"must be {expected} for {identifier}"))
            if expected is None and style == "built_in":
                found.append((f"{where}.display_style", "built_in is only for a fixed id"))
            ViewContract.check_content(section["content"], style, f"{where}.content", found)

    @staticmethod
    def check_content(content, style, path, found):
        if style == "built_in":
            if content is not None:
                found.append((path, "must be null for built_in"))
        elif style == "bullets":
            ViewContract.check_shape(_list(_text()), content, path, found)
        elif style == "table":
            before = len(found)
            ViewContract.check_shape(TABLE, content, path, found)
            if len(found) == before:
                for index, row in enumerate(content["rows"]):
                    if len(row) != len(content["header"]):
                        found.append((f"{path}.rows[{index}]", "must have as many cells as the header"))

    @staticmethod
    def check_flow(flow, where, ids, of_page, found):
        if len(set(flow["columns"])) != len(flow["columns"]):
            found.append((f"{where}.columns", "must be unique"))
        if "color_slots" in flow and len(flow["color_slots"]) != len(flow["columns"]):
            found.append((f"{where}.color_slots", "must have one slot per column"))
        nodes = {}
        seen_links = set()
        for index, node in enumerate(flow["nodes"]):
            if node["id"] in nodes:
                found.append((f"{where}.nodes[{index}].id", "duplicate node id"))
            nodes[node["id"]] = node
            if node["type"] not in flow["columns"]:
                found.append((f"{where}.nodes[{index}].type", "is not one of columns"))
            if of_page and node["page"] is not None:
                found.append((f"{where}.nodes[{index}].page", "must be null in the flow of a page"))
            elif not of_page and node["page"] is not None and node["page"] not in ids:
                found.append((f"{where}.nodes[{index}].page", f"unknown page id {json.dumps(node['page'])}"))
        for index, link in enumerate(flow["links"]):
            pair = (link["source"], link["target"])
            if pair in seen_links:
                found.append((f"{where}.links[{index}]", "is repeated"))
            seen_links.add(pair)
            for end in ("source", "target"):
                if link[end] not in nodes:
                    found.append((f"{where}.links[{index}].{end}", f"unknown node id {json.dumps(link[end])}"))
            if link["source"] in nodes and link["target"] in nodes:
                source, target = nodes[link["source"]]["type"], nodes[link["target"]]["type"]
                if source in flow["columns"] and target in flow["columns"] and flow["columns"].index(source) >= flow["columns"].index(target):
                    found.append((f"{where}.links[{index}]", "must go to a later column"))
