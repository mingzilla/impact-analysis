import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from lib_view_query import ViewQuery

FIXTURES = HERE.parents[2] / "view_contract" / "fixtures"


def load(name):
    return json.loads((FIXTURES / f"{name}.json").read_text(encoding="utf-8"))


class TestViewQuery(unittest.TestCase):
    def test_a_page_gives_its_environments(self):
        view = load("small")
        found = ViewQuery.page(view, "invoices")
        self.assertEqual(found[0]["environments"], view["pages"][0]["environments"])

    def test_page_by_id_name_or_route(self):
        view = load("small")
        for key in ("invoices", "Invoices", "/invoices"):
            with self.subTest(key):
                self.assertEqual([p["id"] for p in ViewQuery.page(view, key)], ["invoices"])
        self.assertEqual(ViewQuery.page(view, "nope"), [])

    def test_changed_file_gives_its_pages_and_chains(self):
        found = ViewQuery.changed(load("small"), "InvoiceService")
        self.assertEqual([f["id"] for f in found], ["invoices"])
        self.assertEqual(found[0]["chains"][0][0]["label"], "InvoiceService.x#GetTotals")
        self.assertEqual(found[0]["apis"], ["invoice", "invoiceSummary", "invoiceTotals"])

    def test_changed_file_on_many_pages(self):
        view = load("small")
        view["pages"][0]["changed_files"].append(dict(view["pages"][2]["changed_files"][0]))
        self.assertEqual(len(ViewQuery.changed(view, "Constants")), 2)

    def test_test_gives_its_page_names(self):
        found = ViewQuery.test(load("small"), "invoices.feature")
        self.assertEqual(found[0]["page_names"], ["Invoices", "Reports"])
        self.assertEqual(found[0]["kind"], "automation")

    def test_untested_pages(self):
        self.assertEqual([p["id"] for p in ViewQuery.untested(load("small"))], ["orders"])

    def test_the_excluded_changes_are_listed_as_the_file_gives_them(self):
        view = load("small")
        self.assertEqual(ViewQuery.excluded(view), view["excluded"])
        self.assertEqual(len(view["excluded"]), 2)

    def test_untraced_can_be_filtered_by_verdict(self):
        view = load("small")
        self.assertEqual(len(ViewQuery.untraced(view)), 3)
        self.assertEqual([u["file"] for u in ViewQuery.untraced(view, "likely dead")], ["src/orders/LegacyBadge.x"])
        self.assertEqual(ViewQuery.untraced(view, "nope"), [])

    def test_every_real_page_is_found_by_its_id(self):
        for run in ("small", "hub", "scale"):
            view = load(run)
            for page in view["pages"]:
                with self.subTest(run=run, page=page["id"]):
                    self.assertIn(page["id"], [p["id"] for p in ViewQuery.page(view, page["id"])])

    def test_every_changed_file_of_a_real_view_reaches_a_page(self):
        for run in ("small", "hub", "scale"):
            view = load(run)
            files = {c["file"] for p in view["pages"] for c in p["changed_files"]}
            for file in files:
                with self.subTest(run=run, file=file):
                    self.assertTrue(ViewQuery.changed(view, file))


if __name__ == "__main__":
    unittest.main()
