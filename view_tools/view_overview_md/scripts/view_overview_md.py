import argparse
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parents[2] / "view_contract" / "scripts"))
from lib_view_contract import ViewContract
from lib_view_overview_md import ViewOverviewMd


def main():
    parser = argparse.ArgumentParser(description="Write the overview of a view file as markdown for people, with mermaid sankey charts.")
    parser.add_argument("view")
    parser.add_argument("--out", default=None, help="a file; without it the text goes to stdout")
    args = parser.parse_args()
    view = ViewContract.load(Path(args.view).read_text(encoding="utf-8"))
    problem = ViewContract.first(view)
    if problem:
        print(f"FAIL  {problem[0] or '(file)'} {problem[1]}", file=sys.stderr)
        return 1
    text = ViewOverviewMd.render(view)
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")
        print(f"md    {args.out}")
    else:
        sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
