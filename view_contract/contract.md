---
description: the view file the page draws - version 6
---

## Rules

- [ONE FILE] one JSON file per change. The page draws it and knows nothing else. It never walks a chain.
- [VERSION] `contract` is `"6"`. Any other value, versions `"1"` to `"5"` included: the page shows "unsupported contract" and draws nothing. A view file made by an older writer is made again.
- [FINISHED] every string that comes from the file is shown as given. The page does not rewrite it, join it with other data, or build one from it. The page's own words (headings, column names, button and link text, `none`) are chrome: they carry no project word and are kept in one place. The page may count the rows of a list, for the number beside a heading and for the hidden rows of a cap, look up a page by `id`, sort, and count nodes by column. It builds nothing else.
- [TEXT] every string is drawn as text. A link is drawn as a link only when it starts with `http://` or `https://`, otherwise as text.
- [EMPTY] an empty list is `[]`, never missing. A section with `[]` shows "none". The exceptions are `gaps`, `excluded_help` and `pages[].environments`: with `[]` the page shows no gaps section, no help section and no environments table. `references` and `overview_sections` are `[]` when there is none, never missing.
- [MISSING] a missing field, a wrong type or a value outside its list: the page names the path (`pages[2].apis`) and draws nothing.
- [UNKNOWN] `"unknown"` means the data cannot say. It is shown as "unknown", never as "no". `"no"` means checked, not covered.
- [OPAQUE] `kind` of a trace item is text for a label chip. The page gives it no meaning.
- [SHAPE] the shape is page, api, component, changed file, test. It is generic for a web app with apis, and a deliberate limit.
- [ORDER] shape errors come first, in file order. References (ids, node ids, symbol and level) are checked only when the shape is clean, in file order. The first problem found is the one named.
- [EXTRA] a field the shape does not list is ignored.
- [NUMBERS] a whole number is written without a decimal point or an exponent. `NaN` and `Infinity` are not JSON and are refused. The python check refuses `1.0`; the page cannot tell `1.0` from `1`, so it accepts it
- [CHECKED] the page checks shape, types, lists of values, unique page ids, that every id in `tests` and `flows` is known, that every page has its `flow` and the `page` of its nodes is null, unique node ids in a flow (the flows of `flows` and the flow of each page), that a node `type` is one of its flow's `columns`, that a flow has 1 to 8 columns, that column names are unique in a flow, that no link is repeated, that every link goes to a later column, and that `symbol` is null exactly when `level` is `file`, at most 8 `references` each with a label that is not empty, and the sections: an id of lower case letters, digits and `_` that starts with a letter and is used once, a style of the three, the style that a fixed id needs (the summary a `table`, every other fixed id `built_in`) and no `built_in` for another id, a `built_in` with `content` null, a `bullets` content that is a list of text, a `table` content whose header is not empty and whose rows have as many cells as the header, and a title that is not empty. It does not check that a link of a reference starts with `http://` or `https://`: the page draws any other as text. It does not check that `page` is set exactly on the nodes of the last column: that is the writer's rule. It does not check that a `label`, a `row` cell or a count agrees with the lists. Those are the writer's.
- [PAGE FLOW] each page has its own `flow`, checked as an entry of `flows` (unique columns, one to eight, a node `type` is one of the columns, unique node ids, a link goes to a later column and is not repeated), and `page` is null on every one of its nodes. A page with no chain has a flow of its own node and its automation nodes, linked page to feature; the page shows its tables for it, because there is no change to follow. The writer makes the flow, and its lists agree with the lists of the page (a rule of the writer, not checked)
- [NEW SHAPE] a change of shape is a new `contract` version.

## Shape

```text
contract            "6"
title               string                          the heading of the report, given to the writer by the report metadata, not parsed from a branch name
references[]        { label, link, title }          at most 8, in order, at the right of the `Overview` heading; label is the text shown, not empty, link is where it goes (string | null: the page opens it only when it starts with `http://` or `https://`, otherwise it is text), title is the text shown on hover (string | null)
overview_sections[] { page_section_id, title, display_style, is_collapsed, content }    the sections of the overview in the order shown. A fixed id may be left out; a project adds its own
    page_section_id string                          lower case letters, digits and `_`, starts with a letter, unique in the list. Fixed ids: `summary` (a `table`), and `built_in`: `pages_affected` (the field `flows`), `automation_coverage` (the fields `pages` and `row_columns`), `gaps` (the field `gaps`), `tests_to_run` (the field `tests`), `no_known_impact` (the field `untraced`), `excluded` (the fields `excluded` and `excluded_help`)
    title           string                          the heading of the section, finished text, not empty
    display_style   "bullets" | "table" | "built_in"
    is_collapsed    boolean                         true: only the title shows until the reader opens the section
    content         list of string | { header[], rows[][], footer } | null    `bullets`: a list of text lines. `table`: header is the column names (at least 1), each row has as many cells as the header, footer is string | null; all finished text. `built_in`: null, the page draws the section from the fields named above
gaps[]              string                          what the writer could not trace, drawn by the `gaps` section; [] shows no section
row_columns[]       string                          the keys of `row` that the page table shows, in order; a key whose cells are all "unknown" is left out by the writer
excluded[]          { file, reason, users, threshold }  a changed file that is not traced because it is at file level and used by more than the threshold; all text, shown as given: reason is why it is at file level, users the number of files that use it, threshold the limit of the project
excluded_help[]     { title, reasons[] }  one entry for each language that has a file in `excluded`; title is finished text; reasons[] is { reason, level, meaning }, all text, every reason the language gives, in the language's order; drawn as a collapsed section below the excluded table
untraced[]          { file, reason, verdict }       a changed file from which no page was reached; or the controller of an api that a change reached with no caller found, its reason naming the changed files that reach it; reason is text, verdict is one of the three below
pages[]             in the order of the left list (alphabetical by name, set by the writer)
    id              string                          unique in the file; every reference uses it; the writer makes it (e.g. a slug of the page file)
    name            string                          shown; never empty (the writer falls back to the page file name or the url)
    url             string                          the main route, shown as text
    urls[]          string                          every route of the page, shown as text; url is one of them
    environments[]  { name, url, link }             where to open the page, one entry for each environment and each route: the order of the project's environments, then the order of `urls`; [] when the project names none. name is free text; url is the address as text (the page shows and copies it); link is string | null, the address to open (the page draws it as a link only when it starts with `http://` or `https://`)
    coverage        "yes" | "no"                    automation coverage of the page, decided by the writer
    automation[]    { name, reason }                the automation features that drive the page; reason is string | null; [] when coverage is "no"
    row             { apis, api_tests, components, ui_tests }    the page table cells, as text e.g. "2 of 3", "unknown"
    changed_files[] writer order is display order; the page cap takes the first rows (declaration level first)
        label       string                          finished text, e.g. "OrderService.x#Add"; the page does not compare it with file and symbol
        file        string
        symbol      string | null                   set only when level is "declaration"
        change      "edited" | "added" | "removed"
        level       "declaration" | "file"
        level_label string                          finished text, e.g. "declaration", "file level"; may differ from level
    apis[]
        name        string
        coverage    "yes" | "no" | "unknown"
        tests[]     string
    components[]
        name        string
        coverage    "yes" | "no" | "unknown"
        tests[]     string
    trace[]         [ { kind, label, note } ]       one chain per item, changed thing first, page last, at least 2 items; note is string | null, shown beside the label
    flow            { title, columns[], nodes[], links[] }    the page flow, always present, the shape of one entry of `flows`; the columns are normally changed files, apis, components, page, automation; `page` is null on every node
tests
    api[]           { name, apis[], pages[], command, note }
    api_command     string | null                   one command that runs all of them
    api_note        string | null                   why the api list is empty or incomplete, e.g. "no api test mapping in the data"
    automation[]    { name, pages[], command, note }
    automation_command  string | null
    automation_note string | null                   what the one command leaves out, e.g. "4 features have no tag and are not in it"
                    pages[] are page ids. command is string | null. note is string | null and says why a command is null
flows[]                                        a flow with no node is left out; [] when no flow has one
    title           string                          e.g. "REST apis"
    columns[]       string                          ordered, left to right, 1 to 8 (the palette has 8 column colours)
    color_slots[]   integer 1 to 8, optional        one palette slot per column, in the order of columns: the same slot gives the same column colour in every flow. Absent: the colour follows the position of the column
    nodes[]         { id, type, label, edited, page, title? }
        type        string                          one of columns
        edited      boolean                         the change touched this thing (edited, added or removed)
        title       string, optional                the node title, the finished text shown when the reader hovers over the node: the file or class, then the declarations known for it (`ProjectBurnController.cs projectBurn, saveBurn`). Absent: the hover is the label. A link hover is the titles of its two nodes
        page        string | null                   a page id on nodes of the last column, otherwise null
    links[]         { source, target }              ids of nodes; a link goes from an earlier column to a later one, so a flow has no cycle
```

## Writer inputs

What the writer needs besides the data of the run. Each is given, never guessed.

- [TITLE] the title text, from the report metadata
- [REFERENCES] a list of `{ label, link, title }` from the report metadata of the run, at most 8. A link or a title the metadata leaves out is null
- [SECTIONS] the definitions of the sections and their order, from the project's own config. The summary is a `table` section: its rows are the counts, its header the two column texts of the config, its footer the verify line
- [ENVIRONMENTS] an ordered list of `{ name, base_url }`, from the project. An entry with no `base_url` gives no row. Without any entry every page has `environments: []`
- [COMMAND RULE] how to run an api test and an automation feature. Without it every `command` is null and `note` says so

## Writer rules

What every writer, for any project, gives. Project facts are in the project's own skill.

- [PAGE COVERAGE] a page is `yes` when at least one automation test drives it, `no` when none does. It is never `unknown`, and not derived from components
- [PAGE URL] a page can have several routes: `urls` holds all, `url` is the first
- [PAGE ENVIRONMENTS] `url` is `base_url` joined with the route of the page by one slash. A route with a parameter (`:id`, `*`, `(`) has `link` null: it is shown and copied, not opened
- [PAGE NAME] a page without a name gets the page file name. Names are not unique, so ids are
- [UNKNOWN] a mapping the data does not have (api tests per api, ui tests per component) is written `unknown`, with `tests: []`, and `row_columns` leaves that column out
- [EMPTY API TESTS] `tests.api` is `[]` and `api_note` says why. An empty list with no note means no test to run
- [UNTAGGED TESTS] a test that has no command of its own has `command: null` and a `note`, and `automation_note` says the one command leaves it out
- [UNTRACED] a changed file the writer cannot trace is listed in `untraced` with a reason and a verdict, never dropped
- [VERDICT] `maybe external`: an api that is reached and has no caller found; something outside the system may call it, so it is a question, not a defect. `likely dead`: an edited client file that no page uses, that is not a test, support, config or root file; it is probably unused code to remove, after a search for a lazy or dynamic use. `not followed`: a file the scan cannot follow, such as one named only in a string, or a support file; it needs a manual check
- [LEVEL] a change without a declaration map is `level: "file"`

## Vendor

- [VERSIONS] react 18.3.1, react-dom 18.3.1, echarts 5.6.0. htm: the file holds no version, to find before it is written down. A vendored file is updated when it has a known hole

## Fixtures

Each fixture is one case. The expected result is what a check of the contract and a page must show.

| File | Case | Expected |
|---|---|---|
| `small.json` | widget data, not writer output: 3 pages, mixed coverage, test cells that a real writer cannot give yet | draws everything |
| `sections.json` | nothing reached, with a collapsed `how_to_use` (bullets), the summary (a table), a project table section and the other fixed ids | draws the sections in the order, `how_to_use` closed |
| `section_*.json` | one broken section each: a duplicate id, an id with a capital and a space, an unknown style, an empty title, `is_collapsed` as text, a fixed id as `bullets`, a `summary` that is not a table, a `built_in` with content, a `built_in` for a project id, bullets with a number, a table row of the wrong width, a table with no header, a footer that is a number | names the path of the problem, the same in the python check and the page |
| `references_nine.json`, `references_label_not_text.json`, `references_label_empty.json` | nine references; a label that is a number; a label that is empty | names `references`, `references[0].label`, `references[0].label` |
| `version_5.json` | `contract: "5"`, a view of the version before: it has `badge`, `summary` and `method` | "unsupported contract" |
| `chart_shapes.json` | a flow with one column, and a flow with a column that has no node | draws both flows |
| `sparse_page.json` | a page with empty `changed_files`, `apis`, `components`, `trace`, `automation`; a test with `pages: []`; an api test and an automation test with a null command and a note | draws "none" sections |
| `empty.json` | nothing reached | draws the overview, "none" for pages |
| `hub.json` | 40 changed files on one page | cap shows the first rows and "+k more" |
| `scale.json` | 300 pages, 400 tests, 300 changed files on a page, long and non-ASCII names, one big flow of 1060 nodes and a small one | draws within a second; the big chart collapses to counts |
| `hostile.json` | markup in every text field (the name of an environment, a section content, a table cell, a reference label and title included), `javascript:` and `data:` links, and one good `https` link | no element made from data; only the good link is a link |
| `unsupported.json` | `contract: "7"`; a view of any other version is refused the same way | "unsupported contract" |
| `version_2.json` | `contract: "2"`, a view of an older version | "unsupported contract" |
| `version_3.json` | `contract: "3"`, a view of an older version | "unsupported contract" |
| `version_4.json` | `contract: "4"`, a view of the version before: a page has `link`, no `environments` | "unsupported contract" |
| `page_flow_no_chain.json` | a page with no chain: its flow holds its own node and an automation node and no link | draws; the tables show for that page |
| `bad_page_flow.json` | a link from the last column to the first in the flow of a page | names `pages[0].flow.links[11]` |
| `page_flow_page_set.json` | a node of the flow of a page that has a `page` | names `pages[0].flow.nodes[0].page` |
| `missing_page_flow.json` | `pages[0].flow` missing | names `pages[0].flow` |
| `empty_chain.json`, `one_item_chain.json` | a trace chain with 0 or 1 items | names `pages[0].trace[0]` |
| `too_many_columns.json` | a flow with 9 columns | names `flows[0].columns` |
| `title.json` | a node with a `title` | draws, the hover is the title |
| `bad_title.json` | a `title` that is not text | names `flows[0].nodes[0].title` |
| `color_slots.json` | every flow has `color_slots`, one per column | draws, the colours follow the slots |
| `bad_color_slots_length.json`, `bad_color_slots_value.json` | `color_slots` with one slot for a flow of more columns; a slot of 9 | names `flows[0].color_slots`, `flows[0].color_slots[0]` |
| `duplicate_link.json`, `duplicate_column.json` | a repeated link; a repeated column name | names `flows[0].links[9]`, `flows[0].columns` |
| `backward_link.json` | a link from the last column to the first | names `flows[0].links[9]` |
| `missing_field.json` | `pages[0].apis` missing | names `pages[0].apis` |
| `missing_top.json` | `overview_sections` missing | names `overview_sections` |
| `wrong_type.json` | a reference label as a number | names `references[0].label` |
| `bad_reference.json` | duplicate page id, a test naming an unknown page id, a link to an unknown node, `level: "file"` with a symbol | names `pages[0].changed_files[1].symbol`, the first in file order |
