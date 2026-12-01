"use client";
import { openDB, type IDBPDatabase } from "idb";

/**
 * A copy of the store's product list kept on the phone (IndexedDB), refreshed every time the
 * Sell page loads online. It lets search, barcode lookup and "type the order" keep working
 * with no signal. Prices and stock here are a snapshot; the server stays the source of truth.
 */
export interface CatalogProduct {
  id: string;
  name: string;
  unit: string;
  priceCentavos: number;
  costCentavos: number;
  stock: number;
  category: string | null;
  barcodes: string[];
}

interface CatalogRow {
  storeId: string;
  savedAt: string;
  products: CatalogProduct[];
}

let dbp: Promise<IDBPDatabase> | null = null;
function db() {
  dbp ??= openDB("kwaderno-catalog", 1, {
    upgrade(d) {
      d.createObjectStore("catalog", { keyPath: "storeId" });
    },
  });
  return dbp;
}

export async function saveCatalog(storeId: string, products: CatalogProduct[]) {
  try {
    await (await db()).put("catalog", { storeId, savedAt: new Date().toISOString(), products } satisfies CatalogRow);
  } catch {
    /* private mode / storage full: offline search just won't be available */
  }
}

export async function loadCatalog(storeId: string): Promise<CatalogRow | null> {
  try {
    return ((await (await db()).get("catalog", storeId)) as CatalogRow | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function findByBarcode(storeId: string, code: string) {
  return (await loadCatalog(storeId))?.products.find((p) => p.barcodes.includes(code)) ?? null;
}

export async function searchCatalog(storeId: string, q: string, limit = 8) {
  const f = q.trim().toLowerCase();
  if (!f) return [];
  const all = (await loadCatalog(storeId))?.products ?? [];
  return all.filter((p) => p.barcodes.includes(q.trim()) || p.name.toLowerCase().includes(f) || (p.category ?? "").toLowerCase().includes(f)).slice(0, limit);
}

/** Shape the stock-in / adjustment pickers expect. */
export const toPicked = (p: CatalogProduct) => ({
  id: p.id,
  name: p.name,
  unit: p.unit,
  quantity: String(p.stock),
  purchase_cost_centavos: p.costCentavos,
  selling_price_centavos: p.priceCentavos,
});
