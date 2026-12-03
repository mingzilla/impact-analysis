import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from lib_view_markdown import ViewMarkdown

FIXTURES = HERE.parents[2] / "view_contract" / "fixtures"
RENDERABLE = ["small", "sections", "sparse_page", "empty", "hub", "hostile", "scale"]


def load(name):
    return json.loads((FIXTURES / f"{name}.json").read_text(encoding="utf-8"))


class TestViewMarkdown(unittest.TestCase):
    def test_the_environments_of_a_page_are_a_table_in_the_order_of_the_file_and_none_when_empty(self):
        view = load("small")
        text = ViewMarkdown.render(view)
        invoices, orders, reports = view["pages"]
        self.assertEqual(text.count("### Open in"), 2)
        rows = [f"| {e['name']} | {e['url']} |" for e in invoices["environments"]]
        positions = [text.index(row) for row in rows]
        self.assertEqual(positions, sorted(positions))
        self.assertNotIn("- link:", text)
        self.assertEqual(ViewMarkdown.page(reports).count("### Open in"), 0)

    def test_the_footer_of_the_summary_follows_its_table(self):
        view = load("small")
        footer = next(s for s in view["overview_sections"] if s["page_section_id"] == "summary")["content"]["footer"]
        text = ViewMarkdown.render(view)
        self.assertGreater(text.index(footer), text.index("| Measure | Value |"))
        self.assertGreater(text.index(footer), text.index("| automation features | 2 |"))

    def test_every_page_file_command_and_chain_is_in_the_text(self):
        for name in RENDERABLE:
            view = load(name)
            text = ViewMarkdown.render(view)
            with self.subTest(name):
                for page in view["pages"]:
                    self.assertIn(f"## Page: {page['name']}", text)
                    for change in page["changed_files"]:
                        self.assertIn(change["label"], text)
                    for chain in page["trace"]:
                        self.assertIn(" -> ".join(ViewMarkdown.hop(i) for i in chain), text)
                for test in view["tests"]["automation"]:
                    self.assertIn(test["name"], text)
                    if test["command"]:
                        self.assertIn(test["command"], text)

    def test_a_pipe_does_not_break_a_table_row(self):
        view = load("small")
        view["pages"][0]["changed_files"][0]["label"] = "a|b"
        text = ViewMarkdown.render(view)
        self.assertIn("a\\|b", text)

    def test_empty_view_says_none(self):
        text = ViewMarkdown.render(load("empty"))
        self.assertIn("## Pages", text)
        self.assertIn("none", text)

    def test_every_untraced_row_shows_its_verdict(self):
        view = load("small")
        text = ViewMarkdown.render(view)
        for row in view["untraced"]:
            self.assertIn(f"| {row['file']} | {row['verdict']} |", text)

    def test_unknown_stays_unknown(self):
        self.assertIn("unknown", ViewMarkdown.render(load("small")))

    def test_same_view_same_text(self):
        self.assertEqual(ViewMarkdown.render(load("small")), ViewMarkdown.render(load("small")))


if __name__ == "__main__":
    unittest.main()
