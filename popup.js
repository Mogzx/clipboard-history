const listEl = document.getElementById("list");
const emptyEl = document.getElementById("empty");
const searchEl = document.getElementById("search");
const filtersEl = document.getElementById("filters");
const statusEl = document.getElementById("status");
const pauseBtn = document.getElementById("pauseBtn");
const clearBtn = document.getElementById("clearBtn");
const toastEl = document.getElementById("toast");

let items = [];
let paused = false;
let activeFilter = "all";
let query = "";

const TYPE_LABEL = {
  link: "🔗 رابط",
  email: "✉️ إيميل",
  code: "💻 كود",
  phone: "📞 رقم",
  number: "🔢 رقم",
  text: "📝 نص",
};

function timeAgo(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return "دلوقتي";
  const m = Math.floor(s / 60);
  if (m < 60) return `من ${m} دقيقة`;
  const h = Math.floor(m / 60);
  if (h < 24) return `من ${h} ساعة`;
  const d = Math.floor(h / 24);
  return `من ${d} يوم`;
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => (toastEl.hidden = true), 1100);
}

async function save() {
  await chrome.storage.local.set({ items });
}

function visibleItems() {
  const q = query.trim().toLowerCase();
  return items.filter((i) => {
    if (activeFilter === "pinned" && !i.pinned) return false;
    if (activeFilter === "phone") {
      if (i.type !== "phone" && i.type !== "number") return false;
    } else if (activeFilter !== "all" && activeFilter !== "pinned" && i.type !== activeFilter) {
      return false;
    }
    if (q && !i.text.toLowerCase().includes(q)) return false;
    return true;
  });
}

function render() {
  const shown = visibleItems();
  listEl.textContent = "";
  emptyEl.hidden = shown.length > 0;

  for (const it of shown) {
    const li = document.createElement("li");
    li.className = `item ${it.type}${it.pinned ? " pinned" : ""}`;

    const text = document.createElement("div");
    text.className = "item-text";
    text.textContent = it.text;

    const meta = document.createElement("div");
    meta.className = "item-meta";

    const info = document.createElement("span");
    info.textContent = `${TYPE_LABEL[it.type] || TYPE_LABEL.text} · ${timeAgo(it.time)}${
      it.source ? " · " + it.source : ""
    }`;

    const tools = document.createElement("div");
    tools.className = "item-tools";

    const pinBtn = document.createElement("button");
    pinBtn.className = "tool pin" + (it.pinned ? " on" : "");
    pinBtn.textContent = "📌";
    pinBtn.title = it.pinned ? "إلغاء التثبيت" : "تثبيت";
    pinBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      it.pinned = !it.pinned;
      await save();
      render();
    });

    const delBtn = document.createElement("button");
    delBtn.className = "tool";
    delBtn.textContent = "✕";
    delBtn.title = "حذف";
    delBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      items = items.filter((x) => x.id !== it.id);
      await save();
      render();
    });

    tools.append(pinBtn, delBtn);
    meta.append(info, tools);
    li.append(text, meta);

    li.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(it.text);
        showToast("اتنسخ ✓");
      } catch (e) {
        showToast("مقدرتش أنسخ");
      }
    });

    listEl.appendChild(li);
  }
}

function renderPause() {
  statusEl.hidden = !paused;
  pauseBtn.textContent = paused ? "▶" : "⏸";
  pauseBtn.classList.toggle("on", paused);
}

searchEl.addEventListener("input", () => {
  query = searchEl.value;
  render();
});

filtersEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".chip");
  if (!btn) return;
  activeFilter = btn.dataset.filter;
  filtersEl.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === btn));
  render();
});

pauseBtn.addEventListener("click", async () => {
  paused = !paused;
  await chrome.storage.local.set({ paused });
  renderPause();
});

clearBtn.addEventListener("click", async () => {
  const removable = items.filter((i) => !i.pinned).length;
  if (!removable) return;
  if (!confirm(`هتمسح ${removable} عنصر (المثبّت هيفضل). متأكد؟`)) return;
  items = items.filter((i) => i.pinned);
  await save();
  render();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.items) {
    items = changes.items.newValue || [];
    render();
  }
});

(async function init() {
  const data = await chrome.storage.local.get(["items", "paused"]);
  items = data.items || [];
  paused = !!data.paused;
  renderPause();
  render();
})();
