"use client";

import { useSyncExternalStore } from "react";
import { billedDays, estimateTotalCents, lineBilledDays, lineTotalCents, rentalDays } from "@/lib/pricing";
import { useDurationGrid } from "./duration-grid";

export type CartItem = {
  productId: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  /** Display only: the server re-reads prices when the request is submitted. */
  dailyPriceCents: number;
  quantity: number;
  stock: number;
  /** false when the product's duration discount is turned off; missing = on (older carts). */
  degressive?: boolean;
};

export type DeliveryMode = "delivery" | "pickup";

export type CartState = {
  items: CartItem[];
  startDate: string | null;
  endDate: string | null;
  deliveryMode: DeliveryMode;
};

const KEY = "esil-cart-v1";
const EMPTY: CartState = { items: [], startDate: null, endDate: null, deliveryMode: "delivery" };

let state: CartState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function sanitize(value: unknown): CartState {
  if (!value || typeof value !== "object") return EMPTY;
  const v = value as Partial<CartState>;
  const items = Array.isArray(v.items)
    ? v.items.filter(
        (i): i is CartItem =>
          !!i &&
          typeof i.productId === "string" &&
          typeof i.name === "string" &&
          Number.isInteger(i.quantity) &&
          i.quantity > 0 &&
          Number.isInteger(i.dailyPriceCents),
      )
    : [];
  const date = (d: unknown) => (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null);
  return {
    items,
    startDate: date(v.startDate),
    endDate: date(v.endDate),
    deliveryMode: v.deliveryMode === "pickup" ? "pickup" : "delivery",
  };
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    state = raw ? sanitize(JSON.parse(raw)) : EMPTY;
  } catch {
    state = EMPTY;
  }
}

/** Current state, loaded from storage first: actions may run before any component read the cart. */
function current(): CartState {
  load();
  return state;
}

function commit(next: CartState) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode / quota: the cart still works for this tab.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    loaded = false;
    load();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const getSnapshot = () => {
  load();
  return state;
};
const getServerSnapshot = () => EMPTY;

const addListeners = new Set<() => void>();
/** Notified on every cartActions.add: the assistant counts the adds made while it is open. Returns the unsubscribe. */
export function onCartAdd(listener: () => void): () => void {
  addListeners.add(listener);
  return () => { addListeners.delete(listener); };
}

const clampQuantity = (quantity: number, stock: number) =>
  Math.max(1, Math.min(Math.floor(quantity), Math.max(stock, 1)));

export const cartActions = {
  /** Current cart, for code outside React (the assistant sends it with each message). */
  read: current,
  add(item: Omit<CartItem, "quantity">, quantity: number) {
    const existing = current().items.find((i) => i.productId === item.productId);
    const items = existing
      ? current().items.map((i) =>
          i.productId === item.productId
            ? { ...i, ...item, quantity: clampQuantity(i.quantity + quantity, item.stock) }
            : i,
        )
      : [...current().items, { ...item, quantity: clampQuantity(quantity, item.stock) }];
    commit({ ...current(), items });
    addListeners.forEach((listener) => listener());
  },
  setQuantity(productId: string, quantity: number) {
    commit({
      ...current(),
      items: current().items.map((i) =>
        i.productId === productId ? { ...i, quantity: clampQuantity(quantity, i.stock) } : i,
      ),
    });
  },
  remove(productId: string) {
    commit({ ...current(), items: current().items.filter((i) => i.productId !== productId) });
  },
  /** Applies fresh prices/stock from the server and drops products that disappeared. */
  refresh(fresh: Map<string, { dailyPriceCents: number; stock: number; name: string; degressive: boolean }>) {
    commit({
      ...current(),
      items: current().items
        .filter((i) => fresh.has(i.productId))
        .map((i) => {
          const f = fresh.get(i.productId)!;
          return { ...i, ...f, quantity: clampQuantity(i.quantity, f.stock) };
        }),
    });
  },
  setDeliveryMode(deliveryMode: DeliveryMode) {
    commit({ ...current(), deliveryMode });
  },
  setPeriod(startDate: string | null, endDate: string | null) {
    commit({ ...current(), startDate, endDate });
  },
  clear() {
    commit(EMPTY);
  },
};

export function useCart() {
  const cart = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const grid = useDurationGrid();
  const days =
    cart.startDate && cart.endDate ? rentalDays(cart.startDate, cart.endDate) : null;
  return {
    ...cart,
    days,
    count: cart.items.reduce((n, i) => n + i.quantity, 0),
    /** Billed days after the duration discount (e.g. 7 days billed 3.5). */
    billedDays: days ? billedDays(days, grid) : null,
    estimateCents: days ? estimateTotalCents(cart.items, days, grid) : null,
    /** Same estimate without the duration discount, to show what the customer saves. */
    fullPriceCents: days ? estimateTotalCents(cart.items, days) : null,
    dailyTotalCents: estimateTotalCents(cart.items, 1),
    /** Estimate of one line over the chosen period, or its daily price without dates. */
    itemTotalCents: (i: CartItem) =>
      lineTotalCents(i.quantity, i.dailyPriceCents, days ? lineBilledDays(days, grid, i.degressive) : 1),
  };
}
