"""Optional stdio MCP tools. No arbitrary file or URL access."""
import os
from mcp.server.fastmcp import FastMCP
from . import bag_value, fetch_page, parse

app = FastMCP("OpenMandi")


@app.tool()
def bag_quote(price_per_quintal: float, kg_per_bag: float) -> float:
    """Convert a rupee price per 100 kg to gross rupees per bag."""
    return bag_value(price_per_quintal, kg_per_bag)


@app.tool()
def check_prices(records: str) -> dict:
    """Validate a short public CSV or JSON text. Excludes private ledger data."""
    if len(records) > 50000:
        raise ValueError("Maximum 50,000 characters")
    rows, issues = parse(records)
    return {"accepted": len(rows), "rejected": len(issues), "issues": issues[:30]}


@app.tool()
def market_prices(state: str, market: str, commodity: str = "") -> dict:
    """Read up to 30 reported prices from data.gov.in. Verify the observation dates."""
    key = os.getenv("DATA_GOV_IN_KEY")
    if not key:
        raise ValueError("Configure DATA_GOV_IN_KEY outside the conversation")
    if not state.strip() or not market.strip():
        raise ValueError("State and market required")
    return fetch_page(key, state=state, market=market, commodity=commodity, limit=30)


def main():
    app.run(transport="stdio")


if __name__ == "__main__":
    main()
