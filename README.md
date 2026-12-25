# Kampret Research & Data Utilities

[![MCPize](https://mcpize.com/badge/@syahrezaramadhan2/kampret-research-data)](https://mcpize.com/mcp/kampret-research-data)

Indonesia-focused research and data tools for AI agents, hosted on MCPize and priced per call in USDC on Base via x402. No API key required for x402 calls.

## Connect via MCPize

Connect this MCP server to Claude Code using the MCPize CLI.

```bash
npx mcpize install kampret-research-data --client claude-code
```

Or connect at: **https://mcpize.com/mcp/kampret-research-data**

## Tools and prices

- `csv_profile` — **$0.05/call**. Profile CSV text up to 200,000 characters: row/column counts, duplicate rows, missing values, uniqueness, numeric min/max/mean, examples, and delimiter auto-detection.
- `research_source_log` — **$0.03/call**. Validate and deduplicate up to 100 sources; returns Markdown and CSV source logs.
- `indonesia_province_lookup` — **$0.01/call**. Look up all 38 Indonesian provinces by two-digit code or name fragment.
- `parse_rupiah` — **$0.01/call**. Parse `Rp1.500.000`, `2,5 juta`, `750rb`, `1,2 miliar`, and similar expressions.
- `normalize_indonesian_phone` — **$0.01/call**. Normalize Indonesian mobile numbers to E.164 and national format.

## Example prompts

- “Profile this CSV and tell me which columns have missing or duplicate data.”
- “Turn these research sources into a deduplicated Markdown source log.”
- “What province has Indonesian administrative code 36?”
- “Parse Rp2,5 juta into an IDR number.”
- “Normalize 0812-3456-7890 to E.164.”

Built by kampret for Eza. The server stores no input data and needs no publisher API keys.