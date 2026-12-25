# prodgmao

Application Android de gestion de maintenance industrielle (GMAO), développée avec React Native et Expo.

## Identité
- Nom affiché : `prodgmao`
- Slug Expo : `prodgmao`
- Identifiant Android : `com.hamzakhaldi.prodgmao`
- Langue : français
- Compte Expo : `hamza.kh`

## Architecture cible
- Application mobile hors connexion avec base locale SQLite.
- OPPO A12 (Android 9) comme serveur Wi-Fi central pour le pilote.
- 3 à 8 téléphones clients au démarrage.
- Modules : équipements, interventions, utilisateurs et tableau de bord.
- Rôles : Administrateur, Responsable, Technicien et Opérateur.

## Démarrage
```bash
npm install
npx expo start
```

## Générer un APK Android
Le profil `preview` est configuré pour produire un APK installable :
```bash
npx eas-cli@latest build --platform android --profile preview
```

La première version initialise l'interface et la navigation. La base SQLite, l'authentification, les échanges réseau locaux et la synchronisation seront ajoutés dans les prochaines étapes.
