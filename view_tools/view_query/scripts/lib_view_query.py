class ViewQuery:
    @staticmethod
    def page(view, key):
        return [p for p in view["pages"] if key in (p["id"], p["name"]) or key in p["urls"]]

    @staticmethod
    def changed(view, text):
        found = []
        for page in view["pages"]:
            rows = [c for c in page["changed_files"] if text in c["file"] or text in c["label"]]
            if rows:
                chains = [chain for chain in page["trace"] if text in chain[0]["label"] or any(text == c["label"] for c in rows)]
                found.append({
                    "page": page["name"], "id": page["id"], "urls": page["urls"], "coverage": page["coverage"],
                    "changed_files": rows, "apis": [a["name"] for a in page["apis"]],
                    "components": [c["name"] for c in page["components"]], "chains": chains,
                })
        return found

    @staticmethod
    def test(view, text):
        names = {p["id"]: p["name"] for p in view["pages"]}
        found = []
        for group in ("automation", "api"):
            for test in view["tests"][group]:
                if text in test["name"]:
                    found.append({"kind": group, **test, "page_names": [names[i] for i in test["pages"]]})
        return found

    @staticmethod
    def untested(view):
        return [{"page": p["name"], "id": p["id"], "urls": p["urls"], "changed_files": [c["label"] for c in p["changed_files"]]} for p in view["pages"] if p["coverage"] == "no"]

    @staticmethod
    def excluded(view):
        return list(view["excluded"])

    @staticmethod
    def untraced(view, verdict=None):
        return [u for u in view["untraced"] if verdict is None or u["verdict"] == verdict]
