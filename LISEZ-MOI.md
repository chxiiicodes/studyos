# StudyOS — installation (2 minutes)

StudyOS est une application web installable : elle s'ouvre en plein écran comme une vraie app et fonctionne **sans internet**. Toutes tes données restent sur ton téléphone.

## 1. Mettre le dossier en ligne (une seule fois, gratuit)
**Option la plus simple : Netlify Drop**
1. Va sur https://app.netlify.com/drop
2. Glisse le dossier `app` (le contenu de ce zip décompressé).
3. Tu obtiens une adresse en `https://….netlify.app`.

**Autre option : GitHub Pages**
1. Crée un dépôt, envoie-y le contenu du dossier `app` à la racine.
2. Settings > Pages > Branch `main` / `/root`.

## 2. L'installer sur Android
1. Ouvre l'adresse dans **Chrome**.
2. Menu ⋮ > **Installer l'application** (ou « Ajouter à l'écran d'accueil »).
3. Ouvre StudyOS depuis l'icône : plein écran, hors ligne.
Après la première ouverture avec internet, tout est mis en cache : tu n'as plus besoin de réseau.

## 3. Important
- **Sauvegarde** : Réglages > Sauvegarde complète (JSON). Le stockage est local : si tu effaces les données de Chrome ou désinstalles l'app, tout est perdu sans sauvegarde.
- Chrome demande la permission des notifications au premier démarrage d'une session (facultatif). Une notification affiche la session en cours ; le chronomètre lui-même reste exact même si l'app est fermée, car il se calcule depuis l'heure de début enregistrée.
- Pour mettre à jour l'app : remplace les fichiers en ligne, puis rouvre l'app avec internet.

## Tests (développeurs)
`node --test tests/domain.test.mjs`
