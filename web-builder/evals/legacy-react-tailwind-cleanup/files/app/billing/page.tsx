"use client";
import React, { useState } from "react";

export default function BillingPage() {
  const [state, setState] = useState<"live" | "loading" | "empty" | "error">("live");
  return (
    <main className="p-[13px] bg-gray-50 text-[#111827] min-h-screen">
      <div className="flex items-center justify-between gap-[18px] mb-[22px] p-[15px] rounded-[11px] bg-[#6366f1] text-white shadow-lg transition-all">
        <div>
          <h1 className="text-[23px] font-bold">🚀 Supercharge Your Next-Gen Billing!</h1>
          <p className="text-indigo-100 text-[13px]">Unlock your potential with AI-powered invoice tracking.</p>
        </div>
        <div className="flex gap-1 bg-indigo-900 p-1 rounded">
          {(["live", "loading", "empty", "error"] as const).map((s) => (
            <button key={s} onClick={() => setState(s)} className="px-2 py-1 text-xs bg-indigo-700 rounded">
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-y-auto scrollbar-none max-h-96 border border-gray-200 bg-white p-[17px] rounded-[9px]" style={{ color: "#333333", padding: "13px" }}>
        {state === "live" && <p>Invoice #1001 — Acme Corp — $1,000,000</p>}
      </div>
    </main>
  );
}
