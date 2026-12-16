# Asphalte Express 2.0

Jeu d'arcade automobile (HTML/Canvas, sans build) + API Vercel Blob.

- **Garage** : 30 voitures (9 volent avec la touche F), améliorations Moteur / Pneus / Blindage.
- **Boutique** : voitures achetées avec les pièces ramassées sur la route (de 0 à 250 000).
- **Classement en ligne** : `api/leaderboard.js` (Classique, Chrono, Course).
- **Course en ligne** : `api/race.js`, salles avec code, même trafic pour tous, 3000 m.
- **Code secret** `admin` (onglet Codes) : toutes les voitures et améliorations gratuites.

## Déploiement Vercel
1. Importer le dépôt dans Vercel.
2. Storage → Create → Blob, puis le connecter au projet (ajoute `BLOB_READ_WRITE_TOKEN`).
3. Redéployer.
