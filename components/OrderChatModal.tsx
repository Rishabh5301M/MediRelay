'use client';

import React, { useEffect, useState } from 'react';
import { MessageSquare, Send, Shield, X } from 'lucide-react';
import type { OrderMessageRecord, OrderRecord } from '@/lib/types';

interface OrderChatModalProps {
  isOpen: boolean;
  order: OrderRecord | null;
  viewerRole: 'patient' | 'carrier';
  viewerLabel: string;
  messages: OrderMessageRecord[];
  onClose: () => void;
  onSend: (body: string) => Promise<void>;
  onMarkRead: () => Promise<void>;
}

const CARRIER_QUICK_REPLIES = [
  'On my way',
  '5 mins away',
  'At landmark now',
  'Waiting at drop point',
];

const PATIENT_QUICK_REPLIES = [
  'Checking sealed bag now',
  'Coming outside to collect',
  'Ready with 4-digit OTP',
];

export function OrderChatModal({
  isOpen,
  order,
  viewerRole,
  viewerLabel,
  messages,
  onClose,
  onSend,
  onMarkRead,
}: OrderChatModalProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!isOpen || !order) return;
    let active = true;
    const mark = async () => {
      if (!active) return;
      await onMarkRead();
    };
    void mark();
    return () => {
      active = false;
    };
  }, [isOpen, order, messages.length, onMarkRead]);

  if (!isOpen || !order) return null;

  const thread = messages.filter((m) => m.order_id === order.id);
  const quickReplies =
    viewerRole === 'carrier' ? CARRIER_QUICK_REPLIES : PATIENT_QUICK_REPLIES;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      await onSend(draft);
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#14171a] px-4 py-3 text-white">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#c8f547]" />
              <h3 className="truncate text-sm font-extrabold">
                Live Order Chat &bull; {order.package_code}
              </h3>
            </div>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-300">
              <Shield className="h-3 w-3 text-[#c8f547]" />
              {viewerRole === 'carrier'
                ? `Blind Privacy: Resident \u2022 ${order.zone}`
                : `Connected as ${viewerLabel}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-2.5 overflow-y-auto bg-slate-50 p-4">
          {thread.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-4 text-center text-xs text-slate-500">
              No messages yet for {order.package_code}. Send a quick ping below!
            </div>
          ) : (
            thread.map((msg) => {
              const isMine = msg.sender_role === viewerRole;
              const isSystem = msg.sender_role === 'system';

              // Blind Privacy enforcement: Carrier NEVER sees patient's real name
              const displaySender =
                viewerRole === 'carrier' && msg.sender_role === 'patient'
                  ? `Resident \u2022 ${order.zone}`
                  : msg.sender_label;

              if (isSystem) {
                return (
                  <div
                    key={msg.id}
                    className="rounded-xl bg-slate-200/70 px-3 py-1.5 text-center text-[11px] font-semibold text-slate-700"
                  >
                    {msg.body}
                  </div>
                );
              }

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <span className="mb-0.5 text-[10px] font-bold text-slate-500">
                    {displaySender}
                  </span>
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs font-medium shadow-2xs ${
                      isMine
                        ? 'bg-teal-700 text-white'
                        : 'bg-white text-slate-900 ring-1 ring-slate-200'
                    }`}
                  >
                    {msg.body}
                  </div>
                  <span className="mt-0.5 text-[9px] text-slate-400">
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Quick-Reply Chips + Composer */}
        <div className="border-t border-slate-200 bg-white p-3">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {quickReplies.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={sending}
                onClick={() => void onSend(chip)}
                className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-900 transition hover:bg-teal-100 disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 rounded-full border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white transition hover:bg-slate-800 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5 text-[#c8f547]" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
