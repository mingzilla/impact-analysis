## What this is

- [PURPOSE] the one agreement between the writer of a view file, the page (`../impact_viewer`) and the tools (`../view_tools`): `contract.md` says what a view file holds, `scripts/` checks a file against it, `fixtures/` are view files, one case each (table in `contract.md`; the broken ones fail on purpose)

## Commands

Run from this folder.

- [CHECK] `python3 -I scripts/view_check.py fixtures/*.json` - the first problem of each file, exit 1 when one fails
- [TESTS] `python3 -I scripts/test_lib_view_contract.py`
- [PARITY] `node --test _tests/test__parity.js` - the js check of the page (`../impact_viewer/common/util/view_contract.js`) gives the same problems and messages as the python check on every fixture (`VIEW_CONTRACT_JS` names another js check)
