// بيلتقط أي نسخ أو قص في الصفحة ويبعته للـ background
(function () {
  function getSelectedText() {
    const active = document.activeElement;
    if (
      active &&
      (active.tagName === "TEXTAREA" ||
        (active.tagName === "INPUT" && active.type !== "password"))
    ) {
      try {
        return active.value.substring(active.selectionStart, active.selectionEnd);
      } catch (e) {
        return "";
      }
    }
    // تجاهل حقول الباسورد تمامًا
    if (active && active.tagName === "INPUT" && active.type === "password") return "";
    const sel = window.getSelection();
    return sel ? sel.toString() : "";
  }

  function onCopy() {
    const text = getSelectedText();
    if (text && text.trim()) {
      try {
        chrome.runtime.sendMessage({ type: "copied", text });
      } catch (e) {
        // الإضافة اتحدثت أو اتقفلت، تجاهل
      }
    }
  }

  document.addEventListener("copy", onCopy, true);
  document.addEventListener("cut", onCopy, true);
})();
