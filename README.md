# prodgmao

Application Android de gestion de maintenance industrielle développée avec React Native et Expo SDK 58.

## Identité
- Nom affiché : prodgmao
- Slug Expo : prodgmao
- Identifiant Android : com.hamzakhaldi.prodgmao
- Compte Expo configuré : hamza.kh
- Langue : français

## Modules actuellement codés
- Tableau de bord avec indicateurs.
- Parc équipements : création, consultation, modification et suppression.
- Ordres de travail : demandes, priorité, type, statut et affectation.
- Maintenance préventive : périodicité et prochaine échéance.
- Magasin : pièces, quantités et seuil minimum.
- Utilisateurs : rôles Administrateur, Responsable, Technicien et Opérateur.
- Base SQLite locale persistante et fonctionnement hors connexion.
- Journal d'audit local.
- Configuration d'une adresse de serveur central et test de disponibilité.

## Premier accès
- Identifiant : admin
- PIN initial : 1234
- À changer immédiatement après le premier accès.

## Compatibilité
Expo SDK 58 / React Native 0.88 / React 19.3. SDK 58 prend en charge Android 7 et versions ultérieures, donc Android 9 est dans la plage de compatibilité. La compatibilité doit néanmoins être vérifiée sur le téléphone cible.

## Installation des dépendances
```bash
npm install
npx expo-doctor
```

## Compilation APK
Le profil EAS `preview` est configuré pour générer un APK installable :
```bash
npx eas-cli@latest build --platform android --profile preview
```

## Limites à traiter avant déploiement industriel
La base locale et les écrans CRUD sont implémentés, mais le serveur central OPPO, la synchronisation multi-téléphones, les sauvegardes/restaurations, les tests de charge et l'intégration réelle de l'API ChatGPT ne sont pas encore opérationnels. Le champ serveur de l'application ne fait pour le moment qu'un test HTTP `/health`. Ne pas utiliser cette version comme système industriel de production avant ces validations.
