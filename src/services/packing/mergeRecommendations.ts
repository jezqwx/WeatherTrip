import { recommendationId, type Item } from "../../types/local";

export const normalized = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

export function checkName(items: Item[], candidate: Item) {
  if (items.some(i => i.id !== candidate.id && normalized(i.name) === normalized(candidate.name))) {
    throw Error("duplicate");
  }
}

// Missing quantities in older checklists represent a single position.
export function withQuantity(item: Item, quantity: number): Item {
  return { ...item, quantity, packed: item.packed && quantity <= (item.quantity ?? 1) };
}

// Existing rows are user-owned. Only explicitly accepted, new positions can be added.
export function mergeRecommendations(
  current: Item[], suggestions: Item[], accepted: readonly string[], original: Item[],
  confirmedQuantities: readonly string[] = [],
): Item[] {
  const chosen = new Set(accepted);
  const confirmed = new Set(confirmedQuantities);
  const remaining = new Map(suggestions.map((item) => [item.id, item]));
  const names = new Set(current.map((item) => normalized(item.name)));
  const result = current.map((item) => {
    const fresh = remaining.get(item.id);
    remaining.delete(item.id);
    if (item.source !== "recommended") return item;
    if (!fresh?.recommendation) {
      // Keep the item, but don't present an old weather reason as current.
      if (!item.recommendation || item.id !== recommendationId("packing", item.recommendation.itemKey)) {
        return item;
      }
      return {
        ...item,
        recommendation: {
          ...item.recommendation, ruleId: "previous", reasonKey: "packing.reasons.previous",
          reasonParams: {},
        },
      };
    }
    const nameEdited = item.recommendation?.nameEdited ?? item.name !== fresh.name;
    // Missing flag means legacy data: never guess whether the quantity was manual.
    const edited = item.recommendation?.quantityEdited;
    const update = edited !== true && (confirmed.has(item.id) || (edited === false && !item.packed));
    return {
      ...(update && fresh.quantity !== undefined ? withQuantity(item, fresh.quantity) : item),
      recommendation: {
        ...fresh.recommendation, nameEdited, quantityEdited: update ? false : edited,
      },
    };
  });
  const previous = new Set(original.map((item) => item.id));
  for (const item of remaining.values()) {
    if (!chosen.has(item.id) || previous.has(item.id) || names.has(normalized(item.name))) continue;
    result.push(item);
    names.add(normalized(item.name));
  }
  return result;
}
