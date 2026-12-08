(() => {
  /**
   * Demo contact → İzden Creative (makers).
   * Rewrites mailto / visible emails without touching form placeholders.
   */
  const EMAIL = "info@izdencreative.com";
  const PHONE = "+90 212 000 00 00";
  const PHONE_HREF = "tel:+902120000000";
  const WEB = "https://www.izdencreative.com";
  const EMAIL_RE =
    /[A-Z0-9._%+-]+@(?!izdencreative\.com)[A-Z0-9.-]+\.[A-Z]{2,}/gi;
  const PLACEHOLDER_RE =
    /(you@|sen@|siz@|ornek@|örnek@|name@|eposta@|example\.com|email\.com|mail\.com)/i;

  const rewriteAnchors = (root = document) => {
    root.querySelectorAll('a[href^="mailto:"]').forEach((a) => {
      const href = a.getAttribute("href") || "";
      if (/izdencreative\.com/i.test(href)) return;
      const q = href.includes("?") ? href.slice(href.indexOf("?")) : "";
      a.setAttribute("href", `mailto:${EMAIL}${q}`);
      if (EMAIL_RE.test(a.textContent || "") || /@/.test(a.textContent || "")) {
        a.textContent = EMAIL;
      }
      EMAIL_RE.lastIndex = 0;
    });

    root.querySelectorAll('a[href^="tel:"]').forEach((a) => {
      const href = a.getAttribute("href") || "";
      const text = a.textContent || "";
      if (/2120000000|212\s*000/.test(href.replace(/\s/g, ""))) return;
      if (/555|000\s*00|XXXX|\+1\s*415|\+971\s*4\s*000/i.test(href) || /555|000\s*00/i.test(text)) {
        a.setAttribute("href", PHONE_HREF);
        a.textContent = PHONE;
      }
    });
  };

  const rewriteTextNodes = (root = document.body) => {
    if (!root) return;
    const skip = "SCRIPT,STYLE,TEXTAREA,INPUT,CODE,PRE,NOSCRIPT";
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p || p.closest(skip)) return NodeFilter.FILTER_REJECT;
        if (!EMAIL_RE.test(node.nodeValue || "")) return NodeFilter.FILTER_REJECT;
        EMAIL_RE.lastIndex = 0;
        if (PLACEHOLDER_RE.test(node.nodeValue || "")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    while (walk.nextNode()) nodes.push(walk.currentNode);
    nodes.forEach((n) => {
      n.nodeValue = (n.nodeValue || "").replace(EMAIL_RE, EMAIL);
      EMAIL_RE.lastIndex = 0;
    });
  };

  const rewriteJsonLd = () => {
    document.querySelectorAll('script[type="application/ld+json"]').forEach((el) => {
      const raw = el.textContent || "";
      if (!EMAIL_RE.test(raw)) return;
      EMAIL_RE.lastIndex = 0;
      el.textContent = raw.replace(EMAIL_RE, EMAIL);
      EMAIL_RE.lastIndex = 0;
    });
  };

  const rewriteForms = () => {
    document.querySelectorAll("form[action^='mailto:']").forEach((f) => {
      const action = f.getAttribute("action") || "";
      if (/izdencreative\.com/i.test(action)) return;
      f.setAttribute("action", `mailto:${EMAIL}`);
    });
  };

  const run = () => {
    rewriteAnchors();
    rewriteTextNodes();
    rewriteJsonLd();
    rewriteForms();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }
  window.addEventListener("load", run, { once: true });

  // Late SPA / Next hydration (niche, peak, etc.)
  const mo = new MutationObserver(() => {
    run();
  });
  if (document.documentElement) {
    mo.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    setTimeout(() => mo.disconnect(), 8000);
  }
})();
