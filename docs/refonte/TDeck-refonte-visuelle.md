# TDeck : refonte visuelle « Mix », cahier des consignes

> Document à donner tel quel à l'agent (ou aux agents) qui implémente la refonte.
> Objectif : arriver **exactement** au rendu de la maquette « 5 · TDeck Mix ».
> Maquette : https://claude.ai/artifact/6XmCVMyMsf54b8dLRNABFM (fichier source : `Mix.dc.html`, joint).
> Code analysé : dépôt `tonyxdrx/TDeck`, commit `d3f2a81` (index Graphify du 7/12/2026).

---

## 0. Règles de travail (obligatoires)

1. **Tous les commits sont en français** (titre et corps). Voir le format au §9.
2. **Un commit = une étape du plan du §9**, dans l'ordre. Les tests doivent passer à chaque commit.
3. **Graphify d'abord** : avant de modifier un symbole, interroger Graphify (`graphify_find`, `graphify_callers`, `query_graph`) sur `tonyxdrx/TDeck`. Relire le fichier réel s'il a changé depuis le commit `d3f2a81`.
4. **Respecter le contrat de thème existant** (`docs/theming.md`) :
   - aucune couleur en dur dans les composants : les couleurs vivent **uniquement** dans les fichiers de thème (`frontend/ui/src/theme/*.css`). `theme/contract.test.ts` refuse les couleurs en dur (`colourLiterals`) ;
   - pas de `!important` ;
   - pas d'utilitaires Tailwind de couleur, d'arrondi, d'ombre, de police ou d'animation : `theme/contract.css` les supprime. Seuls les utilitaires de mise en page sont autorisés ;
   - chaque thème définit **tous** les jetons obligatoires (`frontend/ui/src/theme/tokens.ts`, `requiredTokens`) pour chaque schéma ;
   - le contraste est vérifié par `theme/contrast.test.ts` (texte ≥ 4,5:1).
5. **Ne pas renommer les identifiants internes** (`@novadeck/*`, outils `mcp__novadeck__*`, `desktopName` `dev.mzpk.novadeck`, dossier d'installation). Seul le **nom visible** devient « TDeck » (§8). Le renommage interne est une décision **en attente** : ne pas le faire sans accord écrit.
6. Ne rien supprimer des fonctions existantes (sessions, terminaux, inbox, worktrees, fichiers, historique, dictée vocale, profils d'IA, équipe).
7. `prefers-reduced-motion` coupe toutes les animations, dans la couche `accessibility` (`theme/accessibility.css`).
8. **Respecter `AGENTS.md`** à la racine du dépôt :
   - **parité des outils** : chaque fonction marche pareil dans Claude Code, Codex et Antigravity (quotas et jetons compris). Un manque qu'aucune source ne comble est un blocage à remonter à Tony ;
   - **migrations** : préférences, vue et thème enregistrés continuent de marcher après la mise à jour. Le nouveau champ `followView` et le nouvel écran ont une valeur par défaut et un test depuis la version précédente ;
   - **panneau Debug de la démo** : tout nouvel état de l'interface (écran Accueil, écran Quotas, quota à 80 %, « non disponible », Graphify non connecté…) doit être visible sur le backend de démo (`pnpm dev:previews`) ;
   - **brief d'architecture** : lancer `pnpm -s atlas:brief <zone>` avant de modifier une zone du code.

---

## 1. Ce qui existe déjà dans le code (vérifié)

| Sujet | Où | Ce qu'il faut savoir |
|---|---|---|
| Liste des thèmes | `frontend/ui/src/theme/themes.ts` | `ThemeEntry { id, name, schemes, sound, file?, formerIds? }`. Le 1er thème est celui par défaut (`coolant`). |
| Fichier CSS d'un thème | `frontend/ui/src/theme/<file ?? id>.css` | Le sélecteur de portée est `:root[data-theme="<id>"]`. Les variantes passent par `[data-scheme="dark"]`. |
| Application du thème | `frontend/ui/src/theme/apply.ts` → `applyAppearance(root, {theme, scheme})` | Pose `data-theme` et `data-scheme` sur `<html>`, puis émet l'évènement `themeChangeEvent`. |
| Ordre des couches CSS | `styles.css` | `@layer theme, base, components, themes, accessibility, utilities;` |
| Polices | `theme/fonts.css` (couche `base`), paquets `@fontsource*` dans `frontend/ui/package.json` | Déjà présentes : Archivo, Share Tech Mono, JetBrains Mono. |
| Vues | `frontend/core/src/types.ts` : `ViewMode = "focus" \| "grid" \| "canvas"` ; `viewModes` dans `frontend/core/src/state.ts` | La vue choisie est dans `WorkspaceState.view`. Les vues activées sont dans `preferences.enabledViews`. |
| Transitions de vue | `frontend/ui/src/layouts/transition.ts` (`transitionView`, View Transitions API) | Réutiliser cette fonction pour le changement de thème. |
| Panneaux latéraux | `sidebarPanels` (terminals, inbox, sessions, worktrees, files, history) ; `frontend/ui/src/shell/WorkspaceSidebar.tsx` | |
| Quotas (télémétrie) | `contract/protocol/src/agents.ts` (`agentTelemetry`), `harnesses/claude/src/usage.ts` (`usageWindows`), `backend/runner/src/harnesses/limits-reading.ts`, `frontend/core/src/agents/account-usage.ts` (`accountUsage`), `frontend/ui/src/app/controller/footer-accounts.ts` (`useAccounts`) | Chaque fenêtre de quota a la forme `{ minutes, used, resetsAt, scope? }`. Claude remonte sa fenêtre 5 h, la semaine et les fenêtres par modèle. Codex remonte ses limites. La télémétrie contient aussi `context`, `model` et `effort`. |
| Logo | `frontend/toolkit/src/NovaLogo.tsx`, `nova-logo.css` | À remplacer par le logo texte TDeck (§5). |
| Nom de l'app | `apps/desktop/package.json` : `productName: "Novadeck"` | |

**Non trouvé dans le code** (à créer ou à vérifier) :
- le nombre de jetons **par heure** et la répartition **entrée / sortie / cache** : la télémétrie actuelle ne remonte que `context` et `limits` ;
- le coût en euros ;
- la connexion directe à Graphify depuis l'app.

Ces éléments sont traités au §6.3. Si une donnée n'existe pas, l'interface affiche « non disponible ». **Ne jamais inventer de chiffre.**

---

## 2. Concept

- **5 écrans**, et chacun a son thème quand « Thème auto » est activé.

| Écran | Thème | Esprit |
|---|---|---|
| Accueil | **Bento** | Tuiles colorées, chaleureux |
| Grille | **Prisme** | Sombre, façon Obsidian, terminaux côte à côte |
| Focus | **Néon** | Nuit, lumières de tableau de bord (HUD), un seul grand terminal |
| Canvas | **Atelier** | Clair, pastel, cartes qui flottent |
| Quotas | **Aurore** | Visualisation détaillée des quotas et des jetons |

- Un bouton **« Thème auto »** fait suivre le thème à l'écran. Désactivé, le thème reste fixe : on le choisit avec 5 pastilles de couleur.
- Le cadre commun (barre du haut, ruban d'icônes, liste des agents, panneau droit, barre d'état) change de couleurs, de polices et d'arrondis avec le thème, en **0,45 s**.

---

## 3. Technologies et prérequis

Rien à installer côté système. Paquets npm (versions vérifiées sur npm le 8/12/2026) :

| Paquet | Version | Usage |
|---|---|---|
| `@fontsource-variable/inter` | 5.3.1 | Texte de Prisme, Atelier et Aurore |
| `@fontsource/space-grotesk` | 5.3.1 | Titres d'Atelier et d'Aurore |
| `@fontsource/chakra-petch` | 5.3.1 | Titres de Néon |
| `@fontsource/outfit` | 5.3.1 | Texte de Bento |
| `@fontsource/fredoka` | 5.3.1 | Logo Bento |
| `@fontsource/syne` | 5.3.1 | Logo Prisme |
| `@fontsource/monoton` | 5.3.1 | Logo Néon |
| `@fontsource/caveat` | 5.3.1 | Logo Atelier |
| `@fontsource/orbitron` | 5.3.1 | Logo Aurore et titre des Quotas |
| `@fontsource-variable/jetbrains-mono` | déjà présent | Terminaux et chiffres |
| `d3-force` (optionnel) | 3.0.1 | Seulement pour un vrai graphe Graphify interactif. Le mini-graphe de la maquette est un SVG statique animé en CSS. |

- Installer avec le gestionnaire de paquets du dépôt (celui du fichier de verrouillage), dans `frontend/ui`.
- Importer **uniquement** les graisses utilisées (§4.2), dans `theme/fonts.css`, pour que tout marche **hors ligne**. Aucun appel à Google Fonts.

---

## 4. Jetons de design

### 4.1 Couleurs par thème

Correspondance avec les jetons obligatoires (`requiredTokens`) :

| Jeton TDeck (maquette) | Jeton du dépôt | Bento | Prisme | Néon | Atelier | Aurore |
|---|---|---|---|---|---|---|
| fond (`bg`) | `--color-canvas` | `#111318` | `#16161d` | `#0b0f1e` | `#eef0f6` | `#0a1020` |
| cadre (`sunk`) | `--color-shell` | `#14161c` | `#121218` | `#080c18` | `#f6f7fb` | `#0b1224` |
| panneau (`panel`) | `--color-paper` | `#1a1d24` | `#1a1a22` | `#0e1326` | `#ffffff` | `#0f172c` |
| doux (`soft`) | `--color-soft` | `#262a34` | `#262233` | `#141c36` | `#eef1fb` | `#16213d` |
| texte (`text`) | `--color-ink` | `#eef0f6` | `#e6e4f0` | `#d8e1ff` | `#1d2130` | `#e3ecff` |
| texte secondaire | `--color-muted` | `#a3a8b8` | `#9b98ad` | `#8a96c2` | `#5d6478` | `#8fa0c8` |
| bordure | `--color-line` | `#2c303b` | `#2a2a36` | `#1c2440` | `#e1e4ee` | `#1e2a48` |
| bordure forte | `--color-line-strong` | `#3a3f4c` | `#3a3150` | `#2a3866` | `#c9cfde` | `#2a3a66` |
| accent | `--color-strong` | `#ffd166` | `#a88bfa` | `#5ee7ff` | `#3b5bdb` | `#4ff0c8` |
| accent survolé | `--color-strong-hover` | `#ffe29a` | `#c4b5fd` | `#a8f3ff` | `#2b44a8` | `#8af5da` |
| texte sur accent | `--color-on-strong` | `#111318` | `#16161d` | `#070a14` | `#ffffff` | `#0a1020` |
| piste de jauge (`track`) | nouveau : `--color-track` | `#2c303b` | `#2a2a36` | `#1c2440` | `#e1e4ee` | `#1e2a48` |
| succès (`good`) | ton existant « succès » | `#7ee2b8` | `#7be0a8` | `#b8ff5e` | `#1d7a4f` | `#4ff0c8` |
| trait de graphe (`line`) | nouveau : `--color-graph-line` | `#4a5d80` | `#4a3f66` | `#24305a` | `#b8c0d6` | `#2a3a66` |
| schéma | `data-scheme` | dark | dark | dark | **light** | dark |

- `--color-scrim`, `--color-selection`, `--color-shadow` et les **tons** (`--color-<ton>` et `--color-<ton>-fg`, liste dans `tokens.ts`) : partir des valeurs du schéma correspondant de `coolant.css`, puis les teinter avec l'accent du thème. Le test de contraste doit passer.
- Les valeurs `--color-line-strong` et `--color-strong-hover` de Bento, Néon, Atelier et Aurore ne figurent pas dans la maquette : ce sont des propositions à vérifier à l'écran.

**Bande lumineuse du haut** (4 px, dégradé qui défile) : nouveau jeton `--tdeck-strip`.

| Thème | Dégradé (90deg) |
|---|---|
| Bento | `#ffd166, #ff9f6b, #ff6fa8, #7ee2b8, #ffd166` |
| Prisme | `#a88bfa, #f07cb4, #6cc4f0, #a88bfa` |
| Néon | `#5ee7ff, #ff6bd6, #b8ff5e, #5ee7ff` |
| Atelier | `#3b5bdb, #8bb8f5, #b9a2f5, #ffb48a, #3b5bdb` |
| Aurore | `#4ff0c8, #4fa8ff, #a98bff, #ff7eb6, #4ff0c8` |

Elle porte aussi une lueur : `box-shadow: 0 0 14px var(--color-strong), 0 0 4px var(--color-strong)`.

**Couleurs des agents** : nouveaux jetons `--agent-claude`, `--agent-deepseek`, `--agent-codex` et `--agent-gemini`. Une IA ajoutée plus tard reçoit son propre jeton.

| Agent | Thèmes sombres | Atelier (clair) | Pastel (cartes Canvas) |
|---|---|---|---|
| Claude | `#f0a46c` | `#b5531a` | `#ffe4d1` |
| DeepSeek | `#7be0a8` | `#1d7a4f` | `#d7f5e6` |
| Codex | `#6cc4f0` | `#1f5fa8` | `#dcebff` |
| Gemini | `#f07cb4` | `#a8327a` | `#fbe0ef` |

**Niveaux des quotas** : moins de 60 % = jeton succès ; de 60 à 79 % = `#ffb45e` ; 80 % et plus = `#ff6b8b`. Nouveaux jetons `--quota-ok`, `--quota-warn`, `--quota-danger`.

**Couleurs propres à la vue Focus (Néon)**, en plus des jetons du thème : magenta `#ff6bd6`, vert `#b8ff5e`, ambre `#ffc65e`, fond du terminal `#070a14`.

### 4.2 Typographie

| Thème | Texte | Titres (`--font-head`) | Logo TDeck |
|---|---|---|---|
| Bento | Outfit 400/500/600 | Outfit 700 | **Fredoka 700**, 24 px, texte en dégradé `#ffd166 → #ff9f6b → #ff6fa8` qui défile |
| Prisme | Inter 400–700 | Inter 600 | **Syne 800**, 20 px, interlettrage −0,5 px, dégradé `#a88bfa → #f07cb4 → #6cc4f0` qui défile |
| Néon | JetBrains Mono 400/500 | Chakra Petch 600, MAJUSCULES, interlettrage 1,5 px | **Monoton 400**, 22 px, interlettrage 2 px, couleur `#5ee7ff`, halo néon et grésillement |
| Atelier | Inter | Space Grotesk 600 | **Caveat 700**, 30 px, couleur `#3b5bdb` |
| Aurore | Inter | Space Grotesk 600 | **Orbitron 900**, 18 px, interlettrage 3 px, dégradé `#4ff0c8 → #4fa8ff → #a98bff` qui défile |

- Taille de base : 13 px.
- Les terminaux et tous les chiffres sont en JetBrains Mono.
- Les étiquettes de section font 11 px, en majuscules, avec 1 px d'interlettrage et la couleur `muted`.

### 4.3 Arrondis

| Jeton | Bento | Prisme | Néon | Atelier | Aurore |
|---|---|---|---|---|---|
| `--radius-s` | 10 px | 6 px | 2 px | 8 px | 8 px |
| `--radius-m` | 12 px | 8 px | 2 px | 10 px | 10 px |
| `--radius-l` | 16 px | 10 px | 2 px | 14 px | 12 px |
| tuiles | 22 px | 10 px | 0 | 14 px | 12 px |

---

## 5. Mise en page (fenêtre de référence : 1440 × 900)

```
┌──────────────────────── bande lumineuse 4 px ──────────────────────────┐
│ Barre du haut 52 px : [logo T + TDeck + /projet] [Accueil|Grille|Focus|Canvas|Quotas]
│                       ……… [Recherche Ctrl K 300 px] [Thème auto] [● ● ● ● ●]
├──┬────────────┬──────────────────────────────────────────┬─────────────┤
│52│ Agents     │ ZONE CENTRALE (contenu selon l'écran)    │ Panneau     │
│px│ 220 px     │ marge intérieure 14 px, espacement 12 px │ droit 280px │
│  │            │                                          │ Quotas      │
│  │ + Skills   │                                          │ Jetons      │
│  │ épinglés   │                                          │ Graphify    │
│  │            │                                          │ Notifs      │
├──┴────────────┴──────────────────────────────────────────┴─────────────┤
│ Barre d'état 28 px (mono 11 px) : ⎇ branche · agents · jetons · Claude 5 h : x % ⟳ … · Graphify │
└─────────────────────────────────────────────────────────────────────────┘
```

**Ruban d'icônes (52 px)** : boutons de 36 px, icônes SVG au trait (épaisseur 2), dans cet ordre : Sessions, Fichiers, Graphe, Skills, Jetons, Dictée. L'élément actif a le fond `soft` et la couleur de l'accent. Chaque bouton a un `aria-label`.

**Liste des agents (220 px)** : une carte-bouton par agent.
- Ligne 1 : pastille de 8 px (qui pulse si l'agent est actif), nom en gras, statut à droite dans la couleur de l'agent.
- Ligne 2 : la tâche, en `muted`, 12 px.
- Ligne 3 : la barre de contexte (4 px), dans la couleur de l'agent.
- Ligne 4 : « contexte x % · n jetons », en mono 10 px.
- L'agent sélectionné a une bordure de sa couleur et le fond `soft`. Un clic le sélectionne (c'est lui qui s'ouvre en Focus).

**Panneau droit (280 px)**, de haut en bas :
1. **Quotas** : les 2 fenêtres qui limitent le plus (`busiest` dans `accountUsage`). Pour chacune : libellé, pourcentage, barre de 6 px et « ⟳ réinitialisation dans 2 h 14 min 05 s », mis à jour **chaque seconde**. Un lien « Détails › » ouvre l'écran Quotas.
2. **Jetons du jour** : total, barre empilée par agent, part du budget, petite courbe.
3. **Graphify** : état (« ● connecté »), mini-graphe animé, `dépôt · nœuds · liens`, impact des changements en cours, boutons « Ouvrir le graphe » et « Réindexer ».
4. **Notifications** : la plus récente en premier.

### 5.1 Écran Accueil (Bento)

- Titre : « Bonjour <prénom> » (30 px) et la date au-dessus. À droite, « n agent(s) attend(ent) ta réponse ».
- Grille de 4 colonnes × 3 lignes, espacement 12 px, tuiles arrondies à 22 px :
  - **Reprendre** (2 × 2) : la session qui attend, extrait du terminal, boutons « Reprendre en Focus » (accent, avec une onde lumineuse) et « Valider sans ouvrir ». Contour coloré.
  - **Lancer** (1 × 1, fond `#2e2a1a`) : 4 boutons (Claude, DeepSeek, Codex, Équipe).
  - **Suggestion** (1 × 1, fond `#2a2135`) : une action proposée, par exemple « Codex a fini : lancer le skill review ? ».
  - **Fil de la journée** (2 × 1, fond `#1b2a24`).
  - **Fichiers récents** (4 × 1).
- Les tuiles apparaissent en cascade (décalage de 80 ms) et se soulèvent de 4 px au survol.

### 5.2 Écran Grille (Prisme)

- Grille de 2 colonnes, espacement 10 px.
- Chaque terminal : en-tête (pastille, tâche, statut), puis les lignes en mono 12 px, interligne 1,75. Le symbole de début de ligne prend la couleur de l'agent.
- Pied du terminal : `agent · contexte x % · n jetons`.
- Le terminal qui attend une réponse a une bordure `#4a3f66` et un halo violet qui respire (période 2,8 s).
- Un curseur `▋` clignote sur la dernière ligne des agents actifs.

### 5.3 Écran Focus (Néon)

- Un seul grand terminal, fond `#070a14`, avec 4 coins lumineux de 16 px (bordures de 2 px dans la couleur de l'agent) qui pulsent.
- En-tête : `AGENT // TÂCHE` en Chakra Petch avec un halo néon. À droite, « contexte x % · n jetons ».
- Les lignes sont numérotées (`01`, `02`…), en mono 13 px, interligne 2.
- Champ de consigne en bas, avec un bouton « ● micro » magenta (dictée vocale existante).
- En dessous : une rangée de vignettes, une par agent, avec une bordure haute de 2 px dans sa couleur. Un clic change l'agent affiché.

### 5.4 Écran Canvas (Atelier)

- Le canevas existant reste. Seul le décor change : fond `#f6f7fb` avec une trame de points (`#d5d9e6`, 1 px tous les 18 px).
- Fenêtres des agents en cartes blanches de 300 px, arrondies à 14 px, avec un en-tête pastel et le texte dans la couleur foncée de l'agent.
- Les cartes flottent doucement (±5 px, 4 s, décalage de 0,8 s par carte). Les liens entre cartes sont en pointillés qui défilent.
- Le zoom reste en bas à gauche.

### 5.5 Écran Quotas (Aurore), la visualisation poussée

- **En-tête** : « Quotas & jetons » en Orbitron 20 px, sous-titre « vue détaillée, mise à jour en direct », sélecteur de période **24 h / 7 jours / 30 jours**.
- **5 cartes de quota** (grille de 5 colonnes). Chaque carte :
  - bordure haute de 3 px à la couleur de l'IA ;
  - **anneau de 64 px** (`conic-gradient`) avec le pourcentage au centre ;
  - « utilisé / sur … » ;
  - compte à rebours « ⟳ dans … » en mono 10 px, à la seconde ;
  - projection « au rythme actuel : plein dans … ». La projection est calculée à partir de la pente d'utilisation sur les 30 dernières minutes. Sans données suffisantes, afficher « rythme inconnu ».
  - La couleur de l'anneau suit les niveaux du §4.1.
- **Jetons par heure** : barres empilées par agent sur 24 colonnes, hauteur 150 px, légende des agents, détail au survol (« il y a n h : x k jetons »), axe « il y a 24 h … maintenant ».
- **Entrée · sortie · cache** : une barre par agent (entrée pleine, sortie à 55 % d'opacité, cache à 25 %).
- **Tableau par session** : Agent, Tâche, Entrée, Sortie, Cache, Contexte (mini-barre), Coût estimé. Le tableau défile horizontalement si la fenêtre est étroite.
- Fenêtres à afficher, d'après la télémétrie existante :
  - Claude : 5 h, semaine et fenêtres par modèle ;
  - Codex : ses limites ;
  - Antigravity (`agy`) : ses quotas, si présent ;
  - Gemini et DeepSeek : **à brancher**, voir le §6.3.

---

## 6. Architecture

### 6.1 Thème qui suit l'écran

**Choix d'architecture : ne pas toucher à `ViewMode`.** Le type est enregistré dans l'état, les URL et les préférences, donc le modifier casserait les sessions sauvegardées. On ajoute un **niveau d'écran** au-dessus :

```ts
// frontend/core/src/types.ts
export type Screen = "home" | "workspace" | "quotas"
// L'écran « workspace » garde ViewMode (focus | grid | canvas) tel quel.

// frontend/ui/src/theme/view-theme.ts (nouveau)
export type ViewKey = "home" | "grid" | "focus" | "canvas" | "quotas"
export const themeOfView: Record<ViewKey, ThemeId> = {
  home: "bento", grid: "prisme", focus: "neon", canvas: "atelier", quotas: "aurore",
}
export const viewKeyOf = (screen: Screen, view: ViewMode): ViewKey =>
  screen === "workspace" ? view : screen
```

1. **Préférence** (`preferences.appearance`) : ajouter `followView: boolean` (par défaut `true`). Le thème fixe reste la préférence `theme` existante.
2. **Hook** `useViewTheme()`, monté une seule fois dans `App.tsx` :
   - si `followView` est actif, chaque changement de `screen` ou de `view` appelle `applyAppearance(document.documentElement, resolveAppearance({ theme: themeOfView[key], scheme: "system" }, systemDark, themes))` ;
   - si `followView` est désactivé, on applique la préférence existante, sans rien changer.
   - Le schéma vient de la liste `schemes` du thème : Atelier = `["light"]`, les autres = `["dark"]`. `resolveAppearance` choisit déjà le bon.
3. **Transition** : appeler la mise à jour dans `transitionView()`, qui utilise la View Transitions API (déjà en place). Les éléments du cadre portent la classe `skin` : `transition: background-color .45s, color .45s, border-color .45s`.
4. **Enregistrer les thèmes** dans `themes.ts`, **après** `coolant`. `coolant` reste en tête pour ne pas changer le thème par défaut des réglages existants :
   ```ts
   { id: "bento",   name: "Bento",   schemes: ["dark"],  sound: "felt" },
   { id: "prisme",  name: "Prisme",  schemes: ["dark"],  sound: "felt" },
   { id: "neon",    name: "Néon",    schemes: ["dark"],  sound: "felt" },
   { id: "atelier", name: "Atelier", schemes: ["light"], sound: "felt" },
   { id: "aurore",  name: "Aurore",  schemes: ["dark"],  sound: "felt" },
   ```
   - Pour `sound`, choisir parmi les `noticeSounds` existants (dossier `sounds/`).
   - **Option** : faire de « TDeck Mix » le thème par défaut (`followView: true`) pour les nouveaux utilisateurs seulement.
5. **Un fichier CSS par thème** : `theme/bento.css`, `prisme.css`, `neon.css`, `atelier.css`, `aurore.css`, dans la couche `themes`, avec la portée `:root[data-theme="<id>"]`. Importés dans `styles.css` **avec** `layer(themes)`.
6. **Barre du haut** : le sélecteur d'écran devient `Accueil | Grille | Focus | Canvas | Quotas`. Les vues désactivées dans `enabledViews` sont masquées, comme aujourd'hui. Le clavier existant (`view.step`) parcourt Grille, Focus et Canvas. Ajouter les commandes `screen.home` et `screen.quotas` dans `keymap.ts`.
7. **URL** : `useRouteSync` doit connaître les écrans `home` et `quotas`, par exemple les routes `/home` et `/quotas`. Une ancienne URL sans écran ouvre `workspace`.

### 6.2 Logo TDeck

- Nouveau composant `frontend/toolkit/src/TDeckLogo.tsx`, avec sa recette `tdeck-logo.css`. Il remplace l'usage visible de `NovaLogo`. Garder `NovaLogo` dans le code si d'autres modules l'importent.
- Rendu : un carré de 28 px (fond accent, lettre « T » en `on-strong`), puis le mot « TDeck ».
- La police, la taille, l'interlettrage et l'effet du mot viennent de **jetons de thème** : `--logo-font`, `--logo-size`, `--logo-weight`, `--logo-spacing`, `--logo-fill` (couleur ou dégradé), `--logo-effect` (`none` | `gradient` | `neon`).
  - `gradient` : `background-clip: text` et une animation `slide` de 6 s.
  - `neon` : `text-shadow: 0 0 6px currentColor, 0 0 16px currentColor` et l'animation `flick` de 5 s.

### 6.3 Données : quotas, jetons, Graphify

**Quotas (existant)**
- Lire `accountUsage(seats, telemetry, now, order)`. Chaque fenêtre donne `name`, `scope`, `minutes`, `used`, `resetsAt`.
- Compte à rebours : `resetsAt - Date.now()`, rafraîchi par **un seul** `setInterval` de 1 s, partagé dans un petit store `useNow(1000)`. Ne pas créer un minuteur par composant.
- Format : `j h min` au-delà de 24 h, sinon `h min s` (exemple : « 2 h 14 min 05 s »).
- Projection : garder un historique de `used` par fenêtre (en mémoire, 60 points). « Plein dans » = `(100 - used) / pente`. Moins de 3 points, ou une pente nulle ou négative : afficher « rythme inconnu ».

**Jetons, entrée / sortie / cache, coût (à créer)**
- La télémétrie ne les contient pas aujourd'hui. Ajouter un champ optionnel `usage?: { input, output, cacheRead, cacheWrite }` à `agentTelemetry`, rempli par chaque harness **seulement si** l'IA fournit ces chiffres.
- Avant de coder chaque harness, vérifier dans sa documentation officielle et dans ses fichiers de session quels chiffres elle fournit réellement.
- Agrégation par heure dans un store côté interface : seaux de 1 h sur 30 jours, enregistrés dans les données locales de l'app.
- Coût : table de prix **configurable** dans les préférences. Sans prix renseigné, afficher « — » à la place d'un montant.
- Le budget quotidien des jetons est une préférence (vide par défaut, donc pas de barre de budget).

**Gemini et DeepSeek**
- Brancher leurs quotas ou leur crédit dans le même format `limits` si leurs outils les exposent.
- Sinon, la carte affiche « non disponible ». Ne pas inventer de valeur.

**Graphify**
- Module `frontend/core/src/graphify/` avec un client vers le serveur MCP Graphify configuré par l'utilisateur.
- Il récupère `graph_stats` (nœuds, liens, date d'indexation), `graphify_impact` sur les fichiers modifiés du worktree en cours (nombre de fichiers et de tests liés), et l'URL du graphe.
- Sans configuration : afficher « Graphify non connecté » et un bouton « Connecter ».
- « Réindexer » ne s'affiche que si l'outil correspondant existe.

### 6.4 Nouveaux fichiers (proposés)

```
frontend/ui/src/theme/bento.css | prisme.css | neon.css | atelier.css | aurore.css
frontend/ui/src/theme/motion.css          ← animations partagées (couche components)
frontend/ui/src/theme/view-theme.ts       ← themeOfView, viewKeyOf
frontend/ui/src/theme/useViewTheme.ts
frontend/ui/src/shell/ScreenSwitch.tsx    ← sélecteur Accueil…Quotas + Thème auto + pastilles
frontend/ui/src/shell/GlowStrip.tsx       ← bande lumineuse du haut
frontend/ui/src/shell/RightPanel.tsx      ← Quotas + Jetons + Graphify + Notifications
frontend/ui/src/home/HomeScreen.tsx       ← Bento
frontend/ui/src/quotas/QuotasScreen.tsx   ← Aurore : QuotaCard, HourlyTokens, IoCacheBars, SessionTable
frontend/ui/src/quotas/useNow.ts
frontend/toolkit/src/TDeckLogo.tsx + tdeck-logo.css
frontend/core/src/graphify/client.ts
```

Chaque composant a sa recette CSS à côté de lui, avec la forme seulement : toutes les valeurs visuelles sont des jetons.

---

## 7. Animations (`theme/motion.css`)

Copier ces images clés telles quelles (ce sont celles de la maquette) :

```css
@keyframes tdeck-pulse { 0%,100% { opacity:1; transform:scale(1) } 50% { opacity:.4; transform:scale(.75) } }
@keyframes tdeck-blink { 50% { opacity:0 } }
@keyframes tdeck-rise  { from { opacity:0; transform:translateY(8px) } to { opacity:1; transform:none } }
@keyframes tdeck-float { 0%,100% { transform:translateY(0) } 50% { transform:translateY(-5px) } }
@keyframes tdeck-dash  { to { stroke-dashoffset:-24 } }
@keyframes tdeck-slide { to { background-position:200% 0 } }
@keyframes tdeck-flick { 0%,92%,100% { opacity:1 } 94% { opacity:.55 } 96% { opacity:1 } }
@keyframes tdeck-glow  { 0%,100% { box-shadow:0 0 0 1px var(--color-line-strong) } 50% { box-shadow:0 0 22px 1px color-mix(in srgb, var(--color-strong) 35%, transparent) } }
@keyframes tdeck-halo  { 0%,100% { box-shadow:0 0 0 0 color-mix(in srgb, var(--color-strong) 45%, transparent) } 50% { box-shadow:0 0 0 8px transparent } }
```

| Classe | Effet | Où |
|---|---|---|
| `.is-live` | pulse 1,6 s, en boucle | pastilles d'agents actifs, « ● connecté », coins du Focus |
| `.has-cursor::after` | `▋` qui clignote toutes les 1 s (`steps(1)`) | dernière ligne d'un terminal actif |
| `.enter > *` | apparition de 0,5 s en `backwards`, décalage de 80 ms par enfant | lignes des terminaux, tuiles, notifications |
| `.lift:hover` | `translateY(-3px)` en 0,2 s | cartes, tuiles, vignettes |
| `.bob` | flottement de 4 s | cartes du Canvas |
| `.flow` | `stroke-dasharray:4 4` qui défile en 1,2 s | liens des graphes et du Canvas |
| `.glow` | halo de 2,8 s | terminal qui attend une réponse |
| `.halo` | onde de 2 s | bouton principal de l'Accueil, carré du logo Bento |
| bande du haut | `background-size:200% 100%`, défilement de 5 s | `GlowStrip` |

- **Important** : utiliser `backwards` et non `both` pour les apparitions, sinon le survol `.lift` ne marche plus.
- Dans la couche `accessibility` :
  ```css
  @media (prefers-reduced-motion: reduce) { * { animation: none; transition: none } }
  ```
  Ajouter `!important` seulement si la liste des exceptions de `docs/theming.md` le prévoit.

---

## 8. Nom « TDeck » (nom visible uniquement)

À modifier :
- `apps/desktop/package.json` : `productName` devient `"TDeck"`, `description` devient « Un espace de travail pour terminaux et agents en parallèle. » ;
- le titre de la fenêtre, la page « À propos » et les textes visibles qui disent « Novadeck » (chercher `Novadeck` avec une majuscule dans les fichiers `.tsx`, `.ts` et `.html` de `frontend/` et `apps/`, hors tests et hors identifiants) ;
- l'icône : `apps/desktop/resources/icon.svg`, régénérée avec `apps/desktop/scripts/render-icons.mjs`. Nouveau dessin : carré arrondi, « T » sur un fond en dégradé `#a88bfa → #f07cb4 → #6cc4f0` ;
- `README.md` : le titre et la présentation.

**À ne pas toucher** : `@novadeck/*`, `"novadeck": {…}` dans les `package.json`, `mcp__novadeck__*`, `desktopName`, les clés de stockage local, les dossiers d'installation.

---

## 9. Plan des commits (dans l'ordre, tous en français)

**Format** : `<domaine> : <action à l'infinitif>` sur 72 caractères au plus, puis une ligne vide, puis un corps qui explique **pourquoi**, en français.

Exemple :
```
Thèmes : ajouter la palette Prisme

Thème sombre façon Obsidian pour la vue Grille. Tous les jetons
obligatoires sont définis ; le test de contraste passe.
```

| # | Message du commit | Contenu |
|---|---|---|
| 1 | `Polices : ajouter les polices de la refonte TDeck` | paquets `@fontsource` du §3 et `theme/fonts.css` |
| 2 | `Thèmes : ajouter les jetons communs de la refonte` | `--color-track`, `--color-graph-line`, `--agent-*`, `--quota-*`, `--tdeck-strip`, `--logo-*` dans `tokens.ts` (optionnels) et dans `base.css` (valeurs par défaut) |
| 3 | `Thèmes : ajouter la palette Prisme` | `prisme.css` et l'entrée dans `themes.ts` |
| 4 | `Thèmes : ajouter la palette Néon` | `neon.css` |
| 5 | `Thèmes : ajouter la palette Atelier` | `atelier.css` (clair) |
| 6 | `Thèmes : ajouter la palette Bento` | `bento.css` |
| 7 | `Thèmes : ajouter la palette Aurore` | `aurore.css` |
| 8 | `Animations : ajouter les effets partagés de TDeck` | `motion.css` et la réduction des animations |
| 9 | `Logo : remplacer le logo visible par le logo TDeck` | `TDeckLogo` avec un effet par thème |
| 10 | `Interface : ajouter la bande lumineuse du haut` | `GlowStrip` |
| 11 | `Navigation : ajouter les écrans Accueil et Quotas` | type `Screen`, état, routes, raccourcis |
| 12 | `Thèmes : faire suivre le thème à l'écran affiché` | `followView`, `themeOfView`, `useViewTheme`, transition |
| 13 | `Interface : refondre la barre du haut` | `ScreenSwitch`, Thème auto, pastilles, recherche |
| 14 | `Interface : refondre la liste des agents` | cartes avec contexte et jetons |
| 15 | `Accueil : créer l'écran en tuiles Bento` | `HomeScreen` |
| 16 | `Grille : appliquer le style Prisme aux terminaux` | en-têtes, pieds, halo, curseur |
| 17 | `Focus : appliquer le style Néon` | coins lumineux, numéros de ligne, vignettes |
| 18 | `Canvas : appliquer le style Atelier` | trame de points, cartes pastel, flottement |
| 19 | `Quotas : afficher les fenêtres et le compte à rebours` | `useNow`, `QuotaCard`, panneau droit |
| 20 | `Télémétrie : remonter les jetons d'entrée, de sortie et de cache` | champ `usage`, harnesses où c'est disponible |
| 21 | `Quotas : ajouter les graphiques et le tableau détaillé` | `HourlyTokens`, `IoCacheBars`, `SessionTable`, projection |
| 22 | `Graphify : ajouter le panneau de connexion et d'impact` | client et panneau |
| 23 | `Marque : afficher le nom TDeck dans l'application` | §8 (nom visible seulement) |
| 24 | `Documentation : décrire les thèmes TDeck` | mise à jour de `docs/theming.md` et du README |

---

## 10. Critères d'acceptation

- [ ] Les tests existants passent, notamment `theme/contract.test.ts`, `theme/contrast.test.ts`, `boot.test.ts` et `apply.test.ts`.
- [ ] Les 5 thèmes sont dans Préférences et chacun passe les tests de contraste.
- [ ] Avec « Thème auto », chaque clic sur un écran change le thème en moins de 0,5 s, sans flash blanc.
- [ ] Avec « Thème auto » désactivé, le thème choisi par pastille reste le même sur tous les écrans, y compris après un redémarrage.
- [ ] Le logo TDeck change de police et d'effet dans les 5 thèmes, comme la maquette.
- [ ] La bande du haut prend le dégradé du thème et défile.
- [ ] Les comptes à rebours des quotas avancent à la seconde et correspondent à `resetsAt`.
- [ ] Aucune donnée inventée : un chiffre absent s'affiche « non disponible » ou « — ».
- [ ] Avec « réduire les animations », plus rien ne bouge.
- [ ] Aucun identifiant interne `novadeck` n'a été renommé.
- [ ] Tous les commits sont en français et suivent le §9.
- [ ] Contrôle visuel à 1440 × 900 : comparer chaque écran à la maquette « TDeck Mix ».
