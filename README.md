# AI Agent CLI

A conversational CLI agent that runs in the terminal, accepts natural language instructions, reasons step by step, calls tools, and produces real output files.

This project was built for the assignment requirement: create a Cursor/Windsurf-style CLI agent that can clone the Scaler Academy website into a browser-openable webpage.

## Problem Statement

Build a conversational CLI agent where the user can chat directly in the terminal.

The agent must be able to take a user's instruction and clone the Scaler Academy website by generating a working webpage using HTML, CSS, and JavaScript. The output should include:

- Header
- Hero section
- Footer
- A final `.html` file that opens in a browser
- Visual resemblance to the Scaler website
- A looping agent workflow, not a single one-shot response

## What This Project Does

- Starts an interactive terminal chat using `npm start chat`
- Sends the user's natural language instruction to an AI Credits-powered agent
- Forces the model to respond with structured JSON actions
- Executes tools such as scraping, writing files, generating HTML/CSS/JS, and listing files
- Feeds tool results back into the model as observations
- Repeats the loop until the task is complete
- Saves the final website output in `output/index.html`

For Scaler cloning, the strongest path is the `scrape` tool. It renders the live Scaler website with Puppeteer, captures the rendered DOM, removes runtime scripts that break local preview, rewrites assets to absolute URLs, and saves a static browser-safe clone.

## How The Agent Loop Works

The user types a prompt:

```text
Copy https://www.scaler.com exactly
```

The agent responds with a JSON action:

```json
{
  "thought": "I need to inspect and render the target website first.",
  "action": "scrape",
  "args": {
    "url": "https://www.scaler.com",
    "saveClone": true
  }
}
```

The CLI executes the selected tool, receives an observation, and sends that observation back to the model. The model can then choose another action or finish.

Flow:

```text
User prompt
-> LLM plans a JSON action
-> CLI executes a registered tool
-> Tool returns an observation
-> Observation goes back to the LLM
-> Agent continues until finish
```

This loop is implemented in:

```text
src/agent/loop.ts
```

## Main Commands

Install dependencies:

```bash
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

Create your environment file and add your API key (preferred variable shown):

```bash
cp .env.example .env
```

Then set your key in `.env`:

```env
AICREDITS_API_KEY=your_key_here
```

Build the project:

```bash
npm run build
```

Start the conversational CLI:

```bash
npm start chat
```

Clone Scaler directly:

```bash
npm start -- clone https://www.scaler.com
```

The generated output is saved to:

```text
output/index.html
```

Scrape artifacts are saved to:

```text
output/.artifacts/
```

## Example Chat Prompts

```text
Build a landing page for a coding education platform
Copy https://www.scaler.com exactly
Clone the Scaler Academy website
List the files in the output directory
Create a dark-themed portfolio page
```

## Tools

| Tool | Purpose |
|---|---|
| `scrape` | Renders a public URL with Puppeteer, extracts page data, screenshots, DOM, style tokens, and can save a static clone |
| `generateHTML` | Generates a semantic HTML page |
| `generateCSS` | Generates responsive CSS |
| `generateJS` | Generates JavaScript behavior |
| `writeFile` | Writes content to disk |
| `readFile` | Reads files from disk |
| `editFile` | Edits existing files |
| `listFiles` | Lists files in a directory |
| `runCommand` | Runs shell commands |

## Scaler Clone Behavior

When cloning `https://www.scaler.com`, the scraper:

1. Opens the site in Chromium using Puppeteer.
2. Waits for the page to load.
3. Scrolls the page so lazy-loaded sections and images render.
4. Captures screenshots and DOM artifacts.
5. Saves a static clone to `output/index.html`.
6. Removes source-site JavaScript so the Next.js router cannot crash local preview.
7. Rewrites image, font, CSS, and link assets to absolute URLs.

This is why the output can be opened locally in a browser without redirecting back to Scaler or showing a Next.js error screen.

## Output Files

Typical output:

```text
output/
  index.html
  script.js
  styles.css
  .artifacts/
    scrape-<timestamp>/
      full-page.png
      viewport.png
      dom.html
      style-tokens.json
      section-map.json
```

For exact URL clone mode, `output/index.html` is the main final deliverable.

## Project Structure

```text
src/
  index.ts              CLI entry point
  cli/
    chat.ts             Interactive terminal chat
  agent/
    loop.ts             Main agent loop
    memory.ts           Conversation memory
    planner.ts          Legacy planner parser
  services/
    aicredits.ts        AI Credits API client
  tools/
    registry.ts         Tool registration and execution
    scrape.ts           Puppeteer scrape/static clone tool
    generateHTML.ts     HTML generator
    generateCSS.ts      CSS generator
    generateJS.ts       JS generator
    writeFile.ts        File writer
    readFile.ts         File reader
    editFile.ts         File editor
    listFiles.ts        Directory listing
    runCommand.ts       Shell command tool
  utils/
    imageProcessor.ts   Screenshot/image analysis helpers
    logger.ts           CLI logging
    parser.ts           Parsing utilities
```

## Environment Variables

```env
AICREDITS_API_KEY=your_key_here
AICREDITS_BASE_URL=https://api.aicredits.in/v1
AICREDITS_MODEL=gpt-4.1-mini
AGENT_MAX_ITERATIONS=10
AGENT_TEMPERATURE=0.7
OUTPUT_DIR=./output
LOG_LEVEL=info
```

## Development

Run from TypeScript source:

```bash
npm run dev
```

Type-check:

```bash
npm run typecheck
```

Build:

```bash
npm run build
```

Clean build output:

```bash
npm run clean
```

## Notes

- Chat mode demonstrates the required looping agent behavior.
- Direct clone mode is provided for reliable Scaler cloning without spending an LLM call.
- The static clone prioritizes visual accuracy and local browser stability.
- Some interactive behavior from the original site is intentionally disabled because source-site runtime scripts can break when served locally.
