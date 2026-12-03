import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lib_view_contract import ViewContract

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"

VALID = ["small", "sections", "sparse_page", "empty", "hub", "scale", "hostile", "chart_shapes", "page_flow_no_chain", "color_slots", "title"]
FIRST_PROBLEM = {
    "unsupported": "contract",
    "missing_field": "pages[0].apis",
    "missing_top": "overview_sections",
    "wrong_type": "references[0].label",
    "references_label_not_text": "references[0].label",
    "references_nine": "references",
    "references_label_empty": "references[0].label",
    "section_duplicate_id": "overview_sections[9].page_section_id",
    "section_bad_id": "overview_sections[2].page_section_id",
    "section_unknown_style": "overview_sections[2].display_style",
    "section_empty_title": "overview_sections[0].title",
    "section_collapsed_not_boolean": "overview_sections[0].is_collapsed",
    "section_fixed_id_as_bullets": "overview_sections[5].display_style",
    "section_summary_not_table": "overview_sections[1].display_style",
    "section_built_in_with_content": "overview_sections[5].content",
    "section_built_in_for_a_project_id": "overview_sections[2].display_style",
    "section_bullets_not_text": "overview_sections[0].content[1]",
    "section_table_row_width": "overview_sections[2].content.rows[2]",
    "section_table_no_header": "overview_sections[2].content.header",
    "section_table_footer_not_text": "overview_sections[2].content.footer",
    "bad_reference": "pages[0].changed_files[1].symbol",
    "empty_chain": "pages[0].trace[0]",
    "one_item_chain": "pages[0].trace[0]",
    "backward_link": "flows[0].links[9]",
    "duplicate_link": "flows[0].links[9]",
    "duplicate_column": "flows[0].columns",
    "too_many_columns": "flows[0].columns",
    "bad_title": "flows[0].nodes[0].title",
    "bad_color_slots_length": "flows[0].color_slots",
    "bad_color_slots_value": "flows[0].color_slots[0]",
    "version_2": "contract",
    "version_3": "contract",
    "version_4": "contract",
    "version_5": "contract",
    "missing_page_flow": "pages[0].flow",
    "bad_page_flow": "pages[0].flow.links[11]",
    "page_flow_page_set": "pages[0].flow.nodes[0].page",
}


def load(name):
    return json.loads((FIXTURES / f"{name}.json").read_text(encoding="utf-8"))


class TestViewContract(unittest.TestCase):
    def test_valid_fixtures_have_no_problem(self):
        for name in VALID:
            with self.subTest(name):
                self.assertEqual(ViewContract.problems(load(name)), [])

    def test_broken_fixtures_name_the_first_path(self):
        for name, path in FIRST_PROBLEM.items():
            with self.subTest(name):
                self.assertEqual(ViewContract.first(load(name))[0], path)

    def test_the_flow_of_a_page_is_checked_as_a_chart(self):
        for change, path in [
            (lambda f: f.__setitem__("columns", f["columns"][:1] * 2), "pages[0].flow.columns"),
            (lambda f: f.__setitem__("columns", [str(i) for i in range(9)]), "pages[0].flow.columns"),
            (lambda f: f["nodes"].append(dict(f["nodes"][0])), "pages[0].flow.nodes[%d].id"),
            (lambda f: f["links"].append({"source": "nope", "target": f["nodes"][0]["id"]}), "pages[0].flow.links[%d].source"),
            (lambda f: f["links"].append(dict(f["links"][0])), "pages[0].flow.links[%d]"),
            (lambda f: f["nodes"][0].__setitem__("type", "nowhere"), "pages[0].flow.nodes[0].type"),
        ]:
            data = load("small")
            flow = data["pages"][0]["flow"]
            sizes = (len(flow["nodes"]), len(flow["links"]))
            change(flow)
            expected = path % (sizes[0] if ".nodes[%d]" in path else sizes[1]) if "%d" in path else path
            with self.subTest(expected):
                self.assertEqual(ViewContract.first(data)[0], expected)

    def test_a_flow_that_every_page_must_have_is_not_optional(self):
        data = load("small")
        for page in data["pages"]:
            del page["flow"]
        self.assertEqual([path for path, _ in ViewContract.problems(data)], [f"pages[{i}].flow" for i in range(len(data["pages"]))])

    def test_the_environments_of_a_page_are_checked(self):
        for path, change in (
            ("pages[0].environments", lambda page: page.pop("environments")),
            ("pages[0].environments[0].name", lambda page: page["environments"][0].update(name=5)),
            ("pages[0].environments[0].url", lambda page: page["environments"][0].update(url=None)),
            ("pages[0].environments[1].link", lambda page: page["environments"][1].update(link=5)),
        ):
            data = load("small")
            change(data["pages"][0])
            with self.subTest(path):
                self.assertEqual(ViewContract.first(data)[0], path)

    def test_only_the_current_version_is_read(self):
        for version in ("1", "2", "3", "4", "5", "7", 6):
            data = load("small")
            data["contract"] = version
            with self.subTest(version):
                self.assertEqual(ViewContract.first(data)[0], "contract")

    def test_every_fixture_is_listed(self):
        listed = set(VALID) | set(FIRST_PROBLEM)
        self.assertEqual({p.stem for p in FIXTURES.glob("*.json")}, listed)

    def test_a_fixed_section_may_be_left_out_and_the_list_may_be_empty(self):
        data = load("small")
        data["overview_sections"] = [s for s in data["overview_sections"] if s["page_section_id"] != "gaps"]
        self.assertEqual(ViewContract.problems(data), [])
        data["overview_sections"] = []
        self.assertEqual(ViewContract.problems(data), [])

    def test_a_project_section_is_a_bullets_or_a_table_section_with_its_own_id(self):
        data = load("small")
        ids = [s["page_section_id"] for s in data["overview_sections"]]
        self.assertEqual(ids[:3], ["how_to_use", "summary", "team_notes"])
        self.assertTrue(data["overview_sections"][0]["is_collapsed"])

    def test_the_fields_that_a_version_5_file_had_are_not_read_any_more(self):
        data = load("small")
        for name in ("badge", "badge_label", "summary", "method"):
            self.assertNotIn(name, data)

    def test_a_reference_leaves_out_a_link_as_null_and_a_link_that_is_not_http_is_not_refused(self):
        data = load("small")
        self.assertIsNone(data["references"][1]["link"])
        self.assertEqual(ViewContract.problems(load("hostile")), [])
        self.assertTrue(load("hostile")["references"][0]["link"].startswith("javascript:"))

    def test_duplicate_page_id_is_named(self):
        data = load("small")
        data["pages"][1]["id"] = data["pages"][0]["id"]
        self.assertEqual(ViewContract.first(data)[0], "pages[1].id")

    def test_unknown_test_page_is_named(self):
        data = load("small")
        data["tests"]["api"][0]["pages"] = ["nope"]
        self.assertEqual(ViewContract.first(data)[0], "tests.api[0].pages[0]")

    def test_unknown_flow_node_is_named(self):
        data = load("small")
        data["flows"][0]["links"].append({"source": "b1", "target": "zzz"})
        self.assertEqual(ViewContract.first(data)[0], "flows[0].links[9].target")

    def test_declaration_without_symbol_is_named(self):
        data = load("small")
        data["pages"][0]["changed_files"][0]["symbol"] = None
        self.assertEqual(ViewContract.first(data)[0], "pages[0].changed_files[0].symbol")

    def test_a_node_type_must_be_a_column(self):
        data = load("small")
        data["flows"][0]["nodes"][0]["type"] = "nope"
        self.assertEqual(ViewContract.first(data)[0], "flows[0].nodes[0].type")

    def test_nan_is_not_json(self):
        with self.assertRaises(ValueError):
            ViewContract.load('{"a": NaN}')
        with self.assertRaises(ValueError):
            ViewContract.load('{"a": Infinity}')

    def test_a_number_is_not_a_boolean(self):
        data = load("small")
        data["flows"][0]["nodes"][0]["edited"] = 1
        self.assertEqual(ViewContract.first(data)[0], "flows[0].nodes[0].edited")

    def test_not_an_object(self):
        self.assertEqual(ViewContract.first([])[0], "")


if __name__ == "__main__":
    unittest.main()
