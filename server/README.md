# Serveur central prodgmao (OPPO A12 / Termux)

Ce service expose une API locale sur le Wi-Fi du point d'accès. Il utilise uniquement les modules intégrés à Node.js et stocke son journal de synchronisation dans `data.json`.

## Installation sur le téléphone serveur
1. Installer Termux depuis une source officielle maintenue (F-Droid ou GitHub de Termux).
2. Ouvrir Termux et exécuter :

```sh
pkg update && pkg upgrade
pkg install git nodejs-lts
termux-wake-lock
git clone https://github.com/hamza-khaldi/prodgmao.git
cd prodgmao/server
```

3. Le dépôt est maintenant cloné et le terminal se trouve dans `prodgmao/server`.
4. Définir un secret long et privé (au moins 32 caractères) :

```sh
export PRODGMAO_SYNC_TOKEN='REMPLACER_PAR_UN_SECRET_LONG_ET_UNIQUE'
export PORT=3000
# Facultatif : active l'assistant IA intégré
export OPENAI_API_KEY='TA_CLE_API_OPENAI'
export OPENAI_MODEL='gpt-6-luna'
node server.js
```

Garder Termux ouvert et le point d'accès Wi-Fi actif. Désactiver l'optimisation batterie pour Termux. Le service doit être relancé après un redémarrage du téléphone.

## Configuration des clients
Dans prodgmao > Plus > Serveur central Wi-Fi :
- Adresse : `http://192.168.43.1:3000` seulement si cette adresse est bien la passerelle du hotspot OPPO. Sinon utiliser l'adresse réellement affichée par le réseau.
- Secret : saisir exactement la même valeur que `PRODGMAO_SYNC_TOKEN`.
- Tester le serveur, puis lancer Synchroniser.

## API
- `GET /health` : contrôle de disponibilité.
- `POST /api/sync` : envoi des modifications locales et réception des événements distants.
- `POST /api/assistant` : relais sécurisé vers l'API OpenAI Responses, activé uniquement si `OPENAI_API_KEY` est défini.

L'API OpenAI est facturée séparément de l'abonnement ChatGPT. La clé reste dans l'environnement Termux du serveur et ne doit jamais être placée dans l'application mobile. Le modèle par défaut est `gpt-6-luna`; il peut être changé avec `OPENAI_MODEL`.

## Limites de sécurité et d'exploitation
Ce serveur est destiné à un pilote sur hotspot privé. Le trafic HTTP n'est pas chiffré : ne pas exposer le port sur Internet ni sur un réseau public. Le secret partagé donne accès à la synchronisation à tout appareil qui le possède. Prévoir TLS, authentification individuelle, sauvegarde automatique, rotation du secret et tests de restauration avant usage industriel. Le journal JSON n'est pas un SGBD transactionnel et convient uniquement à un petit pilote.
