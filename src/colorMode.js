import { useSyncExternalStore } from "react";

// index.html sets data-mode before first paint, from the same key, so the page
// never flashes the wrong colours. Until someone picks a mode the site follows
// their device.
const KEY = "color-mode";
const deviceDark = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();

function getMode() {
  return document.documentElement.dataset.mode === "dark" ? "dark" : "light";
}

function apply(mode) {
  document.documentElement.dataset.mode = mode;
  // Phones tint the browser's own bars with this
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(
    document.documentElement,
  )
    .getPropertyValue("--bg")
    .trim();
  listeners.forEach((listener) => listener());
}

// Storage can throw (blocked cookies, some private modes)
function savedMode() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

deviceDark.addEventListener("change", (event) => {
  if (!savedMode()) apply(event.matches ? "dark" : "light");
});

export function setMode(mode) {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // Not remembered this time; the switch itself still works
  }
  apply(mode);
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useColorMode() {
  return useSyncExternalStore(subscribe, getMode);
}
