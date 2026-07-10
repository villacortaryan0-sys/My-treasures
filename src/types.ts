/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ReceiptItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  assignedTo: string[]; // List of names of people assigned to this item
}

export interface ReceiptState {
  items: ReceiptItem[];
  tax: number;
  tip: number;
  discount: number;
  currency: string;
  people: string[];
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: string;
}

export interface ParsedReceiptResponse {
  items: Array<{
    name: string;
    price: number;
    quantity?: number;
  }>;
  tax?: number;
  tip?: number;
  discount?: number;
  subtotal?: number;
  total?: number;
}

export interface ChatMessageRequest {
  message: string;
  history: ChatMessage[];
  receiptState: ReceiptState;
}

export interface ChatMessageResponse {
  reply: string;
  people?: string[];
  assignments?: Array<{
    itemId: string;
    assignedTo: string[];
  }>;
  tax?: number;
  tip?: number;
}
