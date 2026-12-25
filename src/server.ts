import { createRequire } from "node:module";
import {
  localhostHostValidation,
  localhostOriginValidation,
  NodeStreamableHTTPServerTransport,
  toNodeHandler,
  toWebRequest,
} from "@modelcontextprotocol/node";
import { createMcpHandler, isLegacyRequest, McpServer } from "@modelcontextprotocol/server";
import express, { type ErrorRequestHandler } from "express";
import { z } from "zod/v4";
import { csvProfile, sourceLog, provinceLookup, parseRupiah, normalizeIndonesianPhone } from "./tools.js";

const { name, version } = createRequire(import.meta.url)("../package.json");

// Both protocol generations share these tools. Each request gets a fresh server.
function createMcpServer() {
  const server = new McpServer({ name, version });

  const reply = (output: Record<string, unknown>) => ({ content: [{ type: "text" as const, text: JSON.stringify(output) }], structuredContent: output });
  server.registerTool("csv_profile", { title: "CSV Profile", description: "Profile CSV text: rows, columns, duplicates, missing values, uniqueness, numeric ranges and means. Auto-detects comma, semicolon, tab, or pipe delimiters.", inputSchema: z.object({ csv: z.string().max(200000), delimiter: z.string().max(1).optional() }), outputSchema: z.looseObject({ rows: z.number(), columns: z.number(), duplicateRows: z.number(), delimiter: z.string(), profile: z.array(z.looseObject({ name: z.string() })), warnings: z.array(z.string()) }) }, ({ csv, delimiter }) => reply(csvProfile(csv, delimiter)));
  server.registerTool("research_source_log", { title: "Research Source Log", description: "Validate and deduplicate up to 100 research sources, then return a Markdown table and CSV source log for reports.", inputSchema: z.object({ sources: z.array(z.object({ title: z.string().min(1), url: z.string().min(1), publisher: z.string().optional(), publishedAt: z.string().optional(), accessedAt: z.string().optional(), note: z.string().optional() })).max(100) }), outputSchema: z.looseObject({ count: z.number(), duplicatesRemoved: z.number(), invalidUrls: z.array(z.string()), markdown: z.string(), csv: z.string() }) }, ({ sources }) => reply(sourceLog(sources)));
  server.registerTool("indonesia_province_lookup", { title: "Indonesia Province Lookup", description: "Look up an Indonesian province by two-digit administrative code or name fragment. Covers all 38 provinces.", inputSchema: z.object({ query: z.string().min(1) }), outputSchema: z.looseObject({ code: z.string(), province: z.string().nullable(), matches: z.array(z.object({ code: z.string(), province: z.string() })) }) }, ({ query }) => reply(provinceLookup(query)));
  server.registerTool("parse_rupiah", { title: "Parse Rupiah", description: "Parse Indonesian Rupiah amounts such as Rp1.500.000, 2,5 juta, 750rb, or 1,2 miliar into an IDR number and formatted value.", inputSchema: z.object({ input: z.string().min(1) }), outputSchema: z.looseObject({ input: z.string(), amountIdr: z.number().nullable(), formatted: z.string().nullable(), valid: z.boolean() }) }, ({ input }) => reply(parseRupiah(input)));
  server.registerTool("normalize_indonesian_phone", { title: "Normalize Indonesian Phone", description: "Normalize an Indonesian mobile number to E.164 (+62...) and national format, with basic mobile validity checking.", inputSchema: z.object({ input: z.string().min(1) }), outputSchema: z.looseObject({ input: z.string(), e164: z.string().nullable(), national: z.string().nullable(), validIndonesianMobile: z.boolean() }) }, ({ input }) => reply(normalizeIndonesianPhone(input)));

  return server;
}

export function createApp(host: string) {
  const app = express();
  app.disable("x-powered-by");
  const local = ["127.0.0.1", "localhost", "::1"].includes(host);
  const checkHost = localhostHostValidation();
  const checkOrigin = localhostOriginValidation();
  const modern = createMcpHandler(createMcpServer, { legacy: "reject" });
  const handleModern = toNodeHandler(modern);

  app.get("/health", (_req, res) => {
    res.json({ status: "healthy" });
  });

  app.use("/mcp", (req, res, next) => {
    if (local && !checkHost(req, res)) return;
    if (checkOrigin(req, res)) next();
  });

  app.post("/mcp", express.json(), async (req, res) => {
    if (!req.is("application/json")) {
      res.status(415).json({ error: "Expected application/json" });
      return;
    }
    // Let the SDK validate modern headers and the per-request _meta envelope.
    const request = await toWebRequest(req, req.body);
    if (!(await isLegacyRequest(request, req.body))) {
      return handleModern(req, res, req.body);
    }

    // Preserve JSON responses for older MCPize clients. The default v2
    // legacy fallback would send them a single result over SSE instead.
    const server = createMcpServer();
    const transport = new NodeStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.once("close", () => { void server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  // Keep exception details and request data out of responses and logs.
  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (res.headersSent) return res.end();
    const status = error?.status === 413 ? 413 : error?.status === 400 ? 400 : 500;
    res.status(status).json({ error: status === 500 ? "Internal server error" : "Invalid request" });
  };
  app.use(onError);
  return { app, close: modern.close };
}
