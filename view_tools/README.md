## What this is

- [PURPOSE] command line tools that read a view file (`../view_contract/contract.md`), for an LLM or a terminal. Python only. Project agnostic: a word of a project in this folder is a defect
- [CHECK] each tool checks its input with `../view_contract/scripts/lib_view_contract.py` and imports nothing from the page

## Commands

Run from this folder. Each script runs alone.

- [READ AS TEXT] `python3 -I view_markdown/scripts/view_markdown.py <view file> [--out <file>]` - one section per page, the chains in full
- [ASK] `python3 -I view_query/scripts/view_query.py <view file> page|changed|test|untested|untraced|excluded [text]` - JSON. `changed <part of a file>` gives the pages, apis, components and chains that file reaches. `untraced [verdict]` lists what no page reaches, with the verdict. Exit 2 when nothing matches
- [OVERVIEW MD] `python3 -I view_overview_md/scripts/view_overview_md.py <view file> [--out <file.md>]` - the overview as markdown for people: summary, one mermaid `sankey-beta` per chart (a chart over 120 nodes by column; a changed thing labelled `(changed)`), the coverage table, the commands of the tests to run, the code changes with no known impact The sections follow `overview_sections` of the file, in its order, all open; the references are one line of links under the title
- [TESTS] `python3 -I <tool>/scripts/test_<lib>.py` in each tool

## Layout

- [CONCEPTS] `view_markdown`, `view_overview_md`, `view_query`, each with `scripts/`. Shared code is `lib_*.py`; an entry point never imports another entry point
