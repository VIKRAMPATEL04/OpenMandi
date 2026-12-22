# Contributing to OpenMandi

Start with a reproducible market-data problem. For example, a new spelling of a crop or a date column may need its own fixture. Include the expected behaviour, units, language and one tiny fictional example.

## Local checks

```sh
npm test
python -m pip install ".[excel,mcp]"
python -m unittest discover -s tests
python tests/check_mcp.py
```

For parser changes, add matching JavaScript and Python tests. For UI changes, open docs/index.html, switch all three languages, compare a market, change a bag weight, import the example file and test a narrow screen. Check missing data and malformed records. The main dashboard is plain HTML, CSS and JavaScript.

Use one focused pull request per change. Never submit keys, private invoices, contact details, original business ledgers or personal data. Tests must not need a network connection once dependencies are installed.

Useful next contributions include additional verified commodity translations, accessibility testing with screen readers, and new AGMARKNET header variants backed by public source references.
