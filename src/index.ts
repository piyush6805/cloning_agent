#!/usr/bin/env node
import "dotenv/config";
import { Command } from "commander";
import { runChat } from "./cli/chat.js";
import { logger } from "./utils/logger.js";
import { scrapeTool } from "./tools/scrape.js";

const program = new Command();

program
  .name("agent")
  .description("Production-grade AI agent CLI powered by AI Credits")
  .version("1.0.0");

program
  .command("chat")
  .description("Start an interactive chat session with the AI agent")
  .option(
    "-i, --max-iterations <number>",
    "Maximum agent loop iterations per message",
    (v) => parseInt(v, 10),
    10
  )
  .action(async (options: { maxIterations: number }) => {
    await runChat({ maxIterations: options.maxIterations });
  });

program
  .command("clone")
  .description("Render a public URL and save an exact DOM-based clone to output/index.html")
  .argument("<url>", "URL to clone")
  .option("-m, --max-chars <number>", "Maximum extracted text characters in the scrape summary", (v) => parseInt(v, 10), 4000)
  .option("--no-save-clone", "Only scrape artifacts; do not write output/index.html")
  .action(async (url: string, options: { maxChars: number; saveClone: boolean }) => {
    const result = await scrapeTool.execute({
      url,
      maxChars: options.maxChars,
      saveClone: options.saveClone,
    });

    if (!result.success) {
      throw new Error(result.error ?? "Clone failed");
    }

    const parsed = result.result ? JSON.parse(result.result) : {};
    const artifacts = parsed.artifacts ?? {};
    logger.success(`Scraped ${parsed.url ?? url}`);
    if (artifacts.cloneHtmlPath) logger.success(`Clone saved: ${artifacts.cloneHtmlPath}`);
    if (artifacts.viewportScreenshotPath) {
      logger.info(`Screenshot: ${artifacts.viewportScreenshotPath}`);
    }
  });

// If no subcommand was provided, default to starting the chat.
async function main() {
  try {
    // If only `node script` was invoked with no additional args, start chat.
    if (process.argv.length <= 2) {
      await runChat();
      return;
    }

    await program.parseAsync(process.argv);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error(message);
    process.exit(1);
  }
}

void main();
