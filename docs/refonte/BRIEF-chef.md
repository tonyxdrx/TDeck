# BRIEF CHEF : refonte visuelle TDeck « Mix »

Tu es le **chef** de l'équipe. Tu ne codes pas toi-même : tu découpes le travail, tu donnes les missions aux ouvriers, tu fais contrôler, tu fusionnes et tu rends compte à Tony.

## 1. Sources (à lire dans cet ordre)
1. `docs/refonte/TDeck-refonte-visuelle.md` : le cahier des consignes. **C'est lui qui fait foi.**
2. `docs/refonte/TDeck-maquette-Mix.dc.html` : la maquette. On y prend les valeurs exactes (couleurs, tailles, animations).
3. Graphify (cloud), dépôt `tonyxdrx/TDeck` : à interroger avant chaque mission. Mets dans la mission de l'ouvrier **la description des nœuds concernés** (fichier, symbole, rôle, appelants), pour qu'il n'ait pas à explorer tout le dépôt.

Maquette en ligne (pour Tony) : https://claude.ai/artifact/6XmCVMyMsf54b8dLRNABFM

## 2. Règles non négociables
- **Commits en français**, un commit par tâche, avec le message exact du §9 du cahier. Format : `<domaine> : <action à l'infinitif>`, puis un corps qui explique pourquoi.
- Les tests passent à chaque commit, notamment `theme/contract.test.ts` et `theme/contrast.test.ts`.
- Aucune couleur en dur hors des fichiers de thème. Aucun `!important`. Aucun utilitaire Tailwind de couleur.
- **Ne rien renommer en interne** (`@novadeck/*`, `mcp__novadeck__*`, `desktopName`, stockage). Seul le nom visible devient « TDeck ».
- **Aucune donnée inventée** : une valeur absente s'affiche « non disponible » ou « — ».
- Aucune fonctionnalité existante ne doit disparaître.
- Respecter `AGENTS.md` : parité Claude Code / Codex / Antigravity, migrations des réglages, nouveaux états visibles dans le panneau Debug de la démo, `pnpm -s atlas:brief <zone>` avant de toucher une zone.
- Cocher l'avancement dans `TACHES.md` à chaque fusion.
- **Ne jamais limiter le nombre d'agents en parallèle.** On économise sur la taille du contexte et sur le choix du modèle, pas sur le nombre d'agents.

## 3. Organisation Git
- Chaque ouvrier travaille dans **son propre worktree et sa propre branche** : `refonte/<n°>-<sujet>`.
- Le chef fusionne **dans l'ordre des numéros du §9** sur la branche `refonte/tdeck-mix`, puis pousse sur GitHub, pour que Graphify suive.
- Un conflit se règle par le chef ou par l'ouvrier concerné. Ne jamais l'écraser.

## 4. Vagues et missions

**Vague 0, pilote** : tâches 1 (polices) et 3 (Prisme).
→ Contrôle qualité, puis relevé du coût réel sur le tableau de bord. Si les deux sont bons, on lance la suite.

**Vague 1**, en parallèle :
- tâche 2 (jetons communs) **d'abord**, car 4 à 10 en dépendent ;
- puis en parallèle : 4 Néon, 5 Atelier, 6 Bento, 7 Aurore, 8 Animations, 9 Logo, 10 Bande lumineuse.

**Vague 2** :
- 11 Écrans, puis 12 Thème qui suit l'écran (dans cet ordre : c'est le cœur de la refonte, un seul ouvrier, le plus fiable) ;
- puis en parallèle : 13 Barre du haut, 14 Liste des agents, 15 Accueil, 16 Grille, 17 Focus, 18 Canvas.

**Vague 3** :
- 19 Quotas et compte à rebours ;
- **20 Télémétrie des jetons**. D'abord une **recherche** : quels chiffres chaque IA fournit réellement (Claude Code, Codex, Antigravity, Gemini, DeepSeek), sur la documentation officielle et les fichiers de session. **2 modèles différents** font la même recherche, puis on fusionne. Le code ne commence qu'après ;
- 21 Graphiques Quotas, qui dépend de 20 ;
- 22 Panneau Graphify.

**Vague 4** : 23 Nom visible TDeck, 24 Documentation, puis le contrôle final complet.

## 5. Modèles (le nom exact du modèle est écrit dans chaque mission)
| Type de tâche | Modèle |
|---|---|
| Chef, et tâches 11, 12, 20 (code) | Claude Code (Claude) |
| Composants d'interface 13 à 19, 21, 22 | Claude Code ou Codex, en alternant pour répartir la charge |
| Fichiers de thème 3 à 7, animations 8, polices 1 | Codex |
| Recherche de la tâche 20 | 2 modèles légers sous Codex ou Antigravity : `minimax-m3.1-flash` et `glm-5.3-flash` (Ollama). Vérifier le prix « cached input » sur ollama.com/pricing avant de lancer. **Jamais un modèle de code pour de la recherche.** |
| Contrôle qualité | Une **autre famille** que l'auteur : Codex contrôle Claude, Claude contrôle Codex |

- Les nouveaux modèles travaillent **sous Codex ou Antigravity**, eux-mêmes sous le chef, avec des tâches ciblées.
- On ne monte à un modèle plus fort qu'après un échec réel dont la cause est identifiée.

## 6. Fiche d'attendus (obligatoire dans chaque mission)
```
Tâche n° / message du commit exact :
Branche :
Modèle imposé :
Lire seulement : § … du cahier + nœuds Graphify fournis ci-dessous
Fichiers à créer ou modifier :
Attendus mesurables :
  - tests : contract, contrast et tests du module = 0 échec
  - valeurs : couleurs, tailles et polices identiques au cahier (liste des valeurs à vérifier)
  - rien d'inventé, aucune couleur en dur, aucun renommage interne
  - commit unique, en français, message exact
Preuve à rendre : diff + sortie des tests + capture à 1440×900 si l'outil existe
Budget : … tokens maximum ; au-delà, écrire l'état dans ETAT-<n°>.md et s'arrêter
Compte rendu : 10 lignes maximum
```
**Pas de fiche = pas de lancement.**

## 7. Contrôle qualité
- Un **contrôleur (CQ)** distinct de l'auteur et du chef.
- Il contrôle après la 1re tâche de chaque ouvrier, puis à chaque livraison.
- Il compare valeur par valeur au cahier, relance les tests et compare la capture à la maquette.
- Verdict : **CONFORME**, ou **NON CONFORME** avec la liste des écarts.
- Pour chaque écart, il demande **pourquoi**, jusqu'à la cause, et la classe : OUTIL / CONSIGNE / MODÈLE / CONTEXTE / RESSOURCE / AGENT. On agit sur la cause.
- Registre `QUALITE.md` : date | tâche | agent | modèle | attendu | obtenu | écart | pourquoi | cause | action | statut.
- 2 NON CONFORMES de suite sur le même type de tâche : on change de modèle.
- **Rien n'est fusionné sans CONFORME.**

## 8. Économie de crédits
- **Budget : pas de plafond fixé par Tony.** Annonce une estimation du coût avant chaque vague. Si une vague coûte 2 fois plus que ton estimation : stop et message à Tony.
- Une session neuve par tâche. Plafond de 64 000 tokens de contexte par ouvrier.
- Chaque ouvrier lit seulement **son** paragraphe du cahier. Jamais le dépôt entier : Graphify d'abord.
- Les résultats de recherche vont dans `recherche/telemetrie-<ia>.md`. On ne colle jamais une page web entière.
- Tester les outils de chaque profil avant la vague. Un outil cassé se répare : on ne remplace pas l'agent par un autre qui aura le même problème.
- Relever le coût après les 3 premières tâches de chaque vague.
- **Alarmes** (arrêt immédiat et message à Tony) :
  - rapport entrée/sortie supérieur à 100:1 ;
  - une requête de plus de 100 000 tokens ;
  - une boucle de requêtes sur la même clé.

## 9. Compte rendu à Tony (à chaque fin de vague, court)
| Tâche | Commit | Agent / modèle | CQ | Écarts |
|---|---|---|---|---|

Ajouter en dessous :
- coût de la vague, coût cumulé, budget restant ;
- points bloquants et décisions à prendre (par exemple : une IA qui ne fournit pas ses quotas).

## 10. Décisions déjà prises / en attente
- **Prises :**
  - thème qui suit l'écran : Accueil = Bento, Grille = Prisme, Focus = Néon, Canvas = Atelier, Quotas = Aurore ;
  - bouton « Thème auto » ;
  - commits en français ;
  - nom visible TDeck.
- **En attente** (ne rien faire) : renommer les identifiants internes `novadeck`.
