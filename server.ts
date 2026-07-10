/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// Initialize Express
const app = express();
const PORT = 3000;

// Increase request payload size limit to handle base64 image uploads
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Initialize Google GenAI client (server-side only)
const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: apiKey,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// API Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

/**
 * API to parse receipt images using gemini-3.1-pro-preview (with fallback to gemini-3.5-flash)
 */
app.post("/api/receipt/parse", async (req, res) => {
  try {
    const { image, mimeType } = req.body;

    if (!image || !mimeType) {
      return res.status(400).json({ error: "Missing image base64 or mimeType." });
    }

    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured. Please add it to your secrets.",
      });
    }

    // Convert base64 to parts format for Gemini SDK
    const imagePart = {
      inlineData: {
        data: image,
        mimeType: mimeType,
      },
    };

    const promptText = `Analyze this receipt image. Extract all line items with their names, quantities, and prices. 
Also extract the tax, tip, discount, subtotal, and total amount.
Make sure the prices are numbers and quantities are integers (default to 1 if not readable).
Clean up item names to be concise and human-readable.`;

    // Prompt gemini-3.1-pro-preview for advanced vision extraction, fallback to gemini-3.5-flash if there's any issue
    let modelName = "gemini-3.1-pro-preview";
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: { parts: [imagePart, { text: promptText }] },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING, description: "Clean, concise name of the item." },
                    price: { type: Type.NUMBER, description: "The unit price or total price of this item." },
                    quantity: { type: Type.INTEGER, description: "Quantity of this item. Default is 1 if unspecified." }
                  },
                  required: ["name", "price"]
                }
              },
              tax: { type: Type.NUMBER, description: "Sales tax amount." },
              tip: { type: Type.NUMBER, description: "Service charge or tip amount." },
              discount: { type: Type.NUMBER, description: "Any coupons, discounts, or promotional deductions." },
              subtotal: { type: Type.NUMBER, description: "Subtotal amount before tax/tip." },
              total: { type: Type.NUMBER, description: "Grand total amount." }
            },
            required: ["items"]
          }
        }
      });

      const parsedData = JSON.parse(response.text?.trim() || "{}");
      return res.json({ modelUsed: modelName, ...parsedData });
    } catch (proError: any) {
      console.warn("Error using gemini-3.1-pro-preview, falling back to gemini-3.5-flash:", proError.message);
      
      // Fallback
      modelName = "gemini-3.5-flash";
      const response = await ai.models.generateContent({
        model: modelName,
        contents: { parts: [imagePart, { text: promptText }] },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    price: { type: Type.NUMBER },
                    quantity: { type: Type.INTEGER }
                  },
                  required: ["name", "price"]
                }
              },
              tax: { type: Type.NUMBER },
              tip: { type: Type.NUMBER },
              discount: { type: Type.NUMBER },
              subtotal: { type: Type.NUMBER },
              total: { type: Type.NUMBER }
            },
            required: ["items"]
          }
        }
      });

      const parsedData = JSON.parse(response.text?.trim() || "{}");
      return res.json({ modelUsed: modelName, ...parsedData });
    }
  } catch (error: any) {
    console.error("Receipt parsing failed:", error);
    return res.status(500).json({ error: error.message || "Failed to parse receipt" });
  }
});

/**
 * Smart Chat interface to process split commands
 */
app.post("/api/chat/message", async (req, res) => {
  try {
    const { message, history, receiptState } = req.body;

    if (!message || !receiptState) {
      return res.status(400).json({ error: "Missing message or receiptState." });
    }

    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured. Please add it to your secrets.",
      });
    }

    // Build conversation context
    const currentPeople = receiptState.people || [];
    const currentItems = receiptState.items || [];
    const currentTax = receiptState.tax || 0;
    const currentTip = receiptState.tip || 0;

    const formattedItems = currentItems.map((item: any) => 
      `- ID: "${item.id}", Name: "${item.name}", Price: $${item.price.toFixed(2)}, Qty: ${item.quantity}, Current Assignees: [${item.assignedTo.join(", ")}]`
    ).join("\n");

    const systemPrompt = `You are an elite, super-smart receipt splitting assistant. 
Your goal is to parse user messages in natural language and apply corresponding updates to split the bill fairly.

Current People List: [${currentPeople.join(", ")}]
Current Items List:
${formattedItems}
Current Tax: $${currentTax.toFixed(2)}
Current Tip: $${currentTip.toFixed(2)}

The user says: "${message}"

INSTRUCTIONS:
1. Parse the user's statement for instructions on WHO shared or ate WHAT.
   - Example: "Sarah had the burger" -> Assign "burger" strictly to ["Sarah"].
   - Example: "Sarah and Sue shared the pizza" -> Assign "pizza" to ["Sarah", "Sue"].
   - Example: "Everyone split the nachos" -> Assign "nachos" to the full list of people.
   - Example: "Dhruv had nachos" -> If "Dhruv" is not in the people list, ADD "Dhruv" to the list of people first, then assign "nachos" to him.
   - Example: "remove Sarah from the drinks" -> Remove "Sarah" from the assignees list of "drinks".
   - Example: "Clear all" -> Clear all assignments.
   - Example: "change tip to 15 dollars" or "tip is 18%" -> Update the tip value if requested.
2. In the "assignments" array of your response, specify only the items being changed. For each changed item, specify its exact "itemId" and the full array of "assignedTo" people (overwriting their previous assignments). If an item was not requested to change, DO NOT include it in the assignments array.
3. If a person mentioned is not in the "Current People List", make sure to add them to the "people" array of your response (along with all existing people). If no people are added/removed, return the full list of existing people in the "people" array.
4. Provide a friendly, brief, human-like response in "reply" describing the actions you took and summarizing what each person owes. Calculate individual shares of subtotal, tax, and tip:
   - For an item of price P shared by N people, each person's subtotal share is P / N.
   - Tax and tip should be distributed proportionally based on each person's subtotal share relative to the total assigned subtotal.
   - Keep your text explanation conversational, warm, and professional! Avoid technical jargon like "array" or "ID". Use bullet points or bold text to list what you did.
`;

    // Prepare history parts
    const chatParts: any[] = [];
    
    // Add a few historical messages if they exist for context
    const recentHistory = (history || []).slice(-8);
    for (const h of recentHistory) {
      chatParts.push({
        text: `${h.sender === 'user' ? 'User' : 'Assistant'}: ${h.text}`
      });
    }
    
    // Add current context and instruction as the final turn
    chatParts.push({ text: systemPrompt });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: { parts: chatParts },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { 
              type: Type.STRING, 
              description: "A friendly, conversational assistant reply explaining what was changed and who owes what. Mention individual shares in a readable way." 
            },
            people: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "The complete, updated array of all people involved (including existing and any newly introduced people)."
            },
            assignments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  itemId: { type: Type.STRING, description: "The exact ID of the item being updated." },
                  assignedTo: { 
                    type: Type.ARRAY, 
                    items: { type: Type.STRING }, 
                    description: "The complete list of people assigned to this item. This will overwrite the existing list. Send an empty array to unassign everyone." 
                  }
                },
                required: ["itemId", "assignedTo"]
              },
              description: "List of item assignments that need to be updated. Only include items that are modified by this message."
            },
            tax: { type: Type.NUMBER, description: "Updated total tax amount, if requested to be updated." },
            tip: { type: Type.NUMBER, description: "Updated total tip amount, if requested to be updated." }
          },
          required: ["reply"]
        }
      }
    });

    const parsedResult = JSON.parse(response.text?.trim() || "{}");
    return res.json(parsedResult);
  } catch (error: any) {
    console.error("Chat error:", error);
    return res.status(500).json({ error: error.message || "Failed to process message" });
  }
});

// Setup Vite Dev Server / Static Assets Ingress
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
