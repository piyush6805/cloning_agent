import * as readline from "node:readline/promises";
import { existsSync } from "node:fs";
import { stdin as input, stdout as output } from "node:process";
import chalk from "chalk";
import ora from "ora";
import { AgentLoop, type AgentLoopOptions } from "../agent/loop.js";
import { GroqService } from "../services/aicredits.js";
import { registry } from "../tools/registry.js";

import { writeFileTool } from "../tools/writeFile.js";
import { generateHTMLTool } from "../tools/generateHTML.js";
import { generateCSSTool } from "../tools/generateCSS.js";
import { generateJSTool } from "../tools/generateJS.js";
import { readFileTool } from "../tools/readFile.js";
import { listFilesTool } from "../tools/listFiles.js";
import { editFileTool } from "../tools/editFile.js";
import { runCommandTool } from "../tools/runCommand.js";
import { scrapeTool } from "../tools/scrape.js";

registry
  .register(writeFileTool)
  .register(generateHTMLTool)
  .register(generateCSSTool)
  .register(generateJSTool)
  .register(readFileTool)
  .register(listFilesTool)
  .register(editFileTool)
  .register(runCommandTool);

// Register new scrape tool
registry.register(scrapeTool);

export interface ChatCommandOptions {
  maxIterations?: number | undefined;
}

const IMAGE_PATH_RE = /(?:^|\s)(\.{0,2}\/\S+\.(?:png|jpe?g|gif|webp|bmp))(?:\s|$)/i;

function extractImagePath(raw: string): { userInput: string; imagePath?: string } {
  const match = IMAGE_PATH_RE.exec(raw);
  if (!match?.[1]) return { userInput: raw };
  const imagePath = match[1].trim();
  const userInput = raw.replace(match[1], "").trim();
  return { userInput, imagePath };
}

function printBanner(): void {
  console.log(chalk.cyan("┌─────────────────────────────────┐"));
  console.log(chalk.cyan("│") + chalk.bold.white("        Something something            ") + chalk.cyan("│"));
  console.log(chalk.cyan("└─────────────────────────────────┘"));
  console.log(chalk.dim('  "exit" to quit  •  "clear" to clear screen\n'));
}

export async function runChat(options: ChatCommandOptions = {}): Promise<void> {
  const groq = GroqService.fromEnv();

  const loopOptions: AgentLoopOptions = {
    ...(options.maxIterations !== undefined ? { maxIterations: options.maxIterations } : {}),
  };

  const agent = new AgentLoop(groq, registry, loopOptions);
  const rl = readline.createInterface({ input, output });

  // Wrap registry.execute to confirm risky actions with the user.
  // Risky tools require an explicit prompt before execution.
  const originalExecute = (registry as any).execute.bind(registry);
  const RISKY_TOOLS = ["scrape", "runCommand", "writeFile", "editFile"];
  (registry as any).execute = async (name: string, input: Record<string, unknown>) => {
    if (RISKY_TOOLS.includes(name)) {
      console.log(chalk.yellow(`\nRisky action requested: ${name}`));
      console.log(chalk.yellow(`Arguments: ${JSON.stringify(input)}`));

      // Use a temporary readline interface for the prompt to avoid interfering
      // with the main chat prompt if there are nested question calls.
      const promptRl = readline.createInterface({ input: process.stdin, output: process.stdout });
      try {
        const answer = await promptRl.question(chalk.yellow("Do you want to proceed? (y/N) "));
        if (!/^(y|yes)$/i.test(String(answer).trim())) {
          console.log(chalk.red("Action cancelled by user."));
          return { success: false, error: "User declined to proceed." };
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.log(chalk.red(`Prompt failed: ${message}`));
        return { success: false, error: `Prompt failed: ${message}` };
      } finally {
        try {
          promptRl.close();
        } catch {
          // ignore
        }
      }
    }
    return originalExecute(name, input);
  };

  console.clear();
  printBanner();

  try {
    while (true) {
      const userInput = await rl.question(chalk.green.bold("You > "));
      const trimmed = userInput.trim();

      if (!trimmed) continue;

      if (trimmed.toLowerCase() === "exit") break;

      if (trimmed.toLowerCase() === "clear") {
        console.clear();
        printBanner();
        continue;
      }

      if (trimmed.toLowerCase() === "help") {
        console.log(chalk.cyan("\nInteractive help:"));
        console.log(chalk.dim("  Commands:"));
        console.log(chalk.dim("    help — show this help"));
        console.log(chalk.dim("    exit — quit"));
        console.log(chalk.dim("    clear — clear screen"));
        console.log(chalk.dim("\n  Tools (registered):"));
        for (const t of registry.describe()) {
          console.log(chalk.dim(`    - ${t.name}: ${t.description}`));
        }
        console.log(chalk.dim("\n  Scrape tool options: url (required), selector, textOnly (boolean), maxChars (number)"));
        console.log(chalk.dim("  Scrape now uses Puppeteer and saves artifacts under output/.artifacts/scrape-<timestamp>/"));
        console.log(chalk.dim("  Artifacts: full-page screenshot, viewport screenshot, dom.html, style-tokens.json, section-map.json"));
        process.stdout.write("\n");
        continue;
      }

      const { userInput: prompt, imagePath } = extractImagePath(trimmed);

      if (imagePath && !existsSync(imagePath)) {
        console.log(chalk.red(`  Image not found: ${imagePath}`));
        process.stdout.write("\n");
        continue;
      }

      const spinner = ora({ text: chalk.dim("Thinking…"), color: "cyan" }).start();

      try {
        spinner.stop();
        process.stdout.write("\n");
        const result = await agent.runAgent(prompt, imagePath);
        console.log(chalk.dim(`  [${result.iterations} iteration(s)]`));
        process.stdout.write("\n");
      } catch (err) {
        spinner.fail(chalk.red("Agent error"));
        const message = err instanceof Error ? err.message : String(err);
        console.log(chalk.red(`  ${message}`));
        process.stdout.write("\n");
      }
    }
  } finally {
    rl.close();
    console.log(chalk.dim("\nGoodbye.\n"));
  }
}
