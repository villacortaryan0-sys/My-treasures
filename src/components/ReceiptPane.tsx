/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import { 
  UploadCloud, 
  Trash2, 
  Plus, 
  Sparkles, 
  DollarSign, 
  UserPlus, 
  Check, 
  X, 
  Edit2, 
  RefreshCw 
} from "lucide-react";
import { ReceiptItem, ReceiptState } from "../types";

interface ReceiptPaneProps {
  receiptState: ReceiptState;
  setReceiptState: React.Dispatch<React.SetStateAction<ReceiptState>>;
  isParsing: boolean;
  onUploadImage: (base64: string, mimeType: string) => Promise<void>;
  onReset: () => void;
}

export default function ReceiptPane({
  receiptState,
  setReceiptState,
  isParsing,
  onUploadImage,
  onReset,
}: ReceiptPaneProps) {
  const [newPersonName, setNewPersonName] = useState("");
  const [newItemName, setNewItemName] = useState("");
  const [newItemPrice, setNewItemPrice] = useState("");
  const [newItemQty, setNewItemQty] = useState("1");
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingItemName, setEditingItemName] = useState("");
  const [editingItemPrice, setEditingItemPrice] = useState("");
  const [activeDropdownItemId, setActiveDropdownItemId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  // Add person manually
  const handleAddPerson = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newPersonName.trim();
    if (!cleanName) return;
    if (receiptState.people.includes(cleanName)) {
      setNewPersonName("");
      return;
    }
    setReceiptState((prev) => ({
      ...prev,
      people: [...prev.people, cleanName],
    }));
    setNewPersonName("");
  };

  // Remove person manually
  const handleRemovePerson = (nameToRemove: string) => {
    setReceiptState((prev) => {
      // Remove them from people list
      const updatedPeople = prev.people.filter((p) => p !== nameToRemove);
      // Remove them from all item assignments
      const updatedItems = prev.items.map((item) => ({
        ...item,
        assignedTo: item.assignedTo.filter((name) => name !== nameToRemove),
      }));
      return {
        ...prev,
        people: updatedPeople,
        items: updatedItems,
      };
    });
  };

  // Add item manually
  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newItemName.trim();
    const price = parseFloat(newItemPrice);
    const qty = parseInt(newItemQty, 10);

    if (!name || isNaN(price) || price < 0 || isNaN(qty) || qty <= 0) return;

    const newItem: ReceiptItem = {
      id: `manual_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      name,
      price,
      quantity: qty,
      assignedTo: [],
    };

    setReceiptState((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));

    setNewItemName("");
    setNewItemPrice("");
    setNewItemQty("1");
  };

  // Delete item
  const handleDeleteItem = (id: string) => {
    setReceiptState((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  };

  // Start editing item
  const startEditing = (item: ReceiptItem) => {
    setEditingItemId(item.id);
    setEditingItemName(item.name);
    setEditingItemPrice(item.price.toString());
  };

  // Save edited item
  const saveEditedItem = () => {
    const price = parseFloat(editingItemPrice);
    if (!editingItemName.trim() || isNaN(price) || price < 0) return;

    setReceiptState((prev) => ({
      ...prev,
      items: prev.items.map((item) => 
        item.id === editingItemId 
          ? { ...item, name: editingItemName.trim(), price } 
          : item
      ),
    }));

    setEditingItemId(null);
  };

  // Toggle person assignment to item
  const togglePersonAssignment = (itemId: string, personName: string) => {
    setReceiptState((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const isAssigned = item.assignedTo.includes(personName);
        return {
          ...item,
          assignedTo: isAssigned
            ? item.assignedTo.filter((name) => name !== personName)
            : [...item.assignedTo, personName],
        };
      }),
    }));
  };

  // Drag and drop events
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("Please upload an image file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64String = event.target?.result as string;
      // Extract the raw base64 data (remove headers)
      const commaIndex = base64String.indexOf(",");
      const rawBase64 = commaIndex !== -1 ? base64String.substring(commaIndex + 1) : base64String;
      onUploadImage(rawBase64, file.type);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const totalItemsSum = receiptState.items.reduce((sum, item) => sum + item.price, 0);
  const overallTotalValue = totalItemsSum + receiptState.tax + receiptState.tip;

  return (
    <div id="receipt-pane" className="flex flex-col h-full bg-[#0f0f0f] rounded-2xl border border-[#2a2a2a] overflow-hidden shadow-2xl">
      {/* Header Panel */}
      <div className="flex flex-col gap-4 px-8 py-6 border-b border-[#2a2a2a] bg-[#0a0a0a]">
        <div className="flex items-end justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-[#8a8a8a] uppercase tracking-[0.2em] mb-1">01/ Input Source</span>
            <h2 className="text-4xl font-black tracking-tighter uppercase leading-none text-[#f5f5f4]" id="receipt-pane-title">
              The<br />Damage
            </h2>
          </div>
          {receiptState.items.length > 0 ? (
            <div className="text-right">
              <p className="text-[9px] font-black text-[#8a8a8a] uppercase tracking-widest mb-1">Total Bill</p>
              <p className="text-3xl font-black text-[#d9ff00] leading-none tracking-tighter">
                ${overallTotalValue.toFixed(2)}
              </p>
            </div>
          ) : (
            <div className="text-right">
              <p className="text-[9px] font-black text-[#8a8a8a] uppercase tracking-widest mb-1">Status</p>
              <p className="text-xs font-black text-amber-500 uppercase tracking-widest">Waiting for Receipt</p>
            </div>
          )}
        </div>

        {receiptState.items.length > 0 && (
          <div className="flex justify-end pt-1">
            <button 
              id="reset-receipt-btn"
              onClick={onReset}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-[#8a8a8a] hover:text-[#d9ff00] bg-[#1a1a1a] hover:bg-[#252525] border border-[#2a2a2a] rounded-lg transition-all"
            >
              <RefreshCw className="w-3 h-3 text-[#d9ff00]" />
              Reset Bill
            </button>
          </div>
        )}
      </div>

      {/* Main Container */}
      <div className="flex-1 overflow-y-auto p-8 space-y-6">
        {/* State 1: Uploading / No Receipt parsed yet */}
        {receiptState.items.length === 0 && !isParsing && (
          <div 
            id="dropzone"
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all ${
              isDragActive 
                ? "border-[#d9ff00] bg-[#1a1d05]" 
                : "border-[#3a3a3a] hover:border-[#8a8a8a] bg-[#141414]"
            }`}
          >
            <input 
              id="receipt-file-input"
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              className="hidden"
            />
            <div className="p-4 bg-[#2a2a2a] rounded-full text-[#d9ff00] mb-4 shadow-lg border border-[#3a3a3a]" id="upload-icon-container">
              <UploadCloud className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-black text-[#f5f5f4] uppercase tracking-wider" id="upload-prompt-heading">Scan Receipt</h3>
            <p className="text-xs text-[#8a8a8a] mt-2 max-w-xs" id="upload-prompt-desc">
              Drag & drop your receipt image here, or <span className="text-[#d9ff00] font-bold underline">browse files</span>.
            </p>
            <div className="mt-8 flex flex-col gap-2 w-full max-w-xs">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-[#2a2a2a]"></span>
                </div>
                <div className="relative flex justify-center text-[9px] font-bold uppercase tracking-widest">
                  <span className="bg-[#0f0f0f] px-2 text-[#8a8a8a]">Or setup manually</span>
                </div>
              </div>
              <button
                id="start-manually-btn"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setReceiptState({
                    items: [
                      { id: "1", name: "Loaded Truffle Nachos", price: 18.00, quantity: 1, assignedTo: [] },
                      { id: "2", name: "Wood-Fired Pizza", price: 24.50, quantity: 1, assignedTo: [] },
                      { id: "3", name: "House Cocktails", price: 56.00, quantity: 4, assignedTo: [] },
                      { id: "4", name: "Garlic Fries", price: 12.00, quantity: 1, assignedTo: [] }
                    ],
                    tax: 9.39,
                    tip: 22.79,
                    discount: 0,
                    currency: "$",
                    people: ["Dhruv", "Sarah", "Sue"]
                  });
                }}
                className="mt-3 w-full py-2.5 px-4 border border-[#2a2a2a] rounded-xl text-xs font-black uppercase tracking-wider text-[#f5f5f4] hover:text-[#0a0a0a] hover:bg-[#d9ff00] bg-[#1a1a1a] transition-all shadow-md cursor-pointer"
              >
                Use sample receipt template
              </button>
            </div>
          </div>
        )}

        {/* State 2: Parsing / Loading State */}
        {isParsing && (
          <div id="parsing-loader" className="flex flex-col items-center justify-center p-12 bg-[#141414] rounded-2xl border border-[#2a2a2a] shadow-xl">
            <div className="relative w-16 h-16 mb-6">
              <div className="absolute inset-0 rounded-full border-4 border-[#2a2a2a]"></div>
              <div className="absolute inset-0 rounded-full border-4 border-[#d9ff00] border-t-transparent animate-spin"></div>
            </div>
            <h3 className="text-base font-black text-[#f5f5f4] uppercase tracking-wider">Analyzing receipt image...</h3>
            <p className="text-xs text-[#8a8a8a] mt-2 text-center max-w-sm">
              Our AI is extracting individual items, quantities, taxes, and totals for you. Please wait a moment.
            </p>
          </div>
        )}

        {/* State 3: Items Display & Controls */}
        {receiptState.items.length > 0 && (
          <div id="receipt-details-container" className="space-y-6">
            
            {/* Quick People Manager */}
            <div id="people-manager" className="bg-[#141414] rounded-2xl border border-[#2a2a2a] p-5 space-y-4 shadow-lg">
              <h3 className="text-xs font-black text-[#8a8a8a] uppercase tracking-widest">Active Diners</h3>
              <form onSubmit={handleAddPerson} className="flex gap-2">
                <input
                  id="new-person-input"
                  type="text"
                  placeholder="Diner's name (e.g. Sarah, Sue)"
                  value={newPersonName}
                  onChange={(e) => setNewPersonName(e.target.value)}
                  className="flex-1 px-4 py-2 text-xs bg-[#1a1a1a] hover:bg-[#202020] focus:bg-[#1a1a1a] text-white border border-[#2a2a2a] focus:border-[#d9ff00] rounded-xl focus:outline-none transition-all placeholder:text-[#5a5a5a]"
                />
                <button
                  id="add-person-btn"
                  type="submit"
                  className="flex items-center gap-1 px-4 py-2 text-xs font-bold text-[#0a0a0a] bg-[#d9ff00] hover:bg-[#e6ff33] rounded-xl shadow-lg transition-all"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add
                </button>
              </form>

              {/* People Badges */}
              <div id="people-badges-list" className="flex flex-wrap gap-1.5 pt-1">
                {receiptState.people.length === 0 ? (
                  <p className="text-[11px] text-[#8a8a8a] italic">No people added yet. Add some above, or type their names in the chat!</p>
                ) : (
                  receiptState.people.map((person) => (
                    <span 
                      key={person} 
                      className="inline-flex items-center gap-1 px-3 py-1 text-[10px] font-black uppercase tracking-wider bg-[#2a2a2a] text-[#d9ff00] rounded-lg border border-[#3a3a3a]"
                    >
                      {person}
                      <button 
                        type="button" 
                        onClick={() => handleRemovePerson(person)}
                        className="text-[#8a8a8a] hover:text-red-500 transition-colors ml-1"
                        title={`Remove ${person}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Items Table */}
            <div id="items-list-card" className="bg-[#141414] rounded-2xl border border-[#2a2a2a] overflow-hidden shadow-lg">
              <div className="px-5 py-3 bg-[#0a0a0a] border-b border-[#2a2a2a] flex justify-between items-center">
                <span className="text-[10px] font-black text-[#8a8a8a] uppercase tracking-wider">Itemized Costs</span>
                <span className="text-[10px] font-bold text-[#d9ff00] uppercase tracking-wider">{receiptState.items.length} items parsed</span>
              </div>

              <div id="items-scroll-area" className="divide-y divide-[#2a2a2a] max-h-[350px] overflow-y-auto">
                {receiptState.items.map((item) => (
                  <div key={item.id} className="p-4 hover:bg-[#1a1a1a]/40 transition-colors flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-4">
                      {editingItemId === item.id ? (
                        /* Editing Layout */
                        <div className="flex-1 flex gap-2">
                          <input
                            type="text"
                            value={editingItemName}
                            onChange={(e) => setEditingItemName(e.target.value)}
                            className="flex-1 min-w-0 px-2 py-1 text-xs bg-[#1a1a1a] text-white border border-[#2a2a2a] rounded-lg focus:outline-none focus:border-[#d9ff00]"
                          />
                          <div className="relative w-24">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[#8a8a8a] text-xs">$</span>
                            <input
                              type="number"
                              step="0.01"
                              value={editingItemPrice}
                              onChange={(e) => setEditingItemPrice(e.target.value)}
                              className="w-full pl-5 pr-2 py-1 text-xs bg-[#1a1a1a] text-white border border-[#2a2a2a] rounded-lg focus:outline-none focus:border-[#d9ff00]"
                            />
                          </div>
                          <button
                            onClick={saveEditedItem}
                            className="p-1 text-[#d9ff00] hover:bg-[#2a2a2a] rounded"
                            title="Save"
                          >
                            <Check className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => setEditingItemId(null)}
                            className="p-1 text-[#8a8a8a] hover:bg-[#2a2a2a] rounded"
                            title="Cancel"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                      ) : (
                        /* Normal Layout */
                        <>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-sm font-bold text-[#f5f5f4] truncate font-sans">{item.name}</h4>
                            <p className="text-[10px] text-[#8a8a8a] font-mono mt-0.5">Qty: {item.quantity} · price per: ${(item.price / item.quantity).toFixed(2)}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-mono font-bold text-[#f5f5f4]">${item.price.toFixed(2)}</span>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => startEditing(item)}
                                className="p-1 text-[#8a8a8a] hover:text-[#d9ff00] hover:bg-[#2a2a2a] rounded transition-all"
                                title="Edit item"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteItem(item.id)}
                                className="p-1 text-[#8a8a8a] hover:text-red-500 hover:bg-red-950/30 rounded transition-all"
                                title="Delete item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Assignee Interactive Controls */}
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className="text-[10px] text-[#8a8a8a] font-bold uppercase tracking-wider">Split:</span>
                      
                      {/* Active Assignees pills */}
                      {item.assignedTo.length === 0 ? (
                        <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider italic mr-1">Unassigned</span>
                      ) : (
                        item.assignedTo.map((person) => (
                          <span 
                            key={person}
                            onClick={() => togglePersonAssignment(item.id, person)}
                            className="cursor-pointer inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider bg-[#2a2a2a] hover:bg-red-950/20 text-[#d9ff00] hover:text-red-400 rounded border border-[#3a3a3a] transition-colors"
                            title="Click to remove"
                          >
                            {person}
                            <X className="w-2.5 h-2.5 opacity-60" />
                          </span>
                        ))
                      )}

                      {/* Dropdown triggers / Popover */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setActiveDropdownItemId(activeDropdownItemId === item.id ? null : item.id)}
                          className="inline-flex items-center gap-0.5 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#8a8a8a] hover:text-[#d9ff00] bg-[#1a1a1a] hover:bg-[#252525] rounded border border-[#2a2a2a] transition-colors"
                        >
                          <Plus className="w-2.5 h-2.5" />
                          Assign
                        </button>

                        {activeDropdownItemId === item.id && (
                          <>
                            {/* Overlay backdrop */}
                            <div className="fixed inset-0 z-10" onClick={() => setActiveDropdownItemId(null)}></div>
                            {/* Checklist popover */}
                            <div className="absolute left-0 mt-1 w-48 bg-[#141414] border border-[#2a2a2a] rounded-lg shadow-2xl py-1.5 z-20 max-h-40 overflow-y-auto">
                              {receiptState.people.length === 0 ? (
                                <div className="px-3 py-1.5 text-xs text-[#8a8a8a] italic">No people. Add diners first!</div>
                              ) : (
                                receiptState.people.map((person) => {
                                  const isAssigned = item.assignedTo.includes(person);
                                  return (
                                    <button
                                      key={person}
                                      type="button"
                                      onClick={() => togglePersonAssignment(item.id, person)}
                                      className="w-full text-left px-3 py-1.5 text-xs hover:bg-[#1a1a1a] flex items-center justify-between transition-colors text-white"
                                    >
                                      <span className={`${isAssigned ? "font-bold text-[#d9ff00]" : "text-[#8a8a8a]"}`}>{person}</span>
                                      {isAssigned && <Check className="w-3.5 h-3.5 text-[#d9ff00]" />}
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Custom Item Form inside table footer */}
              <form onSubmit={handleAddItem} className="p-3 bg-[#0a0a0a] border-t border-[#2a2a2a] flex flex-wrap gap-2 items-center">
                <input
                  type="text"
                  placeholder="Custom Item (e.g. Wine bottle)"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  className="flex-1 min-w-[120px] px-3 py-1.5 text-xs bg-[#141414] text-white border border-[#2a2a2a] rounded-xl focus:outline-none focus:border-[#d9ff00]"
                />
                <div className="relative w-20">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8a8a8a] text-xs">$</span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Price"
                    value={newItemPrice}
                    onChange={(e) => setNewItemPrice(e.target.value)}
                    className="w-full pl-5 pr-1.5 py-1.5 text-xs bg-[#141414] text-white border border-[#2a2a2a] rounded-xl focus:outline-none focus:border-[#d9ff00]"
                  />
                </div>
                <input
                  type="number"
                  min="1"
                  placeholder="Qty"
                  value={newItemQty}
                  onChange={(e) => setNewItemQty(e.target.value)}
                  className="w-12 px-1 py-1.5 text-xs bg-[#141414] text-white border border-[#2a2a2a] rounded-xl text-center focus:outline-none focus:border-[#d9ff00]"
                />
                <button
                  type="submit"
                  className="p-1.5 bg-[#d9ff00] text-[#0a0a0a] rounded-xl hover:bg-[#e6ff33] transition-colors shadow-md shrink-0"
                  title="Add custom item to bill"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </form>
            </div>

            {/* Extra charges: Tax & Tip */}
            <div id="additional-charges" className="grid grid-cols-2 gap-4 bg-[#141414] rounded-2xl border border-[#2a2a2a] p-5 shadow-lg">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-[#8a8a8a] uppercase tracking-widest">Tax Amount ($)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8a8a] text-xs">$</span>
                  <input
                    type="number"
                    step="0.01"
                    value={receiptState.tax === 0 ? "" : receiptState.tax}
                    onChange={(e) => {
                      const tax = parseFloat(e.target.value) || 0;
                      setReceiptState((prev) => ({ ...prev, tax }));
                    }}
                    placeholder="0.00"
                    className="w-full pl-7 pr-3 py-2 text-xs bg-[#1a1a1a] text-white border border-[#2a2a2a] rounded-xl focus:outline-none focus:border-[#d9ff00]"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-[#8a8a8a] uppercase tracking-widest">Tip Amount ($)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8a8a] text-xs">$</span>
                  <input
                    type="number"
                    step="0.01"
                    value={receiptState.tip === 0 ? "" : receiptState.tip}
                    onChange={(e) => {
                      const tip = parseFloat(e.target.value) || 0;
                      setReceiptState((prev) => ({ ...prev, tip }));
                    }}
                    placeholder="0.00"
                    className="w-full pl-7 pr-3 py-2 text-xs bg-[#1a1a1a] text-white border border-[#2a2a2a] rounded-xl focus:outline-none focus:border-[#d9ff00]"
                  />
                </div>
              </div>
            </div>

            {/* Re-upload Option */}
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#d9ff00] hover:underline"
              >
                <UploadCloud className="w-4 h-4" />
                Upload another receipt photo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
