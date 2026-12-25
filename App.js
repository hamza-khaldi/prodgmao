import React, { useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";

const COLORS = {
  navy: "#123B5D",
  blue: "#176B87",
  teal: "#159A8C",
  background: "#F4F7FB",
  white: "#FFFFFF",
  text: "#172B3A",
  muted: "#718096",
  border: "#E4EAF0",
  orange: "#E89B36",
  red: "#D95757"
};

const MENU = [
  { key: "home", label: "Accueil", icon: "⌂" },
  { key: "equipment", label: "Équipements", icon: "⚙" },
  { key: "work", label: "Interventions", icon: "🔧" },
  { key: "users", label: "Utilisateurs", icon: "♙" }
];

function StatCard({ title, value, note, accent }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statAccent, { backgroundColor: accent }]} />
      <Text style={styles.statTitle}>{title}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statNote}>{note}</Text>
    </View>
  );
}

function EmptyModule({ title, description }) {
  return (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{description}</Text>
      <Text style={styles.comingSoon}>Module initialisé — données à connecter</Text>
    </View>
  );
}

export default function App() {
  const [active, setActive] = useState("home");
  const activeLabel = MENU.find((item) => item.key === active)?.label || "Accueil";

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.navy} />
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>prodgmao</Text>
          <Text style={styles.subtitle}>Gestion de maintenance industrielle</Text>
        </View>
        <View style={styles.avatar}><Text style={styles.avatarText}>A</Text></View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>TABLEAU DE BORD</Text>
        <Text style={styles.pageTitle}>{activeLabel}</Text>

        {active === "home" ? (
          <>
            <View style={styles.welcomeCard}>
              <Text style={styles.welcomeTitle}>Bienvenue sur prodgmao</Text>
              <Text style={styles.welcomeText}>
                Suivez les équipements et les interventions de votre installation.
              </Text>
              <View style={styles.connectionRow}>
                <View style={styles.onlineDot} />
                <Text style={styles.connectionText}>Mode local prêt — synchronisation à configurer</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Vue générale</Text>
            <View style={styles.statsGrid}>
              <StatCard title="Équipements" value="—" note="Parc machines" accent={COLORS.blue} />
              <StatCard title="Interventions" value="—" note="En cours" accent={COLORS.orange} />
              <StatCard title="En attente" value="—" note="Demandes" accent={COLORS.red} />
              <StatCard title="Utilisateurs" value="—" note="Comptes actifs" accent={COLORS.teal} />
            </View>

            <Text style={styles.sectionTitle}>Accès rapide</Text>
            <View style={styles.quickGrid}>
              {MENU.filter((item) => item.key !== "home").map((item) => (
                <TouchableOpacity key={item.key} style={styles.quickButton} onPress={() => setActive(item.key)}>
                  <Text style={styles.quickIcon}>{item.icon}</Text>
                  <Text style={styles.quickLabel}>{item.label}</Text>
                  <Text style={styles.quickArrow}>›</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : active === "equipment" ? (
          <EmptyModule title="Gestion des équipements" description="Référentiel des machines, lignes, organes, localisation et fiches techniques." />
        ) : active === "work" ? (
          <EmptyModule title="Gestion des interventions" description="Demandes, priorités, affectation des techniciens, suivi et historique des travaux." />
        ) : (
          <EmptyModule title="Gestion des utilisateurs" description="Comptes et droits : Administrateur, Responsable, Technicien et Opérateur." />
        )}

        <Text style={styles.footer}>prodgmao • Version 1.0.0</Text>
      </ScrollView>

      <View style={styles.bottomNav}>
        {MENU.map((item) => {
          const selected = active === item.key;
          return (
            <TouchableOpacity key={item.key} style={styles.navItem} onPress={() => setActive(item.key)}>
              <Text style={[styles.navIcon, selected && styles.navSelected]}>{item.icon}</Text>
              <Text style={[styles.navLabel, selected && styles.navSelected]}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  header: {
    backgroundColor: COLORS.navy, paddingHorizontal: 20, paddingTop: 14,
    paddingBottom: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between"
  },
  brand: { color: COLORS.white, fontSize: 25, fontWeight: "800", letterSpacing: 0.3 },
  subtitle: { color: "#C6D7E5", fontSize: 11, marginTop: 3 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.teal, alignItems: "center", justifyContent: "center" },
  avatarText: { color: COLORS.white, fontSize: 16, fontWeight: "700" },
  content: { padding: 18, paddingBottom: 28 },
  eyebrow: { color: COLORS.teal, fontWeight: "800", fontSize: 10, letterSpacing: 1.4, marginTop: 4 },
  pageTitle: { color: COLORS.text, fontSize: 25, fontWeight: "800", marginTop: 5, marginBottom: 16 },
  welcomeCard: { backgroundColor: COLORS.navy, borderRadius: 16, padding: 18, marginBottom: 20 },
  welcomeTitle: { color: COLORS.white, fontSize: 18, fontWeight: "800" },
  welcomeText: { color: "#D4E2EC", fontSize: 13, lineHeight: 19, marginTop: 7 },
  connectionRow: { flexDirection: "row", alignItems: "center", marginTop: 15 },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#55D6A5", marginRight: 8 },
  connectionText: { color: "#C6D7E5", fontSize: 10 },
  sectionTitle: { color: COLORS.text, fontWeight: "800", fontSize: 16, marginBottom: 11, marginTop: 3 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginBottom: 20 },
  statCard: { width: "48.5%", backgroundColor: COLORS.white, borderRadius: 13, padding: 13, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  statAccent: { height: 3, width: 28, borderRadius: 2, marginBottom: 10 },
  statTitle: { color: COLORS.muted, fontSize: 11, fontWeight: "600" },
  statValue: { color: COLORS.text, fontSize: 25, fontWeight: "800", marginTop: 5 },
  statNote: { color: COLORS.muted, fontSize: 10, marginTop: 3 },
  quickGrid: { gap: 9 },
  quickButton: { backgroundColor: COLORS.white, borderRadius: 12, padding: 14, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: COLORS.border },
  quickIcon: { fontSize: 19, width: 34, color: COLORS.blue },
  quickLabel: { flex: 1, color: COLORS.text, fontWeight: "700", fontSize: 13 },
  quickArrow: { color: COLORS.muted, fontSize: 24 },
  emptyCard: { backgroundColor: COLORS.white, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, padding: 18, minHeight: 160 },
  emptyTitle: { color: COLORS.text, fontSize: 17, fontWeight: "800" },
  emptyText: { color: COLORS.muted, fontSize: 13, lineHeight: 20, marginTop: 10 },
  comingSoon: { color: COLORS.teal, fontSize: 11, fontWeight: "700", marginTop: 20 },
  footer: { textAlign: "center", color: "#9AA8B5", fontSize: 10, marginTop: 22 },
  bottomNav: { backgroundColor: COLORS.white, borderTopWidth: 1, borderTopColor: COLORS.border, flexDirection: "row", paddingTop: 8, paddingBottom: 7 },
  navItem: { flex: 1, alignItems: "center", justifyContent: "center" },
  navIcon: { color: COLORS.muted, fontSize: 19, height: 23 },
  navLabel: { color: COLORS.muted, fontSize: 9, marginTop: 2 },
  navSelected: { color: COLORS.teal, fontWeight: "800" }
});
