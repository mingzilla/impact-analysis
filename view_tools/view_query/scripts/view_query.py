import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parents[2] / "view_contract" / "scripts"))
from lib_view_contract import ViewContract
from lib_view_query import ViewQuery


def main():
    parser = argparse.ArgumentParser(description="Ask a view file one question and print the answer as JSON.")
    parser.add_argument("view")
    parser.add_argument("question", choices=["page", "changed", "test", "untested", "untraced", "excluded"])
    parser.add_argument("text", nargs="?", default=None, help="page id, name or route; part of a changed file; part of a test name; for untraced, a verdict")
    args = parser.parse_args()
    if args.question not in ("untested", "untraced", "excluded") and not args.text:
        parser.error(f"{args.question} needs a text")
    view = ViewContract.load(Path(args.view).read_text(encoding="utf-8"))
    problem = ViewContract.first(view)
    if problem:
        print(f"FAIL  {problem[0] or '(file)'} {problem[1]}", file=sys.stderr)
        return 1
    if args.question == "untested":
        answer = ViewQuery.untested(view)
    elif args.question == "excluded":
        answer = ViewQuery.excluded(view)
    elif args.question == "untraced":
        answer = ViewQuery.untraced(view, args.text)
    else:
        answer = getattr(ViewQuery, args.question)(view, args.text)
    print(json.dumps(answer, indent=2, ensure_ascii=False))
    return 0 if answer else 2


if __name__ == "__main__":
    sys.exit(main())
