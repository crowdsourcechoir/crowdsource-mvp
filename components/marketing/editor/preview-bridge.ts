const PREVIEW_BRIDGE_SOURCE = `(function () {
  var interactive = __INTERACTIVE__;
  var token = /(?:^|\\s)csc-sec-([A-Za-z0-9_-]+)/;
  var queued = 0;
  var lastField = null;
  var savedRange = null;
  function post(message) {
    parent.postMessage(Object.assign({ source: "csc-email-preview" }, message), "*");
  }
  function sectionIdFrom(node) {
    var el = node;
    while (el && el !== document.body) {
      if (el.getAttribute) {
        var attr = el.getAttribute("data-csc-section");
        if (attr) return attr;
      }
      var match = String(el.className || "").match(token);
      if (match) return match[1].replace(/-outlook$/, "");
      el = el.parentElement;
    }
    return "";
  }
  function fieldEl(node) {
    var el = node && node.nodeType === 1 ? node : node && node.parentElement;
    while (el && el !== document.body) {
      if (el.classList && el.classList.contains("csc-edit")) return el;
      el = el.parentElement;
    }
    return null;
  }
  function measure() {
    var map = new Map();
    var nodes = document.querySelectorAll('[class*="csc-sec-"]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var match = String(el.className || "").match(token);
      if (!match) continue;
      var id = match[1].replace(/-outlook$/, "");
      var rect = el.getBoundingClientRect();
      var top = rect.top + window.scrollY;
      var height = rect.height;
      var prev = map.get(id);
      if (!prev || height > prev.height) map.set(id, { id: id, top: top, height: height });
    }
    var boxes = [];
    map.forEach(function (box) { boxes.push(box); });
    var height = Math.max(
      document.documentElement ? document.documentElement.scrollHeight : 0,
      document.body ? document.body.scrollHeight : 0
    );
    post({ type: "layout", height: height, boxes: boxes });
  }
  function schedule() {
    if (queued) return;
    queued = requestAnimationFrame(function () {
      queued = 0;
      measure();
    });
  }
  function placeholderText(el) {
    return el.getAttribute("data-csc-placeholder") || "";
  }
  function isPlaceholder(el) {
    return el.classList.contains("csc-placeholder") || el.textContent.trim() === placeholderText(el);
  }
  function nearestBlock(node) {
    var el = node && node.nodeType === 1 ? node : node && node.parentElement;
    while (el && el !== document.body) {
      if (lastField && el === lastField) return null;
      if (el.tagName && /^(P|LI|H1|H2|H3|H4|DIV)$/.test(el.tagName)) return el;
      el = el.parentElement;
    }
    return null;
  }
  function blockStyle(el) {
    var sel = document.getSelection();
    var node = sel && sel.anchorNode && el && el.contains(sel.anchorNode) ? sel.anchorNode : el;
    var block = nearestBlock(node);
    var styled = block || el;
    return styled && styled.getAttribute ? (styled.getAttribute("data-csc-style") || "") : "";
  }
  function styleTarget(el) {
    var sel = document.getSelection();
    var node = sel && sel.rangeCount && sel.anchorNode && el.contains(sel.anchorNode) ? sel.anchorNode : el;
    var block = nearestBlock(node);
    if (block) return block;
    var p = document.createElement("p");
    while (el.firstChild) p.appendChild(el.firstChild);
    if (!p.childNodes.length) p.appendChild(document.createTextNode(""));
    el.appendChild(p);
    return p;
  }
  function payload(el) {
    var rich = el.getAttribute("data-csc-rich") === "1";
    return {
      sectionId: el.getAttribute("data-csc-section") || sectionIdFrom(el),
      field: el.getAttribute("data-csc-field") || "",
      text: isPlaceholder(el) ? "" : (el.innerText || ""),
      html: isPlaceholder(el) ? "" : el.innerHTML,
      href: el.getAttribute("data-csc-href"),
      rich: rich,
      style: blockStyle(el)
    };
  }
  function selectSection(id) {
    var current = document.querySelectorAll(".csc-selected");
    for (var i = 0; i < current.length; i++) current[i].classList.remove("csc-selected");
    if (!id) return;
    var nodes = document.querySelectorAll('[class*="csc-sec-"]');
    for (var n = 0; n < nodes.length; n++) {
      var match = String(nodes[n].className || "").match(token);
      if (match && match[1].replace(/-outlook$/, "") === id) nodes[n].classList.add("csc-selected");
    }
    schedule();
  }
  function scrubLeak(el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var node;
    var changed = false;
    while ((node = walker.nextNode())) {
      var value = node.nodeValue || "";
      if (!/word-spacing|cspan\\s+style/i.test(value)) continue;
      node.nodeValue = value
        .replace(/c?span\\s+style\\s*=\\s*["'][^"']*["']\\s*>/gi, "")
        .replace(/<\\/?span>/gi, "")
        .replace(/\\/span>/gi, "");
      changed = true;
    }
    return changed;
  }
  function focusField(el) {
    if (!interactive) return;
    lastField = el;
    el.setAttribute("contenteditable", "true");
    if (isPlaceholder(el)) {
      el.classList.remove("csc-placeholder");
      el.textContent = "";
    } else if (scrubLeak(el)) {
      post(Object.assign({ type: "input" }, payload(el)));
    }
    el.focus();
  }
  if (interactive) {
    document.addEventListener("click", function (event) {
      var anchor = event.target.closest ? event.target.closest("a") : null;
      if (anchor) event.preventDefault();
      var image = event.target.closest ? event.target.closest("img") : null;
      if (image && sectionIdFrom(image) === "logo") {
        selectSection("logo");
        post({ type: "select", sectionId: "logo" });
        return;
      }
      if (image) {
        var cell = image.closest("[class*='csc-photo']");
        var indexMatch = cell ? String(cell.className || "").match(/csc-photo-(\\d+)/) : null;
        post({ type: "image", sectionId: sectionIdFrom(image), index: indexMatch ? Number(indexMatch[1]) : 0 });
        selectSection(sectionIdFrom(image));
        return;
      }
      var imagePromptEl = event.target.closest ? event.target.closest("[data-csc-field='image']") : null;
      if (imagePromptEl) {
        post({ type: "image", sectionId: imagePromptEl.getAttribute("data-csc-section") || sectionIdFrom(imagePromptEl), index: 0 });
        selectSection(imagePromptEl.getAttribute("data-csc-section") || sectionIdFrom(imagePromptEl));
        return;
      }
      var field = fieldEl(event.target);
      if (!field && anchor && anchor.querySelector) field = anchor.querySelector(".csc-edit");
      if (!field) {
        var id = sectionIdFrom(event.target);
        if (id) {
          selectSection(id);
          post({ type: "select", sectionId: id });
        }
        return;
      }
      focusField(field);
      selectSection(field.getAttribute("data-csc-section") || sectionIdFrom(field));
      var box = field.getBoundingClientRect();
      post(Object.assign({ type: "select", x: box.left, y: box.top, width: box.width }, payload(field)));
    });
    document.addEventListener("input", function (event) {
      var field = fieldEl(event.target);
      if (!field) return;
      post(Object.assign({ type: "input" }, payload(field)));
    });
    document.addEventListener("focusout", function (event) {
      var field = fieldEl(event.target);
      if (!field) return;
      if (!field.textContent.trim()) {
        field.classList.add("csc-placeholder");
        field.textContent = placeholderText(field);
      }
      post(Object.assign({ type: "commit" }, payload(field)));
    });
    document.addEventListener("selectionchange", function () {
      var sel = document.getSelection();
      if (!sel || !sel.rangeCount || !lastField) return;
      var node = sel.anchorNode;
      if (node && lastField.contains(node)) savedRange = sel.getRangeAt(0).cloneRange();
    });
    document.addEventListener("mouseover", function (event) {
      post({ type: "hover", sectionId: sectionIdFrom(event.target) });
    });
    document.addEventListener("keydown", function (event) {
      var meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "z") {
        event.preventDefault();
        post({ type: event.shiftKey ? "redo" : "undo" });
      } else if (event.key === "Escape") {
        post({ type: "escape" });
      }
    });
  }
  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.source !== "csc-email-editor") return;
    if (data.type === "select") selectSection(data.id || "");
    if (data.type === "focus" && data.field) {
      selectSection(data.id || "");
      var fields = document.querySelectorAll('[data-csc-field="' + data.field + '"]');
      for (var f = 0; f < fields.length; f++) {
        var node = fields[f];
        if (node.closest && node.closest(".csc-selected")) {
          focusField(node);
          break;
        }
      }
    }
    if (data.type === "command" && interactive) {
      var active = document.activeElement;
      var el = active && active.classList && active.classList.contains("csc-edit") ? active : lastField;
      if (!el) return;
      el.focus();
      if (savedRange) {
        var sel = document.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(savedRange);
        }
      }
      if (data.name === "bold") document.execCommand("bold");
      else if (data.name === "italic") document.execCommand("italic");
      else if (data.name === "underline") document.execCommand("underline");
      else if (data.name === "list") document.execCommand("insertUnorderedList");
      else if (data.name === "paragraph") document.execCommand("insertParagraph");
      else if (data.name === "style" && data.value) {
        var block = styleTarget(el);
        block.setAttribute("data-csc-style", data.value);
        if (data.css) block.setAttribute("style", data.css);
      }
      else if (data.name === "link" && data.href) document.execCommand("createLink", false, data.href);
      else if (data.name === "unlink") document.execCommand("unlink");
      else if (data.name === "color") {
        document.execCommand("styleWithCSS", false, true);
        if (data.value) document.execCommand("foreColor", false, data.value);
        else {
          var painted = el.querySelectorAll("span, font");
          for (var c = painted.length - 1; c >= 0; c--) {
            var node = painted[c];
            var style = node.getAttribute("style") || "";
            if (!/color\\s*:/i.test(style) && !node.getAttribute("color") && !node.getAttribute("data-csc-color")) continue;
            var parent = node.parentNode;
            if (!parent) continue;
            while (node.firstChild) parent.insertBefore(node.firstChild, node);
            parent.removeChild(node);
          }
        }
        document.execCommand("styleWithCSS", false, false);
      }
      post(Object.assign({ type: "input" }, payload(el)));
    }
  });
  window.addEventListener("load", schedule);
  window.addEventListener("resize", schedule);
  if (window.ResizeObserver) new ResizeObserver(schedule).observe(document.documentElement);
  var images = document.getElementsByTagName("img");
  for (var n = 0; n < images.length; n++) {
    if (!images[n].complete) images[n].addEventListener("load", schedule);
  }
  schedule();
})();`;

/** Injects the editor bridge into compiled preview HTML. Sends stay free of it. */
export function editorPreviewHtml(html: string, interactive = true): string {
  if (!html.trim()) return "";
  const source = PREVIEW_BRIDGE_SOURCE.replace("__INTERACTIVE__", interactive ? "true" : "false");
  const tag = `<script>${source}</script>`;
  const marker = "</body>";
  const at = html.lastIndexOf(marker);
  if (at === -1) return `${html}${tag}`;
  return `${html.slice(0, at)}${tag}${html.slice(at)}`;
}
