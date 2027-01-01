from pathlib import Path
import re

def replace_once(path, old, new, label):
    p = Path(path)
    s = p.read_text()
    if old not in s:
        raise SystemExit(f"Patch impossible: motif absent ({label})")
    p.write_text(s.replace(old, new, 1))

# --- Store: migrate/clean characteristics and remove deleted types safely ---
p = Path("lib/gmao-store.tsx")
s = p.read_text()
old = '''  const saveEquipmentTypeDefinition = useCallback((item: EquipmentTypeDefinition) => {
    setState((current) => {
      const previous = current.equipmentTypeDefinitions.find((entry) => entry.id === item.id);
      const renamed = previous && previous.name !== item.name;
      const definitions = renamed ? current.equipmentCharacteristicDefinitions.map((definition) => definition.scope === item.scope && definition.category === previous.name ? { ...definition, category: item.name } : definition) : current.equipmentCharacteristicDefinitions;
      const equipment = renamed && item.scope === "equipment" ? current.equipment.map((asset) => asset.category === previous.name ? { ...asset, category: item.name } : asset) : current.equipment;
      const equipmentComponents = renamed && item.scope === "component" ? current.equipmentComponents.map((component) => component.type === previous.name ? { ...component, type: item.name } : component) : current.equipmentComponents;
      const exists = current.equipmentTypeDefinitions.some((entry) => entry.id === item.id);
      const equipmentTypeDefinitions = exists ? current.equipmentTypeDefinitions.map((entry) => entry.id === item.id ? item : entry) : [item, ...current.equipmentTypeDefinitions];
      return { ...current, equipment, equipmentComponents, equipmentCharacteristicDefinitions: definitions, equipmentTypeDefinitions };
    });
  }, []);
'''
new = '''  const saveEquipmentTypeDefinition = useCallback((item: EquipmentTypeDefinition) => {
    setState((current) => {
      const previous = current.equipmentTypeDefinitions.find((entry) => entry.id === item.id);
      const renamed = previous && previous.name !== item.name;
      const definitions = renamed ? current.equipmentCharacteristicDefinitions.map((definition) => definition.scope === item.scope && definition.category === previous.name ? { ...definition, category: item.name } : definition) : current.equipmentCharacteristicDefinitions;
      const equipment = renamed && item.scope === "equipment" ? current.equipment.map((asset) => asset.category === previous.name ? { ...asset, category: item.name } : asset) : current.equipment;
      const equipmentComponents = renamed && item.scope === "component" ? current.equipmentComponents.map((component) => component.type === previous.name ? { ...component, type: item.name } : component) : current.equipmentComponents;
      const exists = current.equipmentTypeDefinitions.some((entry) => entry.id === item.id);
      const equipmentTypeDefinitions = exists ? current.equipmentTypeDefinitions.map((entry) => entry.id === item.id ? item : entry) : [item, ...current.equipmentTypeDefinitions];
      return { ...current, equipment, equipmentComponents, equipmentCharacteristicDefinitions: definitions, equipmentTypeDefinitions };
    });
  }, []);

  const saveEquipmentCharacteristicDefinition = useCallback((item: EquipmentCharacteristicDefinition) => {
    setState((current) => {
      const previous = current.equipmentCharacteristicDefinitions.find((entry) => entry.id === item.id);
      const renamed = previous && previous.name !== item.name && previous.category === item.category && previous.scope === item.scope;
      const equipment = renamed && item.scope === "equipment" ? current.equipment.map((asset) => {
        if (asset.category !== item.category || !asset.characteristics || !(previous.name in asset.characteristics)) return asset;
        const characteristics = { ...asset.characteristics, [item.name]: asset.characteristics[previous.name] };
        delete characteristics[previous.name];
        return { ...asset, characteristics };
      }) : current.equipment;
      const equipmentComponents = renamed && item.scope === "component" ? current.equipmentComponents.map((component) => {
        if (component.type !== item.category || !(previous.name in component.characteristics)) return component;
        const characteristics = { ...component.characteristics, [item.name]: component.characteristics[previous.name] };
        delete characteristics[previous.name];
        return { ...component, characteristics };
      }) : current.equipmentComponents;
      const exists = current.equipmentCharacteristicDefinitions.some((entry) => entry.id === item.id);
      const equipmentCharacteristicDefinitions = exists ? current.equipmentCharacteristicDefinitions.map((entry) => entry.id === item.id ? item : entry) : [item, ...current.equipmentCharacteristicDefinitions];
      return { ...current, equipment, equipmentComponents, equipmentCharacteristicDefinitions };
    });
  }, []);

  const removeEquipmentCharacteristicDefinition = useCallback((id: string) => {
    setState((current) => {
      const definition = current.equipmentCharacteristicDefinitions.find((entry) => entry.id === id);
      if (!definition) return current;
      const equipment = definition.scope === "equipment" ? current.equipment.map((asset) => {
        if (asset.category !== definition.category || !asset.characteristics || !(definition.name in asset.characteristics)) return asset;
        const characteristics = { ...asset.characteristics }; delete characteristics[definition.name];
        return { ...asset, characteristics };
      }) : current.equipment;
      const equipmentComponents = definition.scope === "component" ? current.equipmentComponents.map((component) => {
        if (component.type !== definition.category || !(definition.name in component.characteristics)) return component;
        const characteristics = { ...component.characteristics }; delete characteristics[definition.name];
        return { ...component, characteristics };
      }) : current.equipmentComponents;
      return { ...current, equipment, equipmentComponents, equipmentCharacteristicDefinitions: current.equipmentCharacteristicDefinitions.filter((entry) => entry.id !== id) };
    });
  }, []);

  const removeEquipmentTypeDefinition = useCallback((id: string) => {
    setState((current) => {
      const type = current.equipmentTypeDefinitions.find((entry) => entry.id === id);
      if (!type) return current;
      const equipment = type.scope === "equipment" ? current.equipment.map((asset) => asset.category === type.name ? { ...asset, category: "", characteristics: {} } : asset) : current.equipment;
      const equipmentComponents = type.scope === "component" ? current.equipmentComponents.map((component) => component.type === type.name ? { ...component, type: "", characteristics: {} } : component) : current.equipmentComponents;
      return { ...current, equipment, equipmentComponents, equipmentCharacteristicDefinitions: current.equipmentCharacteristicDefinitions.filter((entry) => !(entry.scope === type.scope && entry.category === type.name)), equipmentTypeDefinitions: current.equipmentTypeDefinitions.filter((entry) => entry.id !== id) };
    });
  }, []);
'''
if old not in s: raise SystemExit("bloc saveEquipmentTypeDefinition introuvable")
s = s.replace(old, new, 1)
old = '''    saveEquipmentCharacteristicDefinition: (item) => updateArray("equipmentCharacteristicDefinitions", item),
    removeEquipmentCharacteristicDefinition: (id) => setState((current) => ({ ...current, equipmentCharacteristicDefinitions: current.equipmentCharacteristicDefinitions.filter((item) => item.id !== id) })),
    saveEquipmentTypeDefinition,
    removeEquipmentTypeDefinition: (id) => setState((current) => ({ ...current, equipmentTypeDefinitions: current.equipmentTypeDefinitions.filter((item) => item.id !== id) })),
'''
new = '''    saveEquipmentCharacteristicDefinition,
    removeEquipmentCharacteristicDefinition,
    saveEquipmentTypeDefinition,
    removeEquipmentTypeDefinition,
'''
if old not in s: raise SystemExit("liaisons du store introuvables")
s = s.replace(old, new, 1)
s = s.replace('''replaceAllData, setGasConversionFactor, saveEquipmentTypeDefinition]);''','''replaceAllData, setGasConversionFactor, saveEquipmentTypeDefinition, saveEquipmentCharacteristicDefinition, removeEquipmentCharacteristicDefinition, removeEquipmentTypeDefinition]);''')
# Remove legacy characteristic values left by older versions when local data is loaded.
old = '''          const parsed = JSON.parse(raw) as Partial<State>;
          setState({
            production: Array.isArray(parsed.production) ? parsed.production : [],
            equipment: Array.isArray(parsed.equipment) ? parsed.equipment : starterEquipment,
'''
new = '''          const parsed = JSON.parse(raw) as Partial<State>;
          const loadedEquipment = Array.isArray(parsed.equipment) ? parsed.equipment : starterEquipment;
          const loadedComponents = Array.isArray(parsed.equipmentComponents) ? parsed.equipmentComponents : [];
          const loadedDefinitions = Array.isArray(parsed.equipmentCharacteristicDefinitions) ? parsed.equipmentCharacteristicDefinitions : [];
          const cleanEquipment = loadedEquipment.map((asset) => ({ ...asset, characteristics: Object.fromEntries(Object.entries(asset.characteristics ?? {}).filter(([name]) => loadedDefinitions.some((definition) => definition.scope === "equipment" && definition.category === asset.category && definition.name === name))) }));
          const cleanComponents = loadedComponents.map((component) => ({ ...component, characteristics: Object.fromEntries(Object.entries(component.characteristics ?? {}).filter(([name]) => loadedDefinitions.some((definition) => definition.scope === "component" && definition.category === component.type && definition.name === name))) }));
          setState({
            production: Array.isArray(parsed.production) ? parsed.production : [],
            equipment: cleanEquipment,
'''
if old not in s: raise SystemExit("initialisation du cache introuvable")
s = s.replace(old, new, 1)
s = s.replace('''            equipmentCharacteristicDefinitions: Array.isArray(parsed.equipmentCharacteristicDefinitions) ? parsed.equipmentCharacteristicDefinitions : [],
            equipmentTypeDefinitions: Array.isArray(parsed.equipmentTypeDefinitions) ? parsed.equipmentTypeDefinitions : [],
            equipmentComponents: Array.isArray(parsed.equipmentComponents) ? parsed.equipmentComponents : [],
''','''            equipmentCharacteristicDefinitions: loadedDefinitions,
            equipmentTypeDefinitions: Array.isArray(parsed.equipmentTypeDefinitions) ? parsed.equipmentTypeDefinitions : [],
            equipmentComponents: cleanComponents,
''',1)
p.write_text(s)

# --- Assembly: searchable ComboField for linked assets; designation before type ---
p = Path("app/assembly.tsx")
s = p.read_text()
s = s.replace('''  const [componentDraft, setComponentDraft] = useState(emptyComponent());
''','''  const [componentDraft, setComponentDraft] = useState(emptyComponent());
  const [linkedEquipmentSearch, setLinkedEquipmentSearch] = useState("");
''',1)
s = s.replace('''    setEditing(null); setFormOpen(true); setParentId(parentComponentId); setComponentDraft(emptyComponent()); setMessage("");
''','''    setEditing(null); setFormOpen(true); setParentId(parentComponentId); setComponentDraft(emptyComponent()); setLinkedEquipmentSearch(""); setMessage("");
''',1)
s = s.replace('''    setEditing(item); setFormOpen(true); setParentId(item.parentComponentId); setComponentDraft({ ...item }); setMessage("");
''','''    setEditing(item); setFormOpen(true); setParentId(item.parentComponentId); setComponentDraft({ ...item });
    const linked = equipment.find((asset) => asset.id === item.linkedEquipmentId);
    setLinkedEquipmentSearch(linked ? `${linked.name} · ${linked.code || linked.category}` : ""); setMessage("");
''',1)
old = '''          <Picker label="Rattacher un équipement existant (facultatif)" value={componentDraft.linkedEquipmentId ?? "none"} onChange={(value) => { const linkedAsset = equipment.find((item) => item.id === value); setComponentDraft((current) => linkedAsset ? { ...current, linkedEquipmentId: linkedAsset.id, type: linkedAsset.category, name: linkedAsset.name, reference: linkedAsset.code, manufacturer: linkedAsset.manufacturer, brand: linkedAsset.brand, model: linkedAsset.model, year: linkedAsset.year, serialNumber: linkedAsset.serialNumber } : { ...current, linkedEquipmentId: undefined }); }} options={[{ value: "none", label: "Aucun lien" }, ...equipment.filter((item) => item.id !== assetId).map((item) => ({ value: item.id, label: `${item.name} · ${item.code || item.category}` }))]} />
'''
new = '''          <ComboField label="Rattacher un équipement existant (facultatif)" value={linkedEquipmentSearch} onChangeText={(value) => {
            setLinkedEquipmentSearch(value);
            const linkedAsset = equipment.find((item) => item.id !== assetId && `${item.name} · ${item.code || item.category}` === value);
            setComponentDraft((current) => linkedAsset ? { ...current, linkedEquipmentId: linkedAsset.id, type: linkedAsset.category, name: linkedAsset.name, reference: linkedAsset.code, manufacturer: linkedAsset.manufacturer, brand: linkedAsset.brand, model: linkedAsset.model, year: linkedAsset.year, serialNumber: linkedAsset.serialNumber } : { ...current, linkedEquipmentId: undefined });
          }} options={equipment.filter((item) => item.id !== assetId).map((item) => `${item.name} · ${item.code || item.category}`)} placeholder="Rechercher par désignation, repère ou type…" />
          {componentDraft.linkedEquipmentId ? <Button label="Retirer le rattachement" tone="outline" onPress={() => { setComponentDraft((current) => ({ ...current, linkedEquipmentId: undefined })); setLinkedEquipmentSearch(""); }} /> : null}
'''
if old not in s: raise SystemExit("champ Picker de rattachement introuvable")
s = s.replace(old, new, 1)
old = '''            <ComboField label="Type *" value={componentDraft.type} onChangeText={(value) => setDraft("type", value)} options={componentTypes} placeholder="Créez / choisissez un type dans Caractéristiques requises" />
            <ComboField label="Désignation *" value={componentDraft.name} onChangeText={(value) => setDraft("name", value)} options={components.map((item) => item.name)} placeholder="Ex. Moteur principal" />
'''
new = '''            <ComboField label="Désignation *" value={componentDraft.name} onChangeText={(value) => setDraft("name", value)} options={components.map((item) => item.name)} placeholder="Ex. Moteur principal" />
            <ComboField label="Type *" value={componentDraft.type} onChangeText={(value) => setDraft("type", value)} options={componentTypes} placeholder="Choisir le type défini dans Caractéristiques requises" />
'''
if old not in s: raise SystemExit("ordre Type/Désignation introuvable")
s = s.replace(old, new, 1)
p.write_text(s)

# --- Equipment list: one search box plus type and area filters ---
p = Path("app/(tabs)/equipment.tsx")
s = p.read_text()
s = s.replace('''  const [filter, setFilter] = useState<StatusFilter>("Tous");
  const [search, setSearch] = useState("");
''','''  const [filter, setFilter] = useState<StatusFilter>("Tous");
  const [categoryFilter, setCategoryFilter] = useState("Toutes");
  const [areaFilter, setAreaFilter] = useState("Toutes");
  const [search, setSearch] = useState("");
''',1)
s = s.replace('''  const areaOptions = [...new Set(["Lavage A", "Lavage B", "Préparation", "Séchage", "Alimentation", "Transfert", ...equipment.map((item) => item.area).filter(Boolean)])].sort((a,b) => a.localeCompare(b, "fr"));
''','''  const areaOptions = [...new Set(["Lavage A", "Lavage B", "Préparation", "Séchage", "Alimentation", "Transfert", ...equipment.map((item) => item.area).filter(Boolean)])].sort((a,b) => a.localeCompare(b, "fr"));
  const filterCategories = [...new Set(equipment.map((item) => item.category).filter(Boolean))].sort((a,b) => a.localeCompare(b, "fr"));
  const filterAreas = [...new Set(equipment.map((item) => item.area).filter(Boolean))].sort((a,b) => a.localeCompare(b, "fr"));
''',1)
s = s.replace('''      if (filter !== "Tous" && item.status !== filter) return false;
      const haystack = comparableText([item.name, item.code, item.category, item.manufacturer, item.brand, item.model, item.serialNumber, item.area].filter(Boolean).join(" "));
''','''      if (filter !== "Tous" && item.status !== filter) return false;
      if (categoryFilter !== "Toutes" && item.category !== categoryFilter) return false;
      if (areaFilter !== "Toutes" && item.area !== areaFilter) return false;
      const haystack = comparableText([item.name, item.code, item.category, item.manufacturer, item.brand, item.model, item.serialNumber, item.area].filter(Boolean).join(" "));
''',1)
s = s.replace('''  }, [equipment, filter, search]);
''','''  }, [equipment, filter, categoryFilter, areaFilter, search]);
''',1)
old = '''    <Panel style={{ gap: 10 }}><Text style={{ color: C.muted, fontSize: 12 }}>Filtrer par état</Text><Picker value={filter} onChange={setFilter} options={[{ value: "Tous", label: "Tous" }, { value: "En service", label: "En service" }, { value: "À surveiller", label: "À surveiller" }, { value: "En arrêt", label: "En arrêt" }]} /><TextInput accessibilityLabel="Rechercher dans le parc" value={search} onChangeText={setSearch} placeholder="Rechercher un équipement…" placeholderTextColor="#9AA49F" style={{ minHeight: 48, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, borderRadius: 12, paddingHorizontal: 13, color: C.deep, fontSize: 15 }} /></Panel>
'''
new = '''    <Panel style={{ gap: 10 }}><Text style={{ color: C.muted, fontSize: 12, fontWeight: "700" }}>Recherche rapide — désignation, repère, type, zone, marque ou modèle</Text><TextInput accessibilityLabel="Rechercher dans le parc" value={search} onChangeText={setSearch} placeholder="Ex. JF901A, pompe, séchage…" placeholderTextColor="#9AA49F" style={{ minHeight: 48, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, borderRadius: 12, paddingHorizontal: 13, color: C.deep, fontSize: 15 }} /><Text style={{ color: C.muted, fontSize: 12 }}>État</Text><Picker value={filter} onChange={setFilter} options={[{ value: "Tous", label: "Tous" }, { value: "En service", label: "En service" }, { value: "À surveiller", label: "À surveiller" }, { value: "En arrêt", label: "En arrêt" }]} /><Text style={{ color: C.muted, fontSize: 12 }}>Type d’équipement</Text><Picker value={categoryFilter} onChange={setCategoryFilter} options={[{ value: "Toutes", label: "Tous les types" }, ...filterCategories.map((value) => ({ value, label: value }))]} /><Text style={{ color: C.muted, fontSize: 12 }}>Zone</Text><Picker value={areaFilter} onChange={setAreaFilter} options={[{ value: "Toutes", label: "Toutes les zones" }, ...filterAreas.map((value) => ({ value, label: value }))]} /><Text style={{ color: C.muted, fontSize: 11 }}>{list.length} résultat(s) sur {equipment.length}</Text></Panel>
'''
if old not in s: raise SystemExit("panneau de recherche introuvable")
s = s.replace(old, new, 1)
p.write_text(s)

print("PROD GMAO: corrections appliquées.")


# --- Parc usine: direct link from an equipment to its component tree ---
p = Path("app/(tabs)/equipment.tsx")
s = p.read_text()
if 'import { useRouter } from "expo-router";' not in s:
    s = s.replace('import React, { useMemo, useState } from "react";', 'import React, { useMemo, useState } from "react";\nimport { useRouter } from "expo-router";', 1)
if "const router = useRouter();" not in s:
    s = s.replace("export default function EquipmentScreen() {", "export default function EquipmentScreen() {\n  const router = useRouter();", 1)
old = '<Pressable onPress={() => removeEquipment(item.id)}><Text style={{ color: C.red, fontWeight: "700", fontSize: 12 }}>Retirer</Text></Pressable>'
new = '<Pressable onPress={() => router.push({ pathname: "/assembly", params: { equipmentId: item.id } } as any)}><Text style={{ color: C.blue, fontWeight: "700", fontSize: 12 }}>Voir sous-ensembles</Text></Pressable>' + old
s = s.replace('<View style={{ flexDirection: "row", gap: 16 }}>', '<View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", rowGap: 8, columnGap: 14 }}>', 1)
if "Voir sous-ensembles" not in s:
    if old not in s: raise SystemExit("Lien Retirer introuvable dans Parc usine")
    s = s.replace(old, new, 1)
p.write_text(s)


# Resolve the equipment passed by the Parc usine shortcut in the Assemblies screen.
p = Path("app/assembly.tsx")
s = p.read_text()
if 'useLocalSearchParams' not in s:
    lines = s.splitlines()
    for index, line in enumerate(lines):
        if line.startswith("import React,"):
            line = line.replace("{ useMemo, useState }", "{ useEffect, useMemo, useState }")
            lines[index] = line
            lines.insert(index + 1, 'import { useLocalSearchParams } from "expo-router";')
            break
    s = "\n".join(lines) + "\n"
elif "useEffect" not in s.splitlines()[0]:
    s = s.replace("import React, { useMemo, useState } from \"react\";", "import React, { useEffect, useMemo, useState } from \"react\";", 1)
if "const routeParams = useLocalSearchParams" not in s:
    lines = s.splitlines()
    for index, line in enumerate(lines):
        if line.startswith("export default function "):
            lines.insert(index + 1, "  const routeParams = useLocalSearchParams<{ equipmentId?: string }>();")
            break
    s = "\n".join(lines) + "\n"
if "routeParams.equipmentId" not in s:
    lines = s.splitlines()
    inserted = False
    for index, line in enumerate(lines):
        if "const [assetId, setAssetId]" in line:
            lines.insert(index + 1, "  useEffect(() => { if (routeParams.equipmentId) setAssetId(routeParams.equipmentId); }, [routeParams.equipmentId]);")
            inserted = True
            break
    if not inserted: raise SystemExit("État de l'équipement parent introuvable dans Ensembles & composants")
    s = "\n".join(lines) + "\n"
p.write_text(s)


# Convert chip-style pickers throughout the app into compact expandable dropdown fields.
ui = Path("components/gmao-ui.tsx")
if not ui.exists():
    raise SystemExit("Composant UI introuvable: components/gmao-ui.tsx")
u = ui.read_text()
# Normalize React Native imports deterministically; do not mix native components with safe-area exports.
source_lines = u.splitlines()
safe_area_kept = False
native_names = []
other_lines = []
for line in source_lines:
    if "from \"react-native-safe-area-context\"" in line or "from 'react-native-safe-area-context'" in line:
        if not safe_area_kept:
            other_lines.append('import { useSafeAreaInsets } from "react-native-safe-area-context";')
            safe_area_kept = True
        continue
    if ("from \"react-native\"" in line or "from 'react-native'" in line) and line.lstrip().startswith("import"):
        left = line.find("{")
        right = line.find("}", left + 1)
        if left >= 0 and right > left:
            native_names.extend([name.strip() for name in line[left + 1:right].split(",") if name.strip()])
            continue
    other_lines.append(line)
native_names = list(dict.fromkeys(native_names + ["Pressable", "Text", "View"]))
other_lines.insert(1, 'import { ' + ", ".join(native_names) + ' } from "react-native";')
u = "\n".join(other_lines) + "\n"
if "export function DropdownPicker" not in u:
    u += '''

export function DropdownPicker<T extends string>({ label, value, onChange, options }: { label?: string; value: T; onChange: (value: T) => void; options: readonly { value: T; label: string }[] }) {
  const [expanded, setExpanded] = React.useState(false);
  const selected = options.find((option) => option.value === value);
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={{ color: C.deep, fontSize: 13, fontWeight: "700" }}>{label}</Text> : null}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded((current) => !current)} style={{ minHeight: 48, borderWidth: 1, borderColor: expanded ? C.green : C.line, borderRadius: 11, paddingHorizontal: 13, paddingVertical: 11, backgroundColor: C.white, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <Text numberOfLines={2} style={{ color: selected ? C.deep : C.muted, fontSize: 14, flex: 1 }}>{selected?.label || "Sélectionner…"}</Text>
        <Text style={{ color: C.green, fontSize: 17, fontWeight: "800" }}>{expanded ? "⌃" : "⌄"}</Text>
      </Pressable>
      {expanded ? <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 10, backgroundColor: C.white, overflow: "hidden" }}>
        {options.map((option) => <Pressable key={option.value} onPress={() => { onChange(option.value); setExpanded(false); }} style={{ minHeight: 43, paddingHorizontal: 13, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: option.value === value ? C.pale : C.white }}>
          <Text style={{ color: option.value === value ? C.green : C.deep, fontSize: 13, fontWeight: option.value === value ? "800" : "500" }}>{option.label}</Text>
        </Pressable>)}
      </View> : null}
    </View>
  );
}
'''
    if "import React" not in u:
        raise SystemExit("Import React introuvable dans gmao-ui.tsx")
    if "from 'react'" in u:
        u = u.replace("import React", "import React", 1)
    if "import { Pressable, Text, View } from 'react-native';" not in u and 'import { Pressable, Text, View } from "react-native";' not in u:
        lines = u.splitlines()
        for i, line in enumerate(lines):
            if line.startswith("import {") and "react-native" in line:
                if "Pressable" not in line: line = line.replace("{", "{ Pressable,")
                if "Text" not in line: line = line.replace("{ Pressable,", "{ Pressable, Text,")
                if "View" not in line: line = line.replace("{ Pressable,", "{ Pressable, View,")
                lines[i] = line
                break
        u = "\n".join(lines) + "\n"
    if "React.useState" in u and "import React" not in u:
        raise SystemExit("React doit être importé")
    ui.write_text(u)

for p in Path(".").rglob("*.tsx"):
    if p == ui:
        continue
    s = p.read_text()
    if "<Picker" not in s or '@/components/gmao-ui' not in s:
        continue
    lines = s.splitlines()
    for index, line in enumerate(lines):
        if line.startswith("import ") and "@/components/gmao-ui" in line:
            lines[index] = line.replace("Picker", "DropdownPicker")
    s = "\n".join(lines) + "\n"
    s = s.replace("<Picker", "<DropdownPicker").replace("</Picker", "</DropdownPicker")
    p.write_text(s)


# --- Parc usine: expose the delete action and keep every action inside the screen width ---
p = Path("app/(tabs)/equipment.tsx")
s = p.read_text()
s = s.replace('>Retirer</Text></Pressable>', '>Supprimer</Text></Pressable>')
s = s.replace(
    '<View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", rowGap: 8, columnGap: 14 }}>',
    '<View style={{ width: "100%", flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-start", rowGap: 8, columnGap: 12 }}>'
)
p.write_text(s)


# --- Keep Parc equipment actions visible on narrow phone screens ---
import re
p = Path("app/(tabs)/equipment.tsx")
s = p.read_text()
s = s.replace(">Retirer</Text>", ">Supprimer</Text>")
pattern = r'<View style=\\{\\{[^}]*flexDirection:\\s*"row"[^}]*\\}\\}>(?:(?!</View>).)*Voir sous-ensembles(?:(?!</View>).)*</View>'
def wrap_actions(match):
    block = match.group(0)
    block = re.sub(r'^<View style=\\{\\{.*?\\}\\}>', '<View style={{ width: "100%", flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-start", rowGap: 10, columnGap: 14 }}>', block, count=1, flags=re.S)
    return block
s, count = re.subn(pattern, wrap_actions, s, count=1, flags=re.S)
if count == 0:
    # Fallback: convert the common action-row style to a wrapping row.
    s = re.sub(r'<View style=\\{\\{ flexDirection: "row"[^}]*\\}\\}>', '<View style={{ width: "100%", flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-start", rowGap: 10, columnGap: 14 }}>', s, count=1)
p.write_text(s)
