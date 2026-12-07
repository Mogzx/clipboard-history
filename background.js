// الحافظة الذكية - Service Worker
// بيستقبل النصوص المنسوخة من الـ content script ويخزنها في chrome.storage.local

const MAX_ITEMS = 200;
const MAX_LENGTH = 20000;

function detectType(text) {
  const t = text.trim();
  if (/^https?:\/\/\S+$/i.test(t)) return "link";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return "email";
  if (/^\+?[\d\s\-()]{7,}$/.test(t) && /\d{7,}/.test(t.replace(/\D/g, ""))) return "phone";
  if (/[{};]|=>|function\s|const\s|let\s|var\s|<\/?[a-z][\s\S]*>|import\s.+from|def\s.+:|#include/.test(t) && t.includes("\n")) return "code";
  if (/^\d{8,19}$/.test(t.replace(/[\s-]/g, ""))) return "number";
  return "text";
}

async function addItem(text, source) {
  if (typeof text !== "string") return;
  text = text.slice(0, MAX_LENGTH);
  if (!text.trim()) return;

  const { items = [], paused = false } = await chrome.storage.local.get(["items", "paused"]);
  if (paused) return;

  // لو نفس النص أول عنصر، متكررش
  if (items.length && items[0].text === text) return;

  // لو موجود قبل كده، شيله وحطه فوق (مع الحفاظ على التثبيت)
  const existing = items.find((i) => i.text === text);
  const filtered = items.filter((i) => i.text !== text);

  filtered.unshift({
    id: crypto.randomUUID(),
    text,
    type: detectType(text),
    pinned: existing ? existing.pinned : false,
    source: source || "",
    time: Date.now(),
  });

  // احتفظ بالمثبّت دايمًا، واقطع الباقي
  const pinned = filtered.filter((i) => i.pinned);
  const rest = filtered.filter((i) => !i.pinned).slice(0, MAX_ITEMS - pinned.length);
  const merged = [...pinned, ...rest].sort((a, b) => b.time - a.time);

  await chrome.storage.local.set({ items: merged });
  updateBadge(merged.length);
}

function updateBadge(count) {
  chrome.action.setBadgeBackgroundColor({ color: "#4f46e5" });
  chrome.action.setBadgeText({ text: count > 0 ? String(Math.min(count, 99)) : "" });
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === "copied") {
    addItem(msg.text, sender.tab && sender.tab.url ? new URL(sender.tab.url).hostname : "");
  }
});

chrome.runtime.onInstalled.addListener(async () => {
  const { items = [] } = await chrome.storage.local.get("items");
  updateBadge(items.length);
});

chrome.runtime.onStartup.addListener(async () => {
  const { items = [] } = await chrome.storage.local.get("items");
  updateBadge(items.length);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.items) {
    updateBadge((changes.items.newValue || []).length);
  }
});
