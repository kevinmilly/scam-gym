// In-page layout checks. detectIssues runs inside the browser (page.evaluate),
// so it must stay self-contained. It tags offending elements with
// data-audit-issue so the screenshot can outline them.

export function detectIssues() {
  const issues = [];
  const vw = document.documentElement.clientWidth;
  const MAX_PER_TYPE = 25;
  const counts = {};
  let tagSeq = 0;

  const path = (el) => {
    const parts = [];
    let n = el;
    while (n && n.nodeType === 1 && parts.length < 4 && n !== document.body) {
      let p = n.tagName.toLowerCase();
      if (n.id) { p += "#" + n.id; parts.unshift(p); break; }
      const cls = (n.getAttribute("class") || "").split(/\s+/).filter((c) => c && !c.includes(":") && c.length < 20).slice(0, 2);
      if (cls.length) p += "." + cls.join(".");
      parts.unshift(p);
      n = n.parentElement;
    }
    return parts.join(" > ");
  };
  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  };
  const pinned = (el) => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const p = getComputedStyle(n).position;
      if (p === "fixed" || p === "sticky") return n;
    }
    return null;
  };
  const inOverlay = (el) => {
    for (let n = el, i = 0; n && n !== document.body && i < 4; n = n.parentElement, i++) {
      if (getComputedStyle(n).position === "absolute") return true;
    }
    return false;
  };
  const alpha = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return c === "transparent" ? 0 : 1;
    const parts = m[1].split(/[,\s/]+/).filter(Boolean);
    return parts.length > 3 ? Number(parts[3]) : 1;
  };
  const isCard = (el) => {
    const s = getComputedStyle(el);
    if (parseFloat(s.borderTopLeftRadius) < 6) return false;
    const r = el.getBoundingClientRect();
    if (r.width >= vw - 2 && r.height > window.innerHeight) return false; // page-level wrapper
    return alpha(s.backgroundColor) > 0.05 || s.backgroundImage !== "none" || parseFloat(s.borderTopWidth) > 0 || s.boxShadow !== "none";
  };
  const add = (type, el, detail, text) => {
    counts[type] = (counts[type] || 0) + 1;
    if (counts[type] > MAX_PER_TYPE) return;
    const tag = "a" + ++tagSeq;
    if (el) el.setAttribute("data-audit-issue", (el.getAttribute("data-audit-issue") || "") + " " + tag);
    issues.push({ type, tag, selector: el ? path(el) : null, detail, text: (text || "").trim().replace(/\s+/g, " ").slice(0, 80) });
  };

  // 1. Page scrolls sideways
  const sw = document.documentElement.scrollWidth;
  if (sw > vw + 1) {
    let widest = null, max = vw;
    for (const el of document.body.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.right > max + 1 && visible(el)) { max = r.right; widest = el; }
    }
    add("page-sideways-scroll", widest, `page is ${sw}px wide in a ${vw}px viewport`, widest?.innerText);
  }

  // 2. Text outside its card, off screen, or clipped by an overflow:hidden box
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const txt = node.textContent || "";
    if (txt.trim().length < 2) continue;
    const el = node.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    if (el.closest("[aria-hidden='true'], script, style, noscript")) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
    if (!rects.length) continue;
    const box = rects.reduce((a, r) => ({ left: Math.min(a.left, r.left), right: Math.max(a.right, r.right), top: Math.min(a.top, r.top), bottom: Math.max(a.bottom, r.bottom) }), { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity });

    let clippedBy = null, intended = false, card = null;
    for (let anc = el; anc && anc !== document.body; anc = anc.parentElement) {
      const s2 = getComputedStyle(anc);
      const r = anc.getBoundingClientRect();
      const out = box.right > r.right + 1.5 || box.left < r.left - 1.5 || box.bottom > r.bottom + 1.5 || box.top < r.top - 1.5;
      if (!out) { if (!card && anc !== el && isCard(anc)) card = { anc, out: false }; continue; }
      if (/(hidden|clip|auto|scroll)/.test(s2.overflowX + s2.overflowY)) {
        intended = /(auto|scroll)/.test(s2.overflowX + s2.overflowY) || s2.webkitLineClamp !== "none" || s2.textOverflow === "ellipsis" || getComputedStyle(el).textOverflow === "ellipsis";
        clippedBy = anc; break;
      }
      if (!card && anc !== el && isCard(anc)) card = { anc, out: true, r };
    }
    if (clippedBy) {
      if (!intended) { seen.add(el); add("text-clipped", el, `text cut off by ${path(clippedBy)}`, txt); }
      continue;
    }
    if (card && card.out) {
      const r = card.r;
      seen.add(el); add("text-outside-card", el, `text extends ${Math.round(Math.max(box.right - r.right, r.left - box.left, box.bottom - r.bottom, r.top - box.top))}px outside its card (${path(card.anc)})`, txt);
      continue;
    }
    if (box.right > vw + 1 || box.left < -1) {
      seen.add(el); add("text-off-screen", el, `text spans x ${Math.round(box.left)}–${Math.round(box.right)} in a ${vw}px viewport`, txt);
    }
  }

  // 3. Overlapping text blocks (leaf text elements that are not nested)
  const leaves = [...document.body.querySelectorAll("p, span, h1, h2, h3, h4, li, button, a, label, div")]
    .filter((el) => visible(el) && [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim().length > 1))
    .slice(0, 400)
    .map((el) => ({ el, r: el.getBoundingClientRect() }));
  for (let i = 0; i < leaves.length; i++) {
    for (let j = i + 1; j < leaves.length; j++) {
      const a = leaves[i], b = leaves[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w <= 2 || h <= 2) continue;
      const small = Math.min(a.r.width * a.r.height, b.r.width * b.r.height);
      if ((w * h) / small < 0.25) continue;
      if (pinned(a.el) || pinned(b.el) || inOverlay(a.el) || inOverlay(b.el)) continue; // pinned bars and overlays are checked separately
      add("text-overlap", a.el, `overlaps "${(b.el.innerText || "").trim().slice(0, 40)}" (${path(b.el)})`, a.el.innerText);
    }
  }

  // 3b. At the very bottom of the page, nothing should stay hidden under a pinned bottom bar
  {
    const y0 = window.scrollY;
    window.scrollTo(0, document.documentElement.scrollHeight);
    const bars = [...document.body.querySelectorAll("*")].filter((el) => {
      const s3 = getComputedStyle(el);
      if (s3.position !== "fixed" && s3.position !== "sticky") return false;
      const r = el.getBoundingClientRect();
      return visible(el) && r.bottom >= window.innerHeight - 2 && r.height < window.innerHeight * 0.5 && r.width > vw * 0.5;
    });
    const barTop = Math.min(...bars.map((b) => b.getBoundingClientRect().top), window.innerHeight);
    if (bars.length) {
      for (const el of document.body.querySelectorAll("p, h1, h2, h3, li, button, a, label, span")) {
        if (!visible(el) || pinned(el)) continue;
        if (![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim().length > 1) && el.tagName !== "BUTTON") continue;
        const r = el.getBoundingClientRect();
        if (r.bottom > barTop + 4 && r.top < window.innerHeight) {
          add("hidden-under-bottom-bar", el, `at the end of the page, ${Math.round(r.bottom - barTop)}px is still covered by a pinned bottom bar`, el.innerText);
        }
      }
    }
    window.scrollTo(0, y0);
  }

  // 4. Small tap targets (inline links inside sentences are exempt)
  for (const el of document.body.querySelectorAll("button, a[href], [role=button], input:not([type=hidden]), select, summary")) {
    if (!visible(el) || el.disabled) continue;
    const r = el.getBoundingClientRect();
    const inline = el.tagName === "A" && getComputedStyle(el).display === "inline" && el.parentElement && (el.parentElement.innerText || "").length > (el.innerText || "").length + 20;
    if (inline) continue;
    if (r.width < 44 || r.height < 44) {
      add("small-tap-target", el, `${Math.round(r.width)}×${Math.round(r.height)}px (aim for 48×48 on Android, 44×44 minimum)`, el.innerText || el.getAttribute("aria-label") || el.getAttribute("title"));
    }
  }

  // 5. Broken images and media
  for (const img of document.images) {
    if (visible(img) && img.complete && img.naturalWidth === 0) add("broken-image", img, `failed to load ${img.currentSrc || img.src}`, img.alt);
  }
  for (const m of document.querySelectorAll("audio, video")) {
    if (m.error) add("broken-media", m, `media error ${m.error.code} for ${m.currentSrc || m.src}`);
  }

  // 6. Blank screen
  if ((document.body.innerText || "").trim().length < 20) add("blank-screen", null, "almost no visible text");

  const truncated = Object.entries(counts).filter(([, n]) => n > MAX_PER_TYPE).map(([t, n]) => `${t}: ${n} total, first ${MAX_PER_TYPE} listed`);
  return { issues, truncated };
}

export const HIGHLIGHT_CSS = `[data-audit-issue]{outline:3px solid #ff00aa !important;outline-offset:1px !important;}`;
