/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  Calculator, 
  Info, 
  ChevronDown, 
  ChevronUp, 
  AlertTriangle 
} from "lucide-react";
import { ReceiptState } from "../types";

interface SummaryPaneProps {
  receiptState: ReceiptState;
}

export default function SummaryPane({ receiptState }: SummaryPaneProps) {
  const [expandedPerson, setExpandedPerson] = useState<string | null>(null);

  const { items, tax, tip, people } = receiptState;

  // 1. Calculate general subtotal of all items
  const totalSubtotal = items.reduce((sum, item) => sum + item.price, 0);

  // 2. Calculate unassigned items and total assigned subtotal
  const unassignedItems = items.filter(item => item.assignedTo.length === 0);
  const unassignedSubtotal = unassignedItems.reduce((sum, item) => sum + item.price, 0);
  
  // Total subtotal assigned to actual people
  const totalAssignedSubtotal = totalSubtotal - unassignedSubtotal;

  // 3. Calculate individual subtotals
  // Map of person name -> array of assigned item breakdowns
  const personBreakdowns: Record<string, Array<{ itemName: string; sharePrice: number; originalPrice: number; splitCount: number }>> = {};
  
  // Initialize breakdown map
  people.forEach(person => {
    personBreakdowns[person] = [];
  });

  items.forEach(item => {
    const splitCount = item.assignedTo.length;
    if (splitCount > 0) {
      const sharePrice = item.price / splitCount;
      item.assignedTo.forEach(person => {
        // If person was added via chat but is not in people array, initialize dynamically just in case
        if (!personBreakdowns[person]) {
          personBreakdowns[person] = [];
        }
        personBreakdowns[person].push({
          itemName: item.name,
          sharePrice,
          originalPrice: item.price,
          splitCount
        });
      });
    }
  });

  // Calculate individual totals with proportional tax/tip distribution
  const calculatedSummaries = Object.entries(personBreakdowns).map(([person, itemBreakdowns]) => {
    const individualSubtotal = itemBreakdowns.reduce((sum, item) => sum + item.sharePrice, 0);
    
    // Proportional share of tax and tip
    // If nothing is assigned yet, ratio is 0
    const ratio = totalAssignedSubtotal > 0 ? individualSubtotal / totalAssignedSubtotal : 0;
    const individualTax = ratio * tax;
    const individualTip = ratio * tip;
    const individualTotal = individualSubtotal + individualTax + individualTip;

    return {
      person,
      subtotal: individualSubtotal,
      taxShare: individualTax,
      tipShare: individualTip,
      total: individualTotal,
      items: itemBreakdowns,
    };
  });

  const overallTotal = totalSubtotal + tax + tip;

  return (
    <div id="summary-pane" className="bg-[#0f0f0f] rounded-2xl border border-[#2a2a2a] p-6 space-y-6 shadow-2xl">
      {/* Header */}
      <div className="flex items-center gap-3 pb-4 border-b border-[#2a2a2a]">
        <div className="w-9 h-9 bg-[#2a2a2a] flex items-center justify-center rounded-xl text-[#d9ff00] border border-[#3a3a3a]">
          <Calculator className="w-5 h-5" id="summary-pane-icon" />
        </div>
        <div>
          <span className="text-[9px] font-black uppercase tracking-[0.25em] text-[#8a8a8a]">03/ Live Settle Up</span>
          <h2 className="text-xl font-black text-[#f5f5f4] uppercase tracking-tighter leading-none mt-1" id="summary-pane-title">The Split Verdict</h2>
        </div>
      </div>

      {/* Bill Overview Widgets */}
      <div id="totals-grid" className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-3 bg-[#141414] border border-[#2a2a2a] rounded-xl text-center">
          <span className="text-[9px] font-black text-[#8a8a8a] uppercase tracking-widest block mb-1">Subtotal</span>
          <span className="text-lg font-mono font-bold text-[#f5f5f4]" id="stat-subtotal">${totalSubtotal.toFixed(2)}</span>
        </div>
        <div className="p-3 bg-[#141414] border border-[#2a2a2a] rounded-xl text-center">
          <span className="text-[9px] font-black text-[#8a8a8a] uppercase tracking-widest block mb-1">Tax</span>
          <span className="text-lg font-mono font-bold text-[#f5f5f4]" id="stat-tax">${tax.toFixed(2)}</span>
        </div>
        <div className="p-3 bg-[#141414] border border-[#2a2a2a] rounded-xl text-center">
          <span className="text-[9px] font-black text-[#8a8a8a] uppercase tracking-widest block mb-1">Tip</span>
          <span className="text-lg font-mono font-bold text-[#f5f5f4]" id="stat-tip">${tip.toFixed(2)}</span>
        </div>
        <div className="p-3 bg-[#d9ff00] border border-[#d9ff00] rounded-xl text-center shadow-[0_0_15px_rgba(217,255,0,0.15)]">
          <span className="text-[9px] font-black text-[#0a0a0a] uppercase tracking-widest block mb-1">Total Bill</span>
          <span className="text-lg font-mono font-black text-[#0a0a0a]" id="stat-total">${overallTotal.toFixed(2)}</span>
        </div>
      </div>

      {/* Unassigned Warning Banner */}
      {unassignedSubtotal > 0 && (
        <div id="unassigned-warning" className="flex gap-3 bg-amber-950/20 border border-amber-900/40 rounded-xl p-4 text-amber-400">
          <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <span className="font-black uppercase tracking-wider text-amber-300">Unassigned Costs ({unassignedItems.length})</span>
            <p>
              Items totaling <span className="font-bold font-mono">${unassignedSubtotal.toFixed(2)}</span> are unassigned. 
              These are currently excluded from individual totals. Assign them to balance the bill split.
            </p>
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {unassignedItems.map(item => (
                <span key={item.id} className="bg-[#2a2a2a] text-[#d9ff00] px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border border-[#3a3a3a]">
                  {item.name} (${item.price.toFixed(2)})
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Split Breakdown */}
      <div id="split-breakdown-container" className="space-y-3">
        <h3 className="text-xs font-black text-[#8a8a8a] uppercase tracking-widest">Who Owes What</h3>
        
        {people.length === 0 ? (
          <div className="text-center p-8 bg-[#141414] border border-dashed border-[#2a2a2a] rounded-2xl">
            <p className="text-xs text-[#8a8a8a] italic">No active diners yet. Add people to start splitting the bill!</p>
          </div>
        ) : (
          <div id="people-split-list" className="space-y-2.5">
            {calculatedSummaries.map(({ person, subtotal: indSubtotal, taxShare, tipShare, total: indTotal, items: indItems }) => {
              const isExpanded = expandedPerson === person;
              return (
                <div 
                  key={person} 
                  id={`split-row-${person}`}
                  className="bg-[#141414] border border-[#2a2a2a] hover:border-[#3a3a3a] rounded-xl overflow-hidden transition-all shadow-md"
                >
                  {/* Row Header */}
                  <div 
                    onClick={() => setExpandedPerson(isExpanded ? null : person)}
                    className="flex items-center justify-between px-5 py-3.5 bg-[#141414] hover:bg-[#1c1c1c] cursor-pointer transition-colors select-none"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#2a2a2a] border border-[#3a3a3a] flex items-center justify-center font-black text-[#d9ff00] text-xs">
                        {person.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-black text-white text-xs uppercase tracking-wider">{person}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="text-[8px] font-bold text-[#8a8a8a] uppercase tracking-widest block mb-0.5">Diner's Share</span>
                        <span className="text-base font-mono font-black text-[#d9ff00]">${indTotal.toFixed(2)}</span>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-[#8a8a8a]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#8a8a8a]" />
                      )}
                    </div>
                  </div>

                  {/* Expandable Breakdown Drawer */}
                  {isExpanded && (
                    <div className="px-5 py-4 bg-[#0a0a0a] border-t border-[#2a2a2a] text-xs text-[#f5f5f4] space-y-3.5 animate-fadeIn">
                      <div className="space-y-2">
                        <span className="font-black text-[#8a8a8a] uppercase text-[9px] tracking-widest block">Assigned Items</span>
                        {indItems.length === 0 ? (
                          <p className="italic text-[#8a8a8a] py-1">No items assigned yet.</p>
                        ) : (
                          <div className="divide-y divide-[#2a2a2a]">
                            {indItems.map((item, idx) => (
                              <div key={idx} className="flex justify-between py-2 first:pt-0 last:pb-0">
                                <span className="text-[#f5f5f4] font-medium">
                                  {item.itemName} 
                                  {item.splitCount > 1 && (
                                    <span className="text-[10px] text-[#8a8a8a] ml-1.5 font-bold">
                                      (split 1/{item.splitCount})
                                    </span>
                                  )}
                                </span>
                                <span className="font-mono font-bold text-white">${item.sharePrice.toFixed(2)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Tax & Tip Details */}
                      {indSubtotal > 0 && (
                        <div className="border-t border-[#2a2a2a] pt-3 space-y-1.5">
                          <span className="font-black text-[#8a8a8a] uppercase text-[9px] tracking-widest block">Extra Shares Breakdown</span>
                          <div className="flex justify-between text-[#8a8a8a] font-medium">
                            <span>Subtotal share</span>
                            <span className="font-mono">${indSubtotal.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-[#8a8a8a] font-medium">
                            <span>Tax share</span>
                            <span className="font-mono">+${taxShare.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-[#8a8a8a] font-medium">
                            <span>Tip share</span>
                            <span className="font-mono">+${tipShare.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between border-t border-[#2a2a2a] pt-2 font-black text-white text-xs">
                            <span className="uppercase tracking-wider">Grand Total Share</span>
                            <span className="font-mono text-[#d9ff00] text-sm">${indTotal.toFixed(2)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Manual Split Math Legend */}
      <div id="split-legend" className="flex gap-3 p-4 bg-[#141414] rounded-xl text-[#8a8a8a] text-[10px] border border-[#2a2a2a] leading-relaxed">
        <Info className="w-4 h-4 text-[#d9ff00] shrink-0" />
        <p>
          <strong className="text-white uppercase tracking-wider text-[9px]">Weighted Auto-Distribution:</strong> Shared items are split evenly. Taxes and tips are distributed proportionally based on each person's subtotal to ensure mathematical fairness.
        </p>
      </div>
    </div>
  );
}
