import { McpServer } from '@modelcontextprotocol/server';
import { runTool, TOOLS, type ToolContext } from '@zero-budget/core';
import { z } from 'zod';

export const SERVER_NAME = 'zero-budget';
export const SERVER_VERSION = '1.0.0';

/** Uniform, typed envelope for every tool response. */
export const ToolEnvelope = z.object({
  ok: z.boolean(),
  tool: z.string(),
  result: z.unknown().optional(),
  error: z.string().optional(),
});

const INSTRUCTIONS = [
  'ZeroBudget tools are deterministic and offline: they never create accounts, buy anything, or change billing.',
  'Catalog data (search_providers, get_provider_details) is a lead with a verification date, not live truth — re-check official pages before presenting a price as current.',
  'Unknown values come back as null and must be reported as unknown, never as zero.',
].join(' ');

export function createServer(ctx: ToolContext): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { capabilities: { tools: {} }, instructions: INSTRUCTIONS },
  );
  for (const tool of TOOLS) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema as z.ZodObject,
        outputSchema: ToolEnvelope,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: tool.name === 'validate_evidence' && Boolean(ctx.checkUrl),
        },
      },
      async (input: unknown) => {
        const result = await runTool(tool.name, input, ctx);
        return {
          structuredContent: result,
          content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
          ...(result.ok ? {} : { isError: true }),
        };
      },
    );
  }
  return server;
}
