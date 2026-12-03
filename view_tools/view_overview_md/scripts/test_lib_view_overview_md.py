import csv
import re
import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from lib_view_overview_md import ViewOverviewMd

FIXTURES = HERE.parents[2] / "view_contract" / "fixtures"
RENDERABLE = ["small", "sections", "sparse_page", "empty", "hub", "hostile", "scale", "chart_shapes", "page_flow_no_chain"]
TITLES = ["## Summary"] + [f"## {title}" for title, _ in ViewOverviewMd.SECTIONS.values()]


def load(name):
    return json.loads((FIXTURES / f"{name}.json").read_text(encoding="utf-8"))


def sankey_blocks(text):
    blocks, current = [], None
    for line in text.split("\n"):
        if line == "sankey-beta":
            current = []
        elif line == "```" and current is not None:
            blocks.append([row for row in current if row])
            current = None
        elif current is not None:
            current.append(line)
    return blocks


class TestViewOverviewMd(unittest.TestCase):
    def test_the_sections_come_in_the_order_of_the_page_and_how_it_was_built_is_left_out(self):
        for name in RENDERABLE:
            text = ViewOverviewMd.render(load(name))
            with self.subTest(name):
                found = [title for title in TITLES if title in text]
                self.assertEqual(found, sorted(found, key=text.index))
                self.assertNotIn("How this was built", text)
                for title in ["## Summary", "## Pages affected", "## Automation coverage", "## Automation tests to run", "## Code changes with no known impact"]:
                    self.assertIn(title, text)

    def test_the_sections_follow_the_list_of_the_file_with_every_section_open_and_no_badge(self):
        view = load("small")
        text = ViewOverviewMd.render(view)
        headings = [line[3:] for line in text.split("\n") if line.startswith("## ")]
        self.assertEqual(headings, [section["title"] for section in view["overview_sections"] if section["page_section_id"] != "gaps" or view["gaps"]])
        self.assertNotIn("Badge:", text)
        self.assertIn("- this change has these changes", text)
        self.assertIn("| Measure | Value |", text)
        self.assertIn(view["overview_sections"][1]["content"]["footer"], text)

    def test_the_footer_of_the_summary_follows_its_table(self):
        view = load("small")
        footer = next(s for s in view["overview_sections"] if s["page_section_id"] == "summary")["content"]["footer"]
        text = ViewOverviewMd.render(view)
        self.assertGreater(text.index(footer), text.index("| automation features | 2 |"))

    def test_a_fixed_section_left_out_of_the_list_is_not_drawn(self):
        view = load("small")
        view["overview_sections"] = [s for s in view["overview_sections"] if s["page_section_id"] != "tests_to_run"]
        self.assertNotIn("## Automation tests to run", ViewOverviewMd.render(view))

    def test_the_references_are_one_line_of_links_for_http_and_text_for_any_other_link(self):
        view = load("small")
        self.assertEqual(ViewOverviewMd.render(view).split("\n")[2], "[Change 42](https://example.com/changes/42) · TICKET-7")
        hostile = ViewOverviewMd.render(load("hostile"))
        line = hostile.split("\n")[2]
        self.assertNotIn("](javascript", line)
        self.assertNotIn("<", line)
        self.assertNotIn(">", line)
        self.assertIn("(https://example.com/?a=1&b=%3C2%3E)", line)

    def test_the_excluded_changes_are_a_table_before_the_untraced_changes(self):
        view = load("small")
        text = ViewOverviewMd.render(view)
        section = text[text.index("## Changes excluded from tracing"):text.index("## Code changes with no known impact")]
        self.assertIn("| File | Why it is file level | Used by (files) | Threshold |", section)
        for item in view["excluded"]:
            self.assertIn(f"| {item['file']} | {item['reason']} | {item['users']} | {item['threshold']} |", section)

    def test_the_help_of_a_language_is_a_table_of_its_reasons_below_the_excluded_table(self):
        view = load("small")
        text = ViewOverviewMd.render(view)
        section = text[text.index("## Changes excluded from tracing"):text.index("## Code changes with no known impact")]
        self.assertIn("### What counts as file level in C#", section)
        self.assertIn("| Reason | Level | Meaning |", section)
        for reason in view["excluded_help"][0]["reasons"]:
            self.assertIn(f"| {reason['reason']} | {reason['level']} |", section)
        self.assertLess(section.index("| File |"), section.index("### What counts"))

    def test_a_view_with_nothing_excluded_says_none(self):
        text = ViewOverviewMd.render(load("empty"))
        section = text[text.index("## Changes excluded from tracing"):text.index("## Code changes with no known impact")]
        self.assertIn("none", section)

    def test_every_page_command_and_untraced_file_is_in_the_text_and_no_single_test(self):
        for name in RENDERABLE:
            view = load(name)
            text = ViewOverviewMd.render(view)
            with self.subTest(name):
                for page in view["pages"]:
                    self.assertIn(ViewOverviewMd.cell(page["name"]), text)
                for key in ("automation_command", "api_command"):
                    if view["tests"][key]:
                        self.assertIn(view["tests"][key], text)
                for item in view["untraced"]:
                    self.assertIn(ViewOverviewMd.cell(item["file"]), text)
                for test in view["tests"]["automation"]:
                    if test["command"] and test["command"] != view["tests"]["automation_command"]:
                        self.assertFalse(f"`{test['command']}`" in text, test["command"])

    def test_one_sankey_per_flow_with_unique_names_numeric_values_and_no_cycle(self):
        for name in RENDERABLE:
            view = load(name)
            blocks = sankey_blocks(ViewOverviewMd.render(view))
            with self.subTest(name):
                self.assertEqual(len(blocks), len(view["flows"]))
                for flow, block in zip(view["flows"], blocks):
                    rows = list(csv.reader(block))
                    self.assertTrue(all(len(row) == 3 and row[2].isdigit() for row in rows), rows[:3])
                    self.assertFalse(any(row[0] == row[1] for row in rows))
                    if len(flow["nodes"]) <= ViewOverviewMd.CAP_NODES:
                        names = ViewOverviewMd.names(flow)
                        self.assertEqual(len(set(names.values())), len(flow["nodes"]))
                        self.assertEqual(len(rows), len(flow["links"]))

    def test_a_changed_thing_is_labelled_changed(self):
        flow = {"title": "t", "columns": ["a", "b"], "nodes": [{"id": "n0", "type": "a", "label": "x.cs", "edited": True, "page": None}, {"id": "n1", "type": "b", "label": "x.cs", "edited": False, "page": "p"}], "links": [{"source": "n0", "target": "n1"}]}
        self.assertEqual(ViewOverviewMd.sankey(flow), ['"x.cs (changed)","x.cs",1'])

    def test_the_same_label_in_two_columns_gets_its_column_and_in_one_column_a_number(self):
        nodes = [{"id": f"n{i}", "type": t, "label": "Same", "edited": False, "page": None} for i, t in enumerate(["a", "b", "b"])]
        names = ViewOverviewMd.names({"columns": ["a", "b"], "nodes": nodes, "links": []})
        self.assertEqual(names, {"n0": "Same [a]", "n1": "Same [b] 1", "n2": "Same [b] 2"})

    def test_a_chart_over_the_cap_is_drawn_by_column_with_counts(self):
        nodes = [{"id": f"a{i}", "type": "a", "label": f"a{i}", "edited": False, "page": None} for i in range(70)]
        nodes += [{"id": f"b{i}", "type": "b", "label": f"b{i}", "edited": False, "page": None} for i in range(70)]
        flow = {"title": "t", "columns": ["a", "b"], "nodes": nodes, "links": [{"source": f"a{i}", "target": f"b{i}"} for i in range(70)]}
        self.assertEqual(ViewOverviewMd.sankey(flow), ['"a (70)","b (70)",70'])
        nodes[0]["edited"] = True
        self.assertEqual(ViewOverviewMd.sankey(flow), ['"a (70, 1 changed)","b (70)",70'])

    def test_hostile_text_is_text_outside_code_and_every_table_row_keeps_its_columns(self):
        text = ViewOverviewMd.render(load("hostile"))
        prose = re.sub(r"```.*?```", "", text, flags=re.S)
        prose = re.sub(r"(`+) .*? \1", "", prose)
        self.assertNotIn("<", prose)
        self.assertNotIn(">", prose)
        for block in re.findall(r"```mermaid\n(.*?)```", text, flags=re.S):
            self.assertNotIn("<", block)
        cells = lambda line: len(re.findall(r"(?<!\\)\|", line))
        for table in re.findall(r"(?:^\|.*\|$\n?)+", text, flags=re.M):
            rows = table.strip("\n").split("\n")
            self.assertEqual({cells(row) for row in rows}, {cells(rows[0])}, rows[0])

    def test_a_link_or_a_line_break_in_data_stays_text(self):
        view = load("small")
        view["title"] = "x\n# heading\n```"
        view["pages"][0]["name"] = "[open](javascript:alert(1))"
        view["references"] = []
        text = ViewOverviewMd.render(view)
        prose = re.sub(r"```mermaid.*?```", "", text, flags=re.S)
        self.assertNotIn("](", prose.replace("\\]", ""))
        self.assertEqual(text.split("\n")[0], "# x # heading &#96;&#96;&#96;")

    def test_a_command_with_a_backtick_stays_one_code_span(self):
        self.assertEqual(ViewOverviewMd.code("a ` b"), "`` a ` b ``")

    def test_a_quote_or_comma_in_a_label_stays_one_field(self):
        self.assertEqual(next(csv.reader([ViewOverviewMd.csv('a, "b"') + ",x,1"])), ['a, "b"', "x", "1"])


if __name__ == "__main__":
    unittest.main()
