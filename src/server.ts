import "dotenv/config";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { sendEmail } from "./providers/emailGmail.js";
import { ingestPDF, askPDF } from "./providers/pdfQa.js";
import { createCalendarEvent } from "./providers/calendarGoogle.js";
import { searchWeb } from "./providers/webSearch.js";
import { placePizzaOrder } from "./providers/pizzaDominos.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PDF_FOLDER = path.join(__dirname, '..', '..', 'pdfs');

// Create server
const server = new Server(
  {
    name: "mcp-ai-assistant",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "tools.email.send",
        description: "Send an email",
        inputSchema: {
          type: "object",
          properties: {
            to: { type: "string", description: "Recipient email address" },
            subject: { type: "string", description: "Email subject" },
            text: { type: "string", description: "Email body (plain text)" },
            html: { type: "string", description: "Email body (HTML)" },
          },
          required: ["to", "subject"],
        },
      },
      {
        name: "tools.pdf.loadFromFolder",
        description: "Load a PDF from the pdfs/ folder by filename",
        inputSchema: {
          type: "object",
          properties: {
            filename: { type: "string", description: "PDF filename (e.g., 'report.pdf' or just 'report')" },
          },
          required: ["filename"],
        },
      },
      {
        name: "tools.pdf.load",
        description: "Load a PDF document for later querying",
        inputSchema: {
          type: "object",
          properties: {
            docId: { type: "string", description: "Unique document identifier" },
            base64: { type: "string", description: "Base64-encoded PDF content" },
          },
          required: ["docId", "base64"],
        },
      },
      {
        name: "tools.pdf.ask",
        description: "Ask questions about previously loaded PDF documents",
        inputSchema: {
          type: "object",
          properties: {
            question: { type: "string", description: "Question to ask" },
            docIds: {
              type: "array",
              items: { type: "string" },
              description: "Document IDs to query",
            },
          },
          required: ["question", "docIds"],
        },
      },
      {
        name: "tools.calendar.schedule",
        description: "Schedule a calendar event",
        inputSchema: {
          type: "object",
          properties: {
            summary: { type: "string", description: "Event title" },
            description: { type: "string", description: "Event description" },
            startISO: { type: "string", description: "Start time (ISO 8601)" },
            endISO: { type: "string", description: "End time (ISO 8601)" },
            attendees: {
              type: "array",
              items: { type: "string" },
              description: "Attendee email addresses",
            },
          },
          required: ["summary", "startISO", "endISO"],
        },
      },
      {
        name: "tools.web.search",
        description: "Search the web for information",
        inputSchema: {
          type: "object",
          properties: {
            q: { type: "string", description: "Search query" },
          },
          required: ["q"],
        },
      },
      {
        name: "tools.pizza.order",
        description: "Order pizza from Domino's. Two modes: 'simple' (prepare order, user completes on website) or 'full' (place complete order with payment). IMPORTANT: You MUST collect ALL of these from the user: 1) orderMode preference, 2) name, 3) email address, 4) phone number, 5) full delivery address (street, city, state, ZIP). For 'full' mode, also collect credit card details.",
        inputSchema: {
          type: "object",
          properties: {
            orderMode: {
              type: "string",
              enum: ["simple", "full"],
              description: "Order mode: 'simple' = prepare order only, 'full' = place complete order with payment",
            },
            size: {
              type: "string",
              enum: ["small", "medium", "large"],
              description: "Pizza size",
            },
            crust: {
              type: "string",
              enum: ["handtossed", "thin", "pan"],
              description: "Crust type",
            },
            toppings: {
              type: "array",
              items: { type: "string" },
              description: "Pizza toppings",
            },
            quantity: { type: "number", description: "Number of pizzas" },
            name: { type: "string", description: "Customer full name - REQUIRED" },
            email: { type: "string", description: "Customer email address - REQUIRED" },
            phone: { type: "string", description: "Customer phone number - REQUIRED" },
            address: { type: "string", description: "Complete delivery address with street, city, state, ZIP - REQUIRED" },
            notes: { type: "string", description: "Special delivery instructions (optional)" },
            cardNumber: { type: "string", description: "Credit card number (16 digits) - REQUIRED for 'full' mode" },
            cardExpiration: { type: "string", description: "Card expiration MM/YY - REQUIRED for 'full' mode" },
            cardCVV: { type: "string", description: "Card CVV (3-4 digits) - REQUIRED for 'full' mode" },
            billingZip: { type: "string", description: "Billing ZIP code - REQUIRED for 'full' mode" },
          },
          required: ["orderMode", "size", "crust", "toppings", "quantity", "name", "email", "phone", "address"],
        },
      },
    ],
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    let result;

    switch (name) {
      case "tools.email.send":
        result = await sendEmail(args as any);
        break;

      case "tools.pdf.loadFromFolder": {
        let filename = (args as any).filename;
        if (!filename.endsWith('.pdf')) {
          filename += '.pdf';
        }
        const pdfPath = path.join(PDF_FOLDER, filename);
        
        if (!fs.existsSync(pdfPath)) {
          throw new Error(`PDF not found: ${filename}. Place PDF files in the pdfs/ folder.`);
        }
        
        const pdfBuffer = fs.readFileSync(pdfPath);
        const docId = path.basename(filename, '.pdf');
        const ingested = await ingestPDF(docId, pdfBuffer);
        result = {
          ...ingested,
          message: `Loaded ${filename} with ID "${docId}". You can now ask questions about it.`
        };
        break;
      }

      case "tools.pdf.load": {
        const buf = Buffer.from((args as any).base64, "base64");
        result = await ingestPDF((args as any).docId, buf);
        break;
      }

      case "tools.pdf.ask":
        result = await askPDF((args as any).question, (args as any).docIds);
        break;

      case "tools.calendar.schedule":
        result = await createCalendarEvent(args as any);
        break;

      case "tools.web.search": {
        const searchResults = await searchWeb((args as any).q);
        result = { results: searchResults };
        break;
      }

      case "tools.pizza.order":
        result = await placePizzaOrder(args as any);
        break;

      default:
        throw new Error(`Unknown tool: ${name}`);
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
      isError: true,
    };
  }
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MCP AI Assistant server running on stdio");
}

try {
  await main();
} catch (error) {
  console.error("Fatal error:", error);
  process.exit(1);
}
