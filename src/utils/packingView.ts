import type { TFunction } from "i18next";
import { degrees, type Units } from "../components/qa/forecast";
import { normalized as normalize } from "../services/packing/mergeRecommendations";
import { labels } from "../services/packing/catalog";
import type { Item } from "../types/local";

export function itemTitle(t: TFunction, item: Item) {
  const meta = item.recommendation;
  // The QA editor may change the stored name without setting nameEdited.
  if (!meta || meta.nameEdited || !Object.prototype.hasOwnProperty.call(labels, meta.itemKey) ||
      labels[meta.itemKey as keyof typeof labels] !== item.name) return item.name;
  return t("packing.items." + meta.itemKey, { defaultValue: item.name });
}

export function explanation(t: TFunction, item: Item, units: Units) {
  const meta = item.recommendation;
  if (!meta) return "";
  const { minTemperature, maxTemperature, ...params } = meta.reasonParams;
  const text = t("packing.reasons." + meta.ruleId, {
    ...params, defaultValue: t("ui.suggested"),
    min: minTemperature === undefined ? "—" : degrees(minTemperature, units),
    max: maxTemperature === undefined ? "—" : degrees(maxTemperature, units),
  });
  return text.includes("{{") ? t("ui.suggested") : text;
}

export function previewRows(items: Item[], suggestions: Item[], t: TFunction) {
  const taken = new Set(items.flatMap(i => [normalize(i.name), normalize(itemTitle(t, i))]));
  return suggestions.flatMap(suggestion => {
    const current = items.find(i => i.id === suggestion.id);
    if (!current && (taken.has(normalize(suggestion.name)) ||
        taken.has(normalize(itemTitle(t, suggestion))))) return [];
    if (current && current.source !== "recommended") return [];
    const locked = current?.recommendation?.quantityEdited === true;
    const change = !!current && !locked && current.quantity !== suggestion.quantity;
    const optional = !current || (change && (current.packed || current.recommendation?.quantityEdited !== false));
    const increase = change && !!current?.packed && (suggestion.quantity ?? 1) > (current.quantity ?? 1);
    return [{ suggestion, current, change, optional, increase }];
  });
}
