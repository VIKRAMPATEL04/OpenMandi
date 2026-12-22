## OpenMandi 0.1.1

[Open the dashboard](https://vikrampatel04.github.io/OpenMandi/) or download **OpenMandi.html** and open it in your browser. The example prices in the dashboard and prices.csv are fictional. Import a dated CSV or JSON file for real observations.

- Compare mandi prices in English, Hindi and Gujarati.
- Use **Import data → Connect with API key → Check API** to request one unfiltered record from data.gov.in without replacing the dashboard. A successful check does not establish that Tharad has reported today.
- Bag calculations now round once per lot. Both SDKs accept a third argument for the bag count.

### Install from the downloaded files

```sh
npm install ./vikrampatel04-openmandi-0.1.1.tgz
python -m pip install ./openmandi_india-0.1.1-py3-none-any.whl
```

The two packages are independent. Use the one for your language. SHA256SUMS.txt covers the five downloadable assets. The Python wheel supports optional Excel and MCP dependencies. The API tests use mocked responses. The release requires no shared credentials.
