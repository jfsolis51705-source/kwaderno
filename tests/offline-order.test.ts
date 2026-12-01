import { describe, expect, it } from "vitest";
import { matchOrder, parseOrderText } from "@/lib/offline-ai/parse-order";

const catalog = [
  "Lucky Me Pancit Canton Chilimansi", "Coca-Cola 290ml", "Lucky Me Pancit Canton Kalamansi", "Marlboro Red (stick)",
  "555 Sardines Tomato 155g", "Kopiko Black 3in1", "Egg, large", "Piattos Cheese", "Nova Country Cheddar", "Bear Brand Swak 33g",
].map((name, i) => ({ id: String(i), name }));

describe("offline 'type the order' (no network, no model)", () => {
  it("reads Taglish quantities and filler words", () => {
    expect(parseOrderText("pabili po 2 coke, isang lucky me at 3 yosi")).toEqual([
      { qty: 2, phrase: "coke" }, { qty: 1, phrase: "lucky me" }, { qty: 3, phrase: "yosi" },
    ]);
    expect(parseOrderText("dalawang kopiko tapos anim na itlog")).toEqual([{ qty: 2, phrase: "kopiko" }, { qty: 6, phrase: "itlog" }]);
    expect(parseOrderText("coke x2; piattos 3pcs + nova 2 po")).toEqual([{ qty: 2, phrase: "coke" }, { qty: 3, phrase: "piattos" }, { qty: 2, phrase: "nova" }]);
  });

  it("does not mistake a brand number for a quantity", () => {
    expect(parseOrderText("555 sardines")).toEqual([{ qty: 1, phrase: "555 sardines" }]);
  });

  it("matches everyday words to catalog names and offers variants", () => {
    const m = matchOrder(parseOrderText("2 coke, isang lucky me, 3 yosi, anim na itlog, gatas, bigas"), catalog);
    expect(m.map((l) => [l.qty, l.product?.name ?? null])).toEqual([
      [2, "Coca-Cola 290ml"], [1, "Lucky Me Pancit Canton Chilimansi"], [3, "Marlboro Red (stick)"], [6, "Egg, large"], [1, "Bear Brand Swak 33g"], [1, null],
    ]);
    expect(m[1].options.map((o) => o.product.name)).toContain("Lucky Me Pancit Canton Kalamansi");
  });

  it("merges repeats of the same product", () => {
    const m = matchOrder(parseOrderText("1 coke, 2 coke"), catalog);
    expect(m).toHaveLength(1);
    expect(m[0].qty).toBe(3);
  });
});
