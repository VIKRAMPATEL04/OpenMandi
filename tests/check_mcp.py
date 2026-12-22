"""Run from the repository root with the mcp extra installed."""
import asyncio
import sys
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def main():
    server = StdioServerParameters(command=sys.executable, args=["-m", "openmandi.server"])
    async with stdio_client(server) as streams:
        async with ClientSession(*streams) as session:
            await session.initialize()
            tools = (await session.list_tools()).tools
            assert {t.name for t in tools} == {"bag_quote", "check_prices", "market_prices"}
            result = await session.call_tool("bag_quote", {"price_per_quintal": 6470, "kg_per_bag": 35})
            assert not result.isError and float(result.content[0].text) == 2264.5
            print("MCP handshake, discovery and bag quote passed")


asyncio.run(main())
