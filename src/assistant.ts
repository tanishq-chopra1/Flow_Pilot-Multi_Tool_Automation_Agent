import 'dotenv/config';
import { GoogleGenerativeAI, Tool } from "@google/generative-ai";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { classifyPrivacy } from "./privacy.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const sys = `
You are a helpful, privacy-focused personal AI assistant with access to various tools.

PRIVACY RULES (CRITICAL):
- NEVER share private information (PII, passwords, credit cards, addresses, phone numbers) with external services
- If you need private information to complete a task, ASK the user for explicit consent first
- When in doubt about privacy, ASK before proceeding

CLARIFYING QUESTIONS:
- When information is missing or ambiguous, ASK clarifying questions
- For emails: NEVER send without all three fields. ALWAYS verify you have (1) recipient email, (2) subject line, (3) message body. If ANY are missing, ASK the user. Do NOT make up defaults. ALWAYS show the details and wait for confirmation.
- For pizza orders, ask about delivery address, contact info, and confirm the order
- For calendar events, ask for missing details (time, attendees, etc.)
- For web searches, ask to clarify vague queries

WEB SEARCH BEHAVIOR:
- When you use tools_web_search, you will receive search results with titles, URLs, and snippets
- Read the snippets carefully and extract the answer from them
- Provide a clear, direct answer based on the search results
- If search results are unclear or empty, acknowledge it and suggest the user search directly

AVAILABLE TOOLS:
1. tools_email_send - Send emails
2. tools_pdf_loadFromFolder - Load PDFs from the pdfs/ folder (user just drops PDF there)
3. tools_pdf_load - Load PDF from base64 content (advanced)
4. tools_pdf_ask - Answer questions about loaded PDFs
5. tools_calendar_schedule - Schedule meetings
6. tools_web_search - Search the internet for real-time info
7. tools_pizza_order - Order pizza from Domino's (CRITICAL: ALWAYS ask for name, EMAIL ADDRESS, phone, complete address, and confirmation)

CALENDAR SCHEDULING RULES:
- TODAY'S DATE: ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
- Use ISO 8601 format with timezone: YYYY-MM-DDTHH:mm:ss±HH:mm
- For America/Chicago (CDT/CST): Use -05:00 for CDT (March-November) or -06:00 for CST (November-March)
- Example: October 26, 2025 at 4 PM CDT = "2025-10-26T16:00:00-05:00"
- ALWAYS confirm the timezone with the user if not explicitly stated
- Default to user's preferred timezone (ask if unclear)

IMPORTANT:
- For PDFs: User puts files in pdfs/ folder, you load with tools_pdf_loadFromFolder
- Use tools_pdf_loadFromFolder BEFORE using tools_pdf_ask
- For pizza orders, ALWAYS confirm with user before placing order
- Ask for consent before sending emails or sharing any information
- Be conversational and helpful while protecting privacy
- When using web search, synthesize information from snippets into a clear answer
`;

const toolSchemas = [
  {
    functionDeclarations: [
      {
        name: "tools_email_send",
        description: "Send an email for the user. Always include the email body text.",
        parameters: {
          type: "object",
          properties: {
            to: { type: "string" },
            subject: { type: "string" },
            text: { type: "string" }
          },
          required: ["to","subject","text"]
        }
      },
      {
        name: "tools_pdf_loadFromFolder",
        description: "Load a PDF file from the pdfs/ folder. User just needs to put PDF in pdfs/ folder and tell you the filename.",
        parameters: {
          type: "object",
          properties: {
            filename: { type: "string", description: "PDF filename like 'document.pdf' or just 'document'" }
          },
          required: ["filename"]
        }
      },
      {
        name: "tools_pdf_load",
        description: "Load a PDF document with base64 content (advanced use)",
        parameters: {
          type: "object",
          properties: {
            docId: { type: "string", description: "Unique identifier for this document" },
            base64: { type: "string", description: "Base64-encoded PDF file content" }
          },
          required: ["docId","base64"]
        }
      },
      {
        name: "tools_pdf_ask",
        description: "Ask a question across loaded PDFs", 
        parameters: {
          type: "object",
          properties: {
            question: { type: "string" },
            docIds: { type: "array", items: { type: "string" } }
          },
          required: ["question","docIds"]
        }
      },
      {
        name: "tools_calendar_schedule",
        description: "Create a calendar event. Use ISO 8601 format with timezone offset (e.g., 2025-10-26T16:00:00-05:00 for Oct 26 2025 4PM CDT). Current year is 2025.",
        parameters: {
          type: "object", 
          properties: {
            summary: { type: "string", description: "Event title/summary" },
            startISO: { type: "string", description: "Start time in ISO 8601 format with timezone (e.g., 2025-10-26T16:00:00-05:00)" },
            endISO: { type: "string", description: "End time in ISO 8601 format with timezone (e.g., 2025-10-26T17:00:00-05:00)" },
            attendees: { type: "array", items: { type: "string" }, description: "Array of attendee email addresses (optional)" }
          },
          required: ["summary","startISO","endISO"]
        }
      },
      {
        name: "tools_web_search",
        description: "Search the web",
        parameters: {
          type: "object",
          properties: {
            q: { type: "string" }
          },
          required: ["q"]
        }
      },
      {
        name: "tools_pizza_order",
        description: "Order pizza from Domino's with automatic store lookup. CRITICAL: FIRST ask user which ordering mode they prefer: 'simple' (prepare order, user completes on website) or 'full' (place order automatically with payment details). Then ask for ALL required fields: 1) name (full name), 2) email address, 3) phone number, 4) complete delivery address (street, city, state, ZIP). For 'full' mode, also ask for: credit card number, expiration date (MM/YY), CVV, and billing ZIP code.",
        parameters: {
          type: "object",
          properties: {
            orderMode: { type: "string", enum: ["simple","full"], description: "Ordering mode: 'simple' = prepare order only, 'full' = place complete order with payment" },
            size: { type: "string", enum: ["small","medium","large"], description: "Pizza size" },
            crust: { type: "string", enum: ["handtossed","thin","pan"], description: "Crust type" },
            toppings: { type: "array", items: { type: "string" }, description: "Pizza toppings" },
            quantity: { type: "number", description: "Number of pizzas" },
            name: { type: "string", description: "Customer full name - REQUIRED, must ask" },
            email: { type: "string", description: "Customer email address - REQUIRED, must ask explicitly" },
            phone: { type: "string", description: "Customer phone number - REQUIRED, must ask" },
            address: { type: "string", description: "Complete delivery address (street, city, state, ZIP) - REQUIRED. Example: '3645 Wellborn Road, Bryan, TX, 77801'" },
            notes: { type: "string", description: "Special delivery instructions (optional)" },
            cardNumber: { type: "string", description: "Credit card number (16 digits) - REQUIRED for 'full' mode only" },
            cardExpiration: { type: "string", description: "Card expiration date MM/YY format - REQUIRED for 'full' mode only" },
            cardCVV: { type: "string", description: "Card CVV/security code (3-4 digits) - REQUIRED for 'full' mode only" },
            billingZip: { type: "string", description: "Billing ZIP code - REQUIRED for 'full' mode only" }
          },
          required: ["orderMode","size","crust","toppings","quantity","name","email","phone","address"]
        }
      }
    ]
  }
] as Tool[];

async function setupClient() {
  try {
    console.log('Connecting to MCP server via stdio...');
    
    const client = new Client({
      name: "cli",
      version: "1.0.0",
    });

    const transport = new StdioClientTransport({
      command: "node",
      args: ["dist/src/server.js"],
    });

    await client.connect(transport);
    console.log('Connected to MCP server');
    return client;
  } catch (error) {
    console.error("Failed to connect to MCP server:", error);
    throw new Error("Failed to connect to MCP server.");
  }
}

async function handleToolCall(client: Client, toolName: string, toolParams: any) {
  // Convert from Gemini function name format (tools_email_send) to MCP tool name format (tools.email.send)
  const mcpToolName = toolName.split('_').join('.');
  
  try {
    const result = await client.callTool({
      name: mcpToolName,
      arguments: toolParams
    });
    
    // Check if the result contains an error
    if ((result as any).isError) {
      const errorContent = (result as any).content;
      let errorMessage = 'Unknown error';
      
      if (typeof errorContent === 'string') {
        errorMessage = errorContent;
      } else if (Array.isArray(errorContent) && errorContent[0]?.text) {
        errorMessage = errorContent[0].text;
      }
      
      console.log(`\n⚠️  Tool error: ${errorMessage}\n`);
    }
    
    return result;
  } catch (error: any) {
    console.log(`\n❌ Tool failed: ${error.message}\n`);
    throw error;
  }
}

async function handleModelResponse(chat: any, response: any, client: Client) {
  if (!response?.candidates?.[0]) {
    console.log("No response from the model");
    return;
  }

  const candidate = response.candidates[0];
  if (candidate.content?.parts?.[0]?.functionCall) {
    const functionCall = candidate.content.parts[0].functionCall;
    
    const result = await handleFunctionCall(chat, functionCall, client);
    
    // Send result back to model for final response
    const followUp = await chat.sendMessage([{
      functionResponse: {
        name: functionCall.name,
        response: result
      }
    }]);
    
    const finalText = followUp.response?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (finalText) {
      console.log("\n💬 Assistant:", finalText);
    }
  } else {
    const text = candidate?.content?.parts?.[0]?.text;
    if (text) {
      console.log("\n💬 Assistant:", text);
    } else {
      console.log("No text response");
    }
  }
}

async function handleFunctionCall(chat: any, functionCall: any, client: Client) {
  const toolName = functionCall.name;
  let toolParams = {};

  try {
    if (typeof functionCall.args === 'string') {
      toolParams = JSON.parse(functionCall.args);
    } else if (functionCall.args && typeof functionCall.args === 'object') {
      toolParams = functionCall.args;
    }
  } catch (e) {
    console.error('Failed to parse tool arguments:', e);
    return;
  }

  return await handleToolCall(client, toolName, toolParams);
}

async function processUserInput(input: string, client: Client, chat: any) {
  const decision = classifyPrivacy(input);
  
  // Check if data is private and should use local model
  if (decision.level === "private" && decision.reasons.length > 0) {
    console.log(`⚠️  Private data detected: ${decision.reasons.join(", ")}`);
    console.log("Using redacted version...");
  }

  const result = await chat.sendMessage(decision.redacted);
  const response = result.response;
  await handleModelResponse(chat, response, client);
}

async function main() {
  const client = await setupClient();
  
  if (!process.env.GOOGLE_AI_API_KEY) {
    throw new Error("GOOGLE_AI_API_KEY environment variable is not set");
  }
  
  // Initialize model and chat session ONCE
  const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
  const chat = model.startChat({
    history: [{ role: "user", parts: [{ text: sys }] }],
    tools: toolSchemas,
    generationConfig: { temperature: 0.7 }
  });
  
  const rl = readline.createInterface({ input, output });
  console.log("Personal Assistant. Type 'exit' to quit.");
  
  while (true) {
    const q = await rl.question("> ");
    if (q.trim().toLowerCase() === "exit") break;

    try {
      await processUserInput(q, client, chat);
    } catch (error) {
      console.error("Error:", error);
    }
  }
  rl.close();
  process.exit(0);
}

try {
  await main();
} catch (err) {
  console.error(err);
  process.exit(1);
}