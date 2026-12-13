# Congo Digital Academy

Site de Congo Digital Academy : formations en Data Science, Business Intelligence et intelligence artificielle pour les jeunes du Congo-Brazzaville.

**Apprends. Crée. Entreprends.**

## Contenu du dossier

```
congo-digital-academy/
├── index.html            page d'accueil (toutes les sections)
├── confidentialite.html  page confidentialité
├── css/style.css         styles (couleurs du Congo, version claire)
├── js/config.js          VOS RÉGLAGES : coordonnées de contact, clés Supabase (plus tard)
├── js/data.js            contenu : formations, projets, opportunités
├── js/main.js            fonctionnement : onglets, menu mobile, formulaire
└── assets/               logo et icône
```

Pas besoin de npm : c'est un site statique (HTML, CSS, JavaScript).

## Voir le site sur son Mac

```bash
cd ~/Documents/congo-digital-academy
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000. `Ctrl + C` pour arrêter.

## Modifier le site

- **Coordonnées de contact** : `js/config.js`
- **Formations, projets, opportunités** : `js/data.js`
- **Couleurs** : les variables en haut de `css/style.css` (`--blue` = vert principal, `--yellow`, `--red`…)

## Mettre le site sur GitHub (première fois)

1. Sur https://github.com, cliquer sur **New** (nouveau dépôt), le nommer `congo-digital-academy`,
   ne cocher **aucune** case (pas de README, pas de .gitignore), puis **Create repository**.
2. Dans le Terminal :

```bash
cd ~/Documents/congo-digital-academy
git init
git add .
git commit -m "Premier commit : site Congo Digital Academy"
git branch -M main
git remote add origin https://github.com/VOTRE-NOM-GITHUB/congo-digital-academy.git
git push -u origin main
```

Si GitHub demande un mot de passe, il faut un **jeton d'accès** (Settings › Developer settings ›
Personal access tokens), pas le mot de passe du compte. Plus simple : installer GitHub CLI
(`brew install gh`), puis `gh auth login` une fois.

## Envoyer une modification ensuite

```bash
git add .
git commit -m "Ce que j'ai changé"
git push
```

## Étapes suivantes

1. ✅ Site public
2. ✅ Hébergement Netlify : https://congodigitalacademy.com
3. ✅ Base de données Supabase (`supabase/schema.sql`)
4. ✅ Espace d'administration : https://congodigitalacademy.com/admin
5. ✅ Notification e-mail à chaque candidature (`supabase/functions/notifier-inscription`)
6. ✅ Formulaire de contact (`supabase/messages.sql`)
7. ✅ Espace étudiant : https://congodigitalacademy.com/espace (`supabase/espace.sql`, fonction `gerer-etudiant`)

## Gérer les cours (depuis /admin)

- **Formations & cours** : créer ou modifier une formation (elle apparaît sur le site), puis ajouter ses cours
  semaine par semaine (vidéo YouTube non répertoriée, texte, fichier PDF).
- **Étudiants** : donner accès à un étudiant (prénom, nom, e-mail, formation). Un mot de passe provisoire
  s'affiche avec un message prêt à envoyer par WhatsApp. L'étudiant le change à sa première connexion.

## Ajouter un administrateur

1. Supabase › Authentication › Users › Add user › Create new user (cocher « Auto Confirm User »).
2. Supabase › SQL Editor :

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'adresse@exemple.com';
```
