/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Receipt, Sparkles, RefreshCw, Layers } from "lucide-react";
import ReceiptPane from "./components/ReceiptPane";
import ChatPane from "./components/ChatPane";
import SummaryPane from "./components/SummaryPane";
import { ChatMessage, ReceiptState, ReceiptItem } from "./types";

const INITIAL_STATE: ReceiptState = {
  items: [],
  tax: 0,
  tip: 0,
  discount: 0,
  currency: "$",
  people: [],
};

const getTimestamp = () => {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  sender: "assistant",
  text: `Hi, I'm your **Smart Bill Splitting Copilot!** 💸

To get started, drag and drop or upload a receipt photo on the left. I will automatically extract all the items, quantities, and prices for you.

Once the receipt is ready, you can type natural language split instructions into this chat, such as:
* **"Sarah had the Nachos"**
* **"Sarah and Sue shared the Pizza"**
* **"Dhruv is new and had the soda"**
* **"Clear all assignments"**
* **"Everyone split the chips"**

I will dynamically add new people and split items in real-time, distributing tax and tip proportionally! Give it a try.`,
  timestamp: getTimestamp(),
};

export default function App() {
  const [receiptState, setReceiptState] = useState<ReceiptState>(INITIAL_STATE);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [isParsing, setIsParsing] = useState(false);
  const [isSendingMessage, setIsSendingMessage] = useState(false);

  // Triggered when a user uploads a receipt image
  const handleUploadImage = async (base64: string, mimeType: string) => {
    setIsParsing(true);
    setMessages((prev) => [
      ...prev,
      {
        id: `sys_upload_${Date.now()}`,
        sender: "system",
        text: "Analyzing image... Calling Gemini pro-preview for precise receipt extraction.",
        timestamp: getTimestamp(),
      },
    ]);

    try {
      const response = await fetch("/api/receipt/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64, mimeType }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to parse receipt image.");
      }

      const data = await response.json();

      // Transform extracted items into our state structure
      const parsedItems: ReceiptItem[] = (data.items || []).map((item: any, index: number) => ({
        id: `extracted_${index}_${Date.now()}`,
        name: item.name || `Item ${index + 1}`,
        price: typeof item.price === "number" ? item.price : parseFloat(item.price) || 0,
        quantity: item.quantity ? parseInt(item.quantity, 10) : 1,
        assignedTo: [],
      }));

      const parsedTax = typeof data.tax === "number" ? data.tax : parseFloat(data.tax) || 0;
      const parsedTip = typeof data.tip === "number" ? data.tip : parseFloat(data.tip) || 0;
      const parsedDiscount = typeof data.discount === "number" ? data.discount : parseFloat(data.discount) || 0;

      setReceiptState({
        items: parsedItems,
        tax: parsedTax,
        tip: parsedTip,
        discount: parsedDiscount,
        currency: "$",
        people: [], // Clear people on fresh receipt upload
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `sys_success_${Date.now()}`,
          sender: "assistant",
          text: `🎉 **Receipt successfully parsed!** 
I extracted **${parsedItems.length} items** totaling **$${parsedItems.reduce((sum, item) => sum + item.price, 0).toFixed(2)}** (Tax: $${parsedTax.toFixed(2)}, Tip: $${parsedTip.toFixed(2)}).

**What to do next:**
1. Type a name to add someone under *"Who is splitting this bill?"* on the left, or let me add them automatically as you type!
2. Tell me who had what (e.g., *"Sarah had the ${parsedItems[0]?.name || "first item"}"*).`,
          timestamp: getTimestamp(),
        },
      ]);
    } catch (error: any) {
      console.error(error);
      setMessages((prev) => [
        ...prev,
        {
          id: `sys_error_${Date.now()}`,
          sender: "system",
          text: `⚠️ **Extraction Failed:** ${error.message || "An unexpected error occurred while parsing."}\n\nDon't worry! You can still click *"Create blank receipt template"* on the left and enter your items manually.`,
          timestamp: getTimestamp(),
        },
      ]);
    } finally {
      setIsParsing(false);
    }
  };

  // Triggered when sending a message in the Smart Copilot chat
  const handleSendMessage = async (text: string) => {
    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      sender: "user",
      text,
      timestamp: getTimestamp(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsSendingMessage(true);

    try {
      const response = await fetch("/api/chat/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: [...messages, userMsg],
          receiptState,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to process chat message.");
      }

      const data = await response.json();

      // Apply state updates returned by Gemini Copilot
      setReceiptState((prev) => {
        // 1. Update people list if returned
        let updatedPeople = prev.people;
        if (Array.isArray(data.people)) {
          updatedPeople = data.people;
        }

        // 2. Update item assignments if returned
        let updatedItems = prev.items;
        if (Array.isArray(data.assignments)) {
          updatedItems = prev.items.map((item) => {
            const update = data.assignments.find((a: any) => a.itemId === item.id);
            if (update) {
              return {
                ...item,
                assignedTo: update.assignedTo,
              };
            }
            return item;
          });
        }

        // 3. Update tax/tip if returned
        const updatedTax = typeof data.tax === "number" ? data.tax : prev.tax;
        const updatedTip = typeof data.tip === "number" ? data.tip : prev.tip;

        return {
          ...prev,
          people: updatedPeople,
          items: updatedItems,
          tax: updatedTax,
          tip: updatedTip,
        };
      });

      // Append Copilot response
      setMessages((prev) => [
        ...prev,
        {
          id: `copilot_${Date.now()}`,
          sender: "assistant",
          text: data.reply || "I've updated the bill splitting details.",
          timestamp: getTimestamp(),
        },
      ]);
    } catch (error: any) {
      console.error(error);
      setMessages((prev) => [
        ...prev,
        {
          id: `sys_error_chat_${Date.now()}`,
          sender: "system",
          text: `⚠️ **Processing Failed:** ${error.message || "Failed to process assignment command."}`,
          timestamp: getTimestamp(),
        },
      ]);
    } finally {
      setIsSendingMessage(false);
    }
  };

  // Reset the full application state
  const handleReset = () => {
    if (window.confirm("Are you sure you want to clear current receipt items and start over?")) {
      setReceiptState(INITIAL_STATE);
      setMessages([WELCOME_MESSAGE]);
    }
  };

  const handleClearHistory = () => {
    setMessages([WELCOME_MESSAGE]);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#f5f5f4] flex flex-col font-sans" id="app-root">
      {/* Navigation Header */}
      <header className="bg-[#0a0a0a] border-b border-[#2a2a2a] px-8 py-5 flex flex-col sm:flex-row items-center justify-between sticky top-0 z-50 gap-4" id="main-header">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-[#d9ff00] flex items-center justify-center rounded-full shrink-0 shadow-[0_0_15px_rgba(217,255,0,0.15)]" id="header-logo-bg">
            <div className="w-4 h-4 bg-[#0a0a0a] rotate-45"></div>
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tighter uppercase text-[#f5f5f4] font-sans leading-none flex items-center gap-2" id="header-app-name">
              SPLIT_IT.AI
              <span className="text-[9px] font-bold bg-[#2a2a2a] text-[#d9ff00] px-2 py-0.5 rounded uppercase tracking-widest" id="badge-ai-mode">
                Active Engine
              </span>
            </h1>
            <p className="text-[10px] uppercase font-bold tracking-widest text-[#8a8a8a] mt-1">Smart Proportional Splitter</p>
          </div>
        </div>
        
        <div className="flex items-center gap-6 text-[10px] uppercase tracking-[0.2em] font-bold text-[#8a8a8a]" id="header-steps">
          <span className={receiptState.items.length === 0 ? "text-[#d9ff00]" : "text-[#8a8a8a]"}>01/ Scan Receipt</span>
          <span className={(receiptState.items.length > 0 && receiptState.items.some(i => i.assignedTo.length === 0)) ? "text-[#d9ff00]" : "text-[#8a8a8a]"}>02/ Assign Costs</span>
          <span className={(receiptState.items.length > 0 && receiptState.items.every(i => i.assignedTo.length > 0)) ? "text-[#d9ff00]" : "text-[#8a8a8a]"}>03/ Settle Up</span>
        </div>
      </header>

      {/* Main Workspace Split View */}
      <main className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch overflow-hidden pb-16" id="workspace-grid">
        {/* Left Side: Receipt Upload & Extraction (5 columns on large screens) */}
        <section className="lg:col-span-5 h-[calc(100vh-170px)] min-h-[500px]" id="left-workspace-column">
          <ReceiptPane
            receiptState={receiptState}
            setReceiptState={setReceiptState}
            isParsing={isParsing}
            onUploadImage={handleUploadImage}
            onReset={handleReset}
          />
        </section>

        {/* Right Side: Smart Chat & Interactive Live Calculation (7 columns on large screens) */}
        <section className="lg:col-span-7 flex flex-col gap-6 h-[calc(100vh-170px)] min-h-[500px]" id="right-workspace-column">
          {/* Top Half of Right Pane: Smart Chat */}
          <div className="flex-1 min-h-[280px]">
            <ChatPane
              messages={messages}
              isSendingMessage={isSendingMessage}
              onSendMessage={handleSendMessage}
              onClearHistory={handleClearHistory}
              peopleList={receiptState.people}
            />
          </div>

          {/* Bottom Half of Right Pane: Real-Time Proportional Bill Split Summary */}
          <div className="h-auto max-h-[300px] overflow-y-auto">
            <SummaryPane receiptState={receiptState} />
          </div>
        </section>
      </main>

      {/* Bottom Status Footer */}
      <footer className="fixed bottom-0 left-0 right-0 bg-[#d9ff00] text-[#0a0a0a] px-8 py-2.5 flex items-center justify-between text-[10px] font-black uppercase tracking-wider z-50 shadow-md">
        <span>Auto-calculating Tax & Tip (Proportional weighted distribution)</span>
        <span className="flex items-center gap-1.5 font-black">
          {receiptState.items.filter((item) => item.assignedTo.length === 0).length} Unassigned Items Remaining
        </span>
      </footer>
    </div>
  );
}
