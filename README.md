# prodgmao

Application Android de gestion de maintenance industrielle, développée avec React Native et Expo SDK 58.

## Identité
- Nom affiché : prodgmao
- Slug Expo : prodgmao
- Identifiant Android : com.hamzakhaldi.prodgmao
- Compte Expo configuré : hamza.kh
- Langue : français

## Modules mobiles codés
- Tableau de bord : équipements, OT ouverts, préventif en retard et stock faible.
- Parc équipements : ajout, consultation, modification et suppression.
- Ordres de travail : demandes correctives, préventives et amélioratives, priorité, statut et affectation.
- Maintenance préventive : périodicité et échéance.
- Magasin : références, quantités, seuils minimums et emplacement.
- Utilisateurs : Administrateur, Responsable, Technicien et Opérateur.
- Base SQLite persistante, mode hors connexion, PIN local et journal d'audit.
- File locale des changements et synchronisation par événements avec le serveur central.

## Serveur central OPPO
Le serveur Node.js minimal est dans `server/`. Guide d'installation Termux : [server/README.md](server/README.md).

Sur le téléphone serveur, définir `PRODGMAO_SYNC_TOKEN` (secret long, privé) et lancer `node server.js`. Dans l'application, ouvrir Plus > Serveur central Wi-Fi, saisir l'adresse IP réelle du serveur et le même secret, puis tester et synchroniser.

Le serveur doit rester actif dans Termux. L'adresse `192.168.43.1` n'est qu'un exemple : vérifier la passerelle réelle du hotspot OPPO.

## Premier accès
- Identifiant : `admin`
- PIN initial : `1234`
- Changer immédiatement le PIN depuis Plus > Gérer les utilisateurs.
- Le compte initial admin utilise une identité de synchronisation commune aux appareils du pilote.

## Compatibilité et compilation
- Expo SDK 58, React Native 0.88, React 19.3.
- Android 7+ pris en charge par SDK 58 ; Android 9 est dans la plage annoncée par Expo.
- APK installable : profil EAS `preview`.

Commandes :
```bash
npm install
npx expo-doctor
npx eas-cli@latest build --platform android --profile preview
```

## Important avant usage industriel
Le dépôt contient les modules mobiles et un premier service de synchronisation. Ils doivent encore être testés ensemble sur l'OPPO A12 et sur 2 à 3 téléphones, notamment les conflits de modification, les suppressions, les relations équipement/OT, les sauvegardes et la reprise après arrêt du serveur. Le service local utilise HTTP et un secret partagé : le réserver au hotspot privé, ne jamais exposer le port à Internet. Il n'est pas encore certifié pour un usage de production.

L'application comporte un écran Assistant IA relié à la route serveur `/api/assistant`. Pour l'activer, définir `OPENAI_API_KEY` dans Termux sur l'OPPO. La clé ne doit jamais être embarquée dans l'APK. Le serveur utilise l'API Responses d'OpenAI et le modèle `gpt-6-luna` par défaut. L'utilisation de l'API est facturée séparément d'un abonnement ChatGPT.
