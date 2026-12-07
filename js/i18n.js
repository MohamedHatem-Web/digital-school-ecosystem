// ==========================================================================
// DIGITAL SCHOOL ECOSYSTEM (VANILLA EDITION)
// Bilingual Arabic (RTL) / English (LTR) Runtime Engine
// ==========================================================================

import { AR_TO_EN_DICT, PATTERN_RULES } from './i18n-dict.js';
import { AR_TO_EN_DASH_DICT } from './i18n-dict-dash.js';

const FULL_DICT = { ...AR_TO_EN_DICT, ...AR_TO_EN_DASH_DICT };

const STORAGE_KEY = 'dse_lang';
const ORIGINAL_TEXT = new WeakMap();
const ORIGINAL_ATTRS = new WeakMap();
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'SVG', 'TEXTAREA']);

export let currentLang = readSavedLang();

let observer = null;
let isApplying = false;
let scheduledFrame = null;

function readSavedLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

function saveLang(lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage restriction
  }
}

export function getCurrentLanguage() {
  return currentLang;
}

export function t(arOrKey, enFallback = '') {
  if (currentLang === 'ar') return arOrKey;
  if (enFallback) return enFallback;
  return translateString(arOrKey, 'en');
}

function normalizeSpace(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

export function translateString(rawText, targetLang = currentLang) {
  if (targetLang !== 'en' || !rawText) return rawText;
  const str = String(rawText);
  const trimmed = str.trim();
  if (!trimmed) return rawText;

  // Preserve leading/trailing whitespace
  const leading = str.match(/^\s*/)?.[0] || '';
  const trailing = str.match(/\s*$/)?.[0] || '';

  // 1. Exact trimmed match
  if (Object.prototype.hasOwnProperty.call(FULL_DICT, trimmed)) {
    return `${leading}${FULL_DICT[trimmed]}${trailing}`;
  }

  // 2. Normalized whitespace match
  const normalized = normalizeSpace(trimmed);
  if (Object.prototype.hasOwnProperty.call(FULL_DICT, normalized)) {
    return `${leading}${FULL_DICT[normalized]}${trailing}`;
  }

  // 3. Pattern-based translations (counts, greetings, dates, status prefixes)
  for (const [regex, replacer] of PATTERN_RULES) {
    if (regex.test(normalized)) {
      const replaced = normalized.replace(regex, replacer);
      return `${leading}${replaced}${trailing}`;
    }
  }

  return rawText;
}

function shouldSkipElement(el) {
  if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.hasAttribute('data-no-i18n')) return true;
  if (el.classList?.contains('lang-toggle-btn')) return true;
  return false;
}

function processTextNode(node) {
  if (!node || !node.parentElement) return;
  if (shouldSkipElement(node.parentElement)) return;

  if (!ORIGINAL_TEXT.has(node)) {
    ORIGINAL_TEXT.set(node, node.nodeValue);
  }
  const original = ORIGINAL_TEXT.get(node);
  if (!original || !original.trim()) return;

  const nextVal = currentLang === 'en' ? translateString(original, 'en') : original;
  if (node.nodeValue !== nextVal) {
    node.nodeValue = nextVal;
  }
}

function processAttributes(el) {
  if (shouldSkipElement(el)) return;
  const attrs = ['placeholder', 'title', 'aria-label'];
  if (el.tagName === 'INPUT' && (el.type === 'submit' || el.type === 'button' || el.type === 'reset')) {
    attrs.push('value');
  }

  let saved = ORIGINAL_ATTRS.get(el);
  if (!saved) {
    saved = {};
    ORIGINAL_ATTRS.set(el, saved);
  }

  for (const attr of attrs) {
    if (!el.hasAttribute(attr)) continue;
    if (!(attr in saved)) {
      saved[attr] = el.getAttribute(attr);
    }
    const orig = saved[attr];
    const nextVal = currentLang === 'en' ? translateString(orig, 'en') : orig;
    if (el.getAttribute(attr) !== nextVal) {
      el.setAttribute(attr, nextVal);
    }
  }
}

export function translateSubtree(root = document.body) {
  if (!root) return;
  isApplying = true;
  try {
    if (root === document.body) {
      if (!ORIGINAL_TEXT.has(document)) {
        ORIGINAL_TEXT.set(document, document.title);
      }
      const origTitle = ORIGINAL_TEXT.get(document);
      const nextTitle = currentLang === 'en' ? translateString(origTitle, 'en') : origTitle;
      if (document.title !== nextTitle) document.title = nextTitle;
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          return shouldSkipElement(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    if (root.nodeType === Node.ELEMENT_NODE) {
      processAttributes(root);
    }

    let current = walker.nextNode();
    while (current) {
      if (current.nodeType === Node.TEXT_NODE) {
        processTextNode(current);
      } else if (current.nodeType === Node.ELEMENT_NODE) {
        processAttributes(current);
      }
      current = walker.nextNode();
    }
  } finally {
    isApplying = false;
  }
}

function updateToggleButtons() {
  document.querySelectorAll('.lang-toggle-btn').forEach((btn) => {
    if (currentLang === 'en') {
      btn.textContent = 'عربي';
      btn.setAttribute('title', 'التبديل إلى العربية');
      btn.setAttribute('aria-label', 'Switch to Arabic');
    } else {
      btn.textContent = 'EN';
      btn.setAttribute('title', 'Switch to English');
      btn.setAttribute('aria-label', 'Switch to English');
    }
    btn.dataset.lang = currentLang;
  });
}

function ensureLangToggleStyle() {
  if (document.getElementById('dse-lang-toggle-style')) return;
  const style = document.createElement('style');
  style.id = 'dse-lang-toggle-style';
  style.textContent = `
    .lang-toggle-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 44px;
      height: 38px;
      padding: 0 10px;
      border-radius: 999px;
      border: 1px solid rgba(148, 163, 184, 0.35);
      background: rgba(15, 23, 42, 0.06);
      color: inherit;
      font-family: inherit;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.03em;
      cursor: pointer;
      flex-shrink: 0;
      transition: background-color .18s ease, border-color .18s ease, transform .15s ease;
    }
    html[data-theme="dark"] .lang-toggle-btn {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(148, 163, 184, 0.3);
      color: #f8fafc;
    }
    .lang-toggle-btn:hover {
      border-color: #3b82f6;
      background: rgba(37, 99, 235, 0.14);
      transform: translateY(-1px);
    }
    @media (max-width: 480px) {
      .lang-toggle-btn {
        min-width: 38px;
        height: 34px;
        padding: 0 8px;
        font-size: 11px;
      }
    }
  `;
  document.head.appendChild(style);
}

export function injectLanguageToggle() {
  if (typeof document === 'undefined' || !document.body) return;
  if (document.querySelector('.lang-toggle-btn')) {
    updateToggleButtons();
    return;
  }

  ensureLangToggleStyle();

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'dse-lang-toggle';
  btn.className = 'lang-toggle-btn';
  btn.setAttribute('data-no-i18n', 'true');
  btn.addEventListener('click', toggleLanguage);

  // Preferred header targets (public site, platform root, login, verify, dashboards)
  const target =
    document.querySelector('.header-cta-group') ||
    document.querySelector('.topbar-end') ||
    document.querySelector('.topbar-actions') ||
    document.querySelector('.dash-topbar-actions') ||
    document.querySelector('.verify-top-bar') ||
    document.querySelector('.login-top-bar');

  if (target) {
    const themeBtn = target.querySelector('.theme-toggle-btn, #theme-toggle-btn, #login-theme-toggle, #verify-theme-toggle');
    if (themeBtn) {
      themeBtn.insertAdjacentElement('afterend', btn);
    } else if (target.classList.contains('topbar-end')) {
      target.prepend(btn);
    } else {
      target.prepend(btn);
    }
  } else {
    // Fallback floating pill for standalone pages (e.g. verify.html / login.html without action bar)
    const themeBtn = document.querySelector('#verify-theme-toggle, #login-theme-toggle, .theme-toggle-btn');
    if (themeBtn && themeBtn.parentElement) {
      themeBtn.insertAdjacentElement('afterend', btn);
    } else {
      btn.style.position = 'fixed';
      btn.style.top = '14px';
      btn.style.insetInlineEnd = '14px';
      btn.style.zIndex = '1200';
      document.body.appendChild(btn);
    }
  }

  updateToggleButtons();
}

function startObserver() {
  if (observer || typeof MutationObserver === 'undefined' || !document.body) return;
  observer = new MutationObserver(() => {
    if (isApplying || currentLang !== 'en') return;
    if (scheduledFrame) return;
    scheduledFrame = requestAnimationFrame(() => {
      scheduledFrame = null;
      if (currentLang === 'en') {
        translateSubtree(document.body);
      }
    });
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  });
}

export function applyLanguage(lang = currentLang) {
  currentLang = lang === 'en' ? 'en' : 'ar';
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === 'en' ? 'ltr' : 'rtl';
  document.documentElement.setAttribute('data-lang', currentLang);
  saveLang(currentLang);

  if (document.body) {
    injectLanguageToggle();
    translateSubtree(document.body);
    startObserver();
  }
  updateToggleButtons();
}

export function setLanguage(lang) {
  applyLanguage(lang);
  window.dispatchEvent(new CustomEvent('dse:language-changed', { detail: { lang: currentLang } }));
}

export function toggleLanguage() {
  setLanguage(currentLang === 'ar' ? 'en' : 'ar');
}

export function initI18n() {
  applyLanguage(currentLang);
}
