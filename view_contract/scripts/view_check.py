import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lib_view_contract import ViewContract


def main():
    parser = argparse.ArgumentParser(description="Check view files against contract.md. Exit 1 when one fails.")
    parser.add_argument("files", nargs="+")
    parser.add_argument("--all", action="store_true", help="print every problem, not the first")
    args = parser.parse_args()
    failed = 0
    for name in args.files:
        found = ViewContract.problems(ViewContract.load(Path(name).read_text(encoding="utf-8")))
        if not found:
            print(f"ok    {name}")
            continue
        failed += 1
        for path, message in (found if args.all else found[:1]):
            print(f"FAIL  {name}: {path or '(file)'} {message}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
