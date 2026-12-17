import { useRef, useState } from "react";
import { Alert, Modal, View, ActivityIndicator } from "react-native";
import { nanoid } from "@reduxjs/toolkit";
import { Check, Circle, Pencil, Plus, Sparkles, Trash2 } from "lucide-react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { Page, Option, stack, useConfirm } from "../../components/common/Page";
import { Action, Field, Glass, IconButton, Label, Tap, fill, row } from "../../components/qa/Glass";
import { Ring } from "../../components/qa/Travel";
import { useWeatherContext } from "../../providers/WeatherProvider";
import { useAppSelector } from "../../store/hooks";
import { selectSettings, selectTripById, selectTripProgress } from "../../store/selectors";
import { workspaceActions as actions } from "../../store/workspaceAdapter";
import { isTripType, type Item } from "../../types/local";
import { explanation, itemTitle, previewRows } from "../../utils/packingView";

import { normalized } from "../../services/packing/mergeRecommendations";

type Preview = Awaited<ReturnType<typeof actions.planner.preview>>;

function ItemEditor({ tripId, item, close, candidates, stage, quantityOnly = false }: {
  tripId: string; item?: Item; close: () => void; candidates: Item[];
  stage?: (entry: Item, countOnly: boolean) => void; quantityOnly?: boolean;
}) {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const [match, setMatch] = useState<Item>();
  const initial = item ? itemTitle(t, item) : "";
  const [name, setName] = useState(initial);
  const [quantity, setQuantity] = useState(String(item?.quantity ?? 1));
  const [invalid, setInvalid] = useState(false);
  const saved = useRef(false);
  function save() {
    const n = Number(quantity);
    if (!name.trim() || !/^\d+$/.test(quantity) || !Number.isSafeInteger(n) || n < 1) {
      setInvalid(true);
      return;
    }
    const existing = candidates.find(i => i.id !== item?.id &&
      [i.name, itemTitle(t, i)].some(label => normalized(label) === normalized(name)));
    if (!match && existing && !quantityOnly && initial !== name.trim()) {
      Alert.alert(t("ui.duplicate"), itemTitle(t, existing), [
        { text: t("persistence.cancel"), style: "cancel" },
        { text: t("ui.changeQty"), onPress: () => {
          setMatch(existing);
          setQuantity(String(existing.quantity ?? 1));
          setName(itemTitle(t, existing));
        } },
      ]);
      return;
    }
    const target = match ?? item;
    function commit() {
      if (saved.current) return;
      try {
        if (stage) {
          const countOnly = !!match || quantityOnly;
          const entry: Item = target ?? { id: nanoid(), name: name.trim(), packed: false, source: "manual" };
          stage({ ...entry, name: countOnly ? entry.name : name.trim(), quantity: n }, countOnly);
        } else if (match) actions.checklist.edit(tripId, match.id, { quantity: n });
        else if (item) actions.checklist.edit(tripId, item.id, {
          ...(initial !== name.trim() && { name: name.trim() }),
          ...((item.quantity ?? 1) !== n && { quantity: n }),
        });
        else actions.checklist.put(tripId, { id: nanoid(), name: name.trim(), quantity: n, packed: false, source: "manual" });
        saved.current = true;
        close();
      } catch {
        setInvalid(true);
      }
    }
    if (target?.packed && n > (target.quantity ?? 1)) confirm(t("ui.reopen"), commit, false);
    else commit();
  }
  return <Page title={t(item ? "ui.editItem" : "ui.addItem")} back={close}>
    <Glass style={stack}>
      <Field editable={!quantityOnly && !match} title={t("ui.itemName")} value={name} onChangeText={setName} autoFocus/>
      <Field title={t("ui.quantity")} keyboardType="number-pad" value={quantity} onChangeText={setQuantity}/>
      {!!match && <Label soft>{t("ui.changeQty")} · {match.quantity ?? 1}</Label>}
      {invalid && <Label>{t("ui.invalidItem")}</Label>}
    </Glass>
    <Action icon={Check} label={t("ui.save")} onPress={save}/>
  </Page>;
}

function Suggestions({ tripId, preview, items, close }: { tripId: string; preview: Preview; items: Item[]; close: () => void }) {
  const { t } = useTranslation();
  const { units } = useAppSelector(selectSettings);
  const { suggestions, analysis } = preview;
  const rows = previewRows(items, suggestions, t);
  const [selected, setSelected] = useState(() => rows.filter(r => !r.current).map(r => r.suggestion.id));
  const [failed, setFailed] = useState(false);
  const applied = useRef(false);
  const confirm = useConfirm();
  const [drafts, setDrafts] = useState<Item[]>([]);
  const [changes, setChanges] = useState(new Map<string, number>());
  const [editor, edit] = useState<{ item?: Item; countOnly?: boolean }>();
  const candidates = [...items, ...drafts, ...rows.filter(row => !row.current).map(row => row.suggestion)]
    .map(i => changes.has(i.id) ? { ...i, quantity: changes.get(i.id) } : i);
  function stage(entry: Item, countOnly: boolean) {
    if (drafts.some(d => d.id === entry.id)) {
      setDrafts(drafts.map(d => d.id === entry.id ? entry : d));
    } else if (countOnly && entry.quantity !== undefined) {
      setChanges(new Map(changes).set(entry.id, entry.quantity));
      if (!items.some(i => i.id === entry.id) && !selected.includes(entry.id)) {
        setSelected([...selected, entry.id]);
      }
    } else setDrafts([...drafts, entry]);
  }
  if (editor) return <ItemEditor tripId={tripId} item={editor.item} close={() => edit(undefined)}
    candidates={candidates} stage={stage} quantityOnly={editor.countOnly}/>;

  function apply() {
    if (applied.current) return;
    applied.current = true;
    try {
      const accepted = rows.filter(r => r.optional && selected.includes(r.suggestion.id));
      preview.apply(accepted.filter(r => !r.current).map(r => r.suggestion.id),
        accepted.filter(r => r.current && !changes.has(r.suggestion.id)).map(r => r.suggestion.id),
        drafts, new Map([...changes].filter(([id]) => items.some(i => i.id === id) || selected.includes(id))));
      close();
    } catch {
      applied.current = false;
      setFailed(true);
    }
  }
  return <Page title={t("ui.preview")} back={close}>
    <Glass style={stack}>
      <Label>{t("ui.coverage", { covered: analysis.coveredDays, days: analysis.durationDays })}</Label>
      {analysis.source === "cache" && <Label soft>{t("ui.cached")}</Label>}
      {analysis.warnings.map(key => <Label key={key}>{t(key)}</Label>)}
      <Label soft>{t("ui.selection")}</Label>
    </Glass>
    <Glass style={stack}>
      <Label>{t("ui.mine")}</Label>
      {drafts.map(d => <View key={d.id} style={row}>
        <Label style={fill}>{d.name} × {d.quantity}</Label>
        <IconButton icon={Pencil} label={t("ui.editItem")} onPress={() => edit({ item: d })}/>
        <IconButton icon={Trash2} label={t("ui.delete")} onPress={() =>
          confirm(t("ui.deleteItem", { name: d.name }), () => setDrafts(drafts.filter(x => x.id !== d.id)))}/>
      </View>)}
      {items.filter(i => changes.has(i.id)).map(i => <View key={i.id} style={row}>
        <Label style={fill}>{itemTitle(t, i)} × {i.quantity ?? 1} → {changes.get(i.id)}</Label>
        <IconButton icon={Pencil} label={t("ui.changeQty")} onPress={() =>
          edit({ item: { ...i, quantity: changes.get(i.id) }, countOnly: true })}/>
        <IconButton icon={Trash2} label={t("persistence.cancel")} onPress={() => {
          const next = new Map(changes); next.delete(i.id); setChanges(next);
        }}/>
      </View>)}
      <Action icon={Plus} label={t("ui.addItem")} onPress={() => edit({})}/>
    </Glass>
    {rows.map(({ suggestion, current, change, optional, increase }) => {
      const id = suggestion.id;
      const title = itemTitle(t, current ?? suggestion) + " × " + (changes.get(id) ?? (change
        ? (current?.quantity ?? 1) + " → " + suggestion.quantity
        : (current ?? suggestion).quantity ?? 1));
      return <Glass key={id} style={stack}>
        {optional && !(current && changes.has(id)) ? <Option title={title} selected={selected.includes(id)}
          press={() => setSelected(ids => ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id])}/>
          : <Label>{title} · {t(change && !changes.has(id) ? "ui.auto" : "ui.existing")}</Label>}
        <Label soft>{explanation(t, suggestion, units)}</Label>
        {increase && !changes.has(id) && <Label>{t("ui.reopen")}</Label>}
      </Glass>;
    })}
    {failed && <Label>{t("ui.outdated")}</Label>}
    <Action label={t("ui.apply")} icon={Check} onPress={apply}/>
    <Tap label={t("persistence.cancel")} onPress={close}><Label>{t("persistence.cancel")}</Label></Tap>
  </Page>;
}

export default function PackingListScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, "PackingList">) {
  const { tripId } = route.params;
  const { t } = useTranslation();
  const confirm = useConfirm();
  const { online } = useWeatherContext();
  const trip = useAppSelector(s => selectTripById(s, tripId));
  const { units } = useAppSelector(selectSettings);
  const { count, total, percent } = useAppSelector(s => selectTripProgress(s, tripId));
  const [editor, edit] = useState<{ item?: Item }>();
  const [preview, show] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
  async function generate() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const result = await actions.planner.preview(tripId, online === true);
      if (navigation.isFocused()) show(result);
    } catch {
      setFailed(true);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  const close = () => { edit(undefined); show(undefined); };
  if (!trip) return <Page title={t("ui.missing")} back={navigation.goBack}>{null}</Page>;
  return <Page title={t("ui.packing")} back={navigation.goBack}>
    <Glass style={row}>
      <Ring percent={percent}/>
      <View style={[fill, stack]}>
        <Label>{trip.city.name}</Label>
        <Label soft>{trip.start} — {trip.end}</Label>
        <Label>{t("ui.packed")} · {count}/{total}</Label>
      </View>
    </Glass>
    {!isTripType(trip.parameters.tripType) ? <>
      <Label>{t("ui.missingType")}</Label>
      <Action label={t("ui.editTrip")} icon={Pencil} onPress={() => navigation.navigate("EditTrip", { tripId })}/>
    </> : busy ? <ActivityIndicator accessibilityLabel={t("ui.loading")}/>
      : <Action label={t("ui.generate")} icon={Sparkles} onPress={generate}/>}
    {failed && <Label>{t("ui.failed")}</Label>}
    <Action label={t("ui.addItem")} icon={Plus} onPress={() => edit({})}/>
    {!total && <Label soft>{t("ui.noItems")}</Label>}
    {trip.items.map(item => {
      const title = itemTitle(t, item);
      const toggle = () => actions.checklist.toggle(tripId, item.id);
      return <Glass key={item.id} style={stack}>
        <View style={row}>
          <IconButton icon={item.packed ? Check : Circle} on={item.packed}
            label={t("ui.packed") + " " + title} onPress={toggle}/>
          <Tap style={fill} label={title} role="checkbox" checked={item.packed} onPress={toggle}>
            <Label style={{ textDecorationLine: item.packed ? "line-through" : "none" }}>{title} × {item.quantity ?? 1}</Label>
          </Tap>
          <IconButton bare icon={Pencil} label={t("ui.editItem")} onPress={() => edit({ item })}/>
          <IconButton bare icon={Trash2} label={t("ui.delete")}
            onPress={() => confirm(t("ui.deleteItem", { name: title }), () => actions.checklist.remove(tripId, item.id))}/>
        </View>
        {item.recommendation && <Label soft>{explanation(t, item, units)}</Label>}
      </Glass>;
    })}
    <Modal visible={!!editor || !!preview} animationType="slide" onRequestClose={close}>
      {editor && <ItemEditor candidates={trip.items} tripId={tripId} item={editor.item} close={close}/>}
      {preview && <Suggestions tripId={tripId} preview={preview} items={trip.items} close={close}/>}
    </Modal>
  </Page>;
}
