<img src="https://raw.githubusercontent.com/VIKRAMPATEL04/OpenMandi/main/docs/assets/mark.svg" width="56" alt="OpenMandi field and sun emblem">

# OpenMandi

**Compare Indian mandi prices and turn a rate per quintal into a value per bag.**

**[Open the interactive demo](https://vikrampatel04.github.io/OpenMandi/)** · [Field guide](https://github.com/VIKRAMPATEL04/OpenMandi/blob/main/OpenMandi-Field-Guide.pdf) · [Sample CSV](https://github.com/VIKRAMPATEL04/OpenMandi/blob/main/examples/prices.csv) · [Contributor guide](https://github.com/VIKRAMPATEL04/OpenMandi/blob/main/CONTRIBUTING.md) · [MIT license](https://github.com/VIKRAMPATEL04/OpenMandi/blob/main/LICENSE)

![Illustrative sunrise over green fields](https://raw.githubusercontent.com/VIKRAMPATEL04/OpenMandi/main/docs/assets/dawn.webp)

[![SDK checks](https://github.com/VIKRAMPATEL04/OpenMandi/actions/workflows/checks.yml/badge.svg)](https://github.com/VIKRAMPATEL04/OpenMandi/actions/workflows/checks.yml)

## Install a released SDK

[GitHub releases](https://github.com/VIKRAMPATEL04/OpenMandi/releases) include a standalone HTML dashboard, a JavaScript tarball and a Python wheel. Download the package for your language and run the matching command in your downloads folder.

```sh
npm install ./vikrampatel04-openmandi-0.1.1.tgz
python -m pip install ./openmandi_india-0.1.1-py3-none-any.whl
```

For an installed JavaScript package, use `const om = require('@vikrampatel04/openmandi')`. Both `om.bagValue(5000.11, 50, 2)` and Python's `bag_value(5000.11, 50, 2)` return ₹5,000.11 for two 50 kg bags. The optional third argument defaults to one bag. Rounding happens once at the end.

## Start in your browser

Extract the project and open **[docs/index.html](https://github.com/VIKRAMPATEL04/OpenMandi/blob/main/docs/index.html)** from your machine in Chrome, Edge or Firefox. No build step, login or API key is needed for the demo. For a consistent local origin, run `python -m http.server 8080 --bind 127.0.0.1 --directory docs` and visit http://127.0.0.1:8080/.

**हिन्दी** — फ़ाइल खोलें और ऊपर EN से हिन्दी चुनें। मंडी बदलने के लिए उसके नाम पर क्लिक करें। अपनी CSV से भाव देखने के लिए **डेटा लाएँ** चुनें। नमूना भाव काल्पनिक हैं।

**ગુજરાતી** — ફાઇલ ખોલો અને ઉપર EN માંથી ગુજરાતી પસંદ કરો. બજાર બદલવા તેના નામ પર ક્લિક કરો. તમારી CSV જોવા **ડેટા લાવો** પસંદ કરો. નમૂના ભાવ કાલ્પનિક છે.

1. Choose Tharad, Deesa, Unjha or Sanchore in the fictional demo. Star a crop to track it in that market.
2. Select a crop. Compare 7, 30 or 90 calendar days ending on the latest observation in that series. A card shows the change from the previous reported value. The chart compares the first and last available values within its window. Lines connect reported points across missing dates. No missing quote is estimated.
3. Change the weight and number of bags. At a sample ₹6,470 per quintal, 35 kg is worth **₹2,264.50**. Check the default weight for each crop. Gross value excludes expenses, fees and deductions. A modal wholesale price is not a guaranteed offer.
4. Compare the latest observations for the same commodity, variety and grade. Check each row’s date. Export CSV includes the selected market’s complete imported history, even outside the chosen chart window.

## Use your own data

Download a file from [DMI / AGMARKNET on data.gov.in](https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi) or open the sample CSV above. Import replaces the current view. Files are processed in memory and disappear when the tab closes or reloads. Watchlist labels can persist in browser storage. Avoid private ledger data.

| Input | Convention |
| --- | --- |
| Files | UTF-8 CSV, JSON array or object with a `records` array. Browser limit 10 MB. Maximum 50,000 records. |
| Required | `state`, `market`, `commodity`, `arrival_date`, `min_price`, `modal_price`, `max_price` |
| Optional | `district`, `variety`, `grade`. Keep spellings consistent. |
| Dates | DD/MM/YYYY, DD-MM-YYYY or YYYY-MM-DD. Output is ISO. |
| Prices | Positive plain numbers in ₹ per 100 kg. Minimum ≤ modal ≤ maximum. |
| Repeated observations | First valid observation per state, district, market, commodity, variety, grade and date wins. Further matches are reported as duplicates or conflicts. |
| Errors | Issue numbers start at 1 after the header, excluding empty CSV records. Review skipped records before use. Invalid file structure may stop the entire import. |

**Test a personal API key.** Choose **Import data → Connect with API key → Check API**. A successful check reports the market and observation date for one unfiltered record, leaving your dashboard unchanged. To check a particular mandi, enter the key again with the state and market, then select **Fetch prices**. Check the dates before using the figures.

The dashboard also supports one page of up to 500 records from data.gov.in with a personal key. Use the published English market and state spellings. Browser restrictions or API limitations can prevent a response. Import a download if necessary. Reported data may be delayed. Supply a multi-date file for history. No market feed is bundled.

**Key handling.** Requests send the key in the HTTPS query string directly to api.data.gov.in. Do not share request logs or commit keys. Keep secrets out of prompts. The browser never stores the API key in local storage. Both clients accept a page offset, so check received and total before assuming coverage. The endpoint was tested with mocked responses only.

## JavaScript

From the project root, Node 20+ or the browser global `OpenMandi`. Use `npm install /path/to/OpenMandi` for a local package install.

```js
const om = require('./docs/openmandi');
const fs = require('node:fs');
const {rows, issues} = om.parse(fs.readFileSync('examples/prices.csv', 'utf8'));
console.log(rows.length, issues, om.bagValue(6470, 35));
console.log(om.toCSV(rows));
// With a key in your environment, inside an async function
// await om.fetchPage({apiKey:process.env.DATA_GOV_IN_KEY, state:'Gujarat', market:'Tharad'});
```

## Python and Excel

Use Python 3.10+ from the project root. The standard library is enough for CSV, JSON and API reads. Excel and MCP extras are optional.

```sh
python -m openmandi examples/prices.csv
python -m pip install ".[excel,mcp]"
python -m openmandi examples/prices.csv --excel report.xlsx
```

```python
from openmandi import read, bag_value, fetch_page

rows, issues = read("examples/prices.csv")
print(rows[0], issues, bag_value(6470, 35))
# import os
# result = fetch_page(os.environ["DATA_GOV_IN_KEY"], state="Gujarat", market="Tharad")
```

The Excel workbook has separate Prices and Issues sheets. CSV export prefixes potentially executable spreadsheet strings with an apostrophe. Workbook string cells are written as text.

## Optional local MCP server

Install the MCP extra above. Configure a compatible stdio client to run your environment’s Python executable with arguments `["-m","openmandi.server"]`. After installation, the command `openmandi-mcp` is also available.

| Tool | Purpose |
| --- | --- |
| `bag_quote` | Convert a quote and a bag weight into gross rupees. |
| `check_prices` | Validate up to 50,000 characters of public CSV or JSON text. |
| `market_prices` | Request up to 30 records with state and market filters. Requires `DATA_GOV_IN_KEY` in the server environment. |

## Project status

The v0.1.1 distribution channel is GitHub Releases. Registry publication on npm and PyPI is pending. This independent project has no government affiliation. The sample records and visuals are illustrative. Third-party data remains subject to its provider's terms. Code is MIT licensed. DM Sans is distributed under [SIL OFL](https://github.com/VIKRAMPATEL04/OpenMandi/blob/main/docs/assets/OFL.txt).
