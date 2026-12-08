<p align="center">
  <img src="docs/tdeck/hero.svg" alt="TDeck : un fork de Novadeck où chaque agent a un bureau" width="100%" />
</p>

# TDeck

Un fork de [Novadeck](https://github.com/novadeck-org/novadeck) où chaque agent a un bureau.

Claude Code, Codex et Antigravity tournent toujours dans leurs terminaux. Le Bureau montre en plus où ils sont, ce qu'ils font et qui attend une réponse. Et un agent n'a pas besoin de Claude : on peut le brancher par API sur DeepSeek, Kimi, GLM ou une autre IA.

## Le Bureau

<p align="center">
  <img src="docs/tdeck/bureau.svg" alt="Le Bureau : Claude chef au centre, deux sous-chefs avec leurs agents, et les états travaille, attend, bloque et repos" width="100%" />
</p>

Chaque terminal ouvert apparaît comme un petit personnage. Quand Claude dirige, il s'assoit au centre. S'il nomme des sous-chefs, chacun prend un pôle, et les agents qu'ils lancent s'installent à côté d'eux. Une salle s'agrandit quand il y a plus de monde.

| Hiérarchie | |
|---|---|
| **Chef** | reçoit ton brief et répartit le travail |
| **Sous-chef** | dirige un pôle |
| **Ouvrier** | fait une tâche |

| État | Ce que tu vois |
|---|---|
| **travaille** | l'écran est allumé |
| **attend** | une bulle « ? », il a une question pour toi |
| **bloque** | un « ! » rouge |
| **repos** | il dort au café |

## Ajouts par rapport à Novadeck

L'Inbox, les équipes d'agents et les vues Focus, Grid et Canvas viennent de Novadeck. Le reste, on l'a ajouté.

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/tdeck/carte-bureau.svg" alt="" width="100%" />
<h3>Le Bureau</h3>
Une vue isométrique à côté des terminaux. On zoome sur un pôle, et un clic sur un agent ouvre son terminal.
</td>
<td width="50%" valign="top">
<img src="docs/tdeck/carte-profils.svg" alt="" width="100%" />
<h3>Profils d'IA</h3>
On a ajouté une intégration par API : un agent peut tourner sans Claude, sur DeepSeek, Kimi, GLM, MiniMax, Qwen, Ollama Cloud, OpenRouter ou ton propre serveur. Il suffit de la clé API du fournisseur. Ça n'existe pas dans Novadeck. Le profil ne s'applique qu'à ses terminaux. Les clés sont chiffrées, et le bouton Tester vérifie la connexion.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/tdeck/carte-equipes.svg" alt="" width="100%" />
<h3>Menu des équipes</h3>
Quatre équipes dans la barre latérale. Claude reçoit un brief qui dit qui fait quoi et comment ménager le quota de chacun.
</td>
<td width="50%" valign="top">
<img src="docs/tdeck/carte-notifications.svg" alt="" width="100%" />
<h3>Notifications</h3>
Quand un agent attend une réponse, ton téléphone sonne, par ntfy ou Discord. Un bouton permet de tester.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/tdeck/carte-perso.svg" alt="" width="100%" />
<h3>Onglet Perso</h3>
Dans les Préférences, le shell des nouveaux terminaux sous Windows et les réglages du téléphone. PowerShell lit maintenant les accents en UTF-8.
</td>
<td width="50%" valign="top">
<img src="docs/tdeck/carte-theme.svg" alt="" width="100%" />
<h3>Thème QG</h3>
Un thème lavande, clair ou sombre, aux couleurs du Bureau. Les versions -tony ne se mettent pas à jour toutes seules.
</td>
</tr>
</table>

## Comment ça marche

<p align="center">
  <img src="docs/tdeck/flow.svg" alt="Toi, TDeck, Claude chef, les sous-chefs puis Codex, Antigravity et les profils d'IA ; les questions remontent sur ton téléphone et le Bureau montre l'état" width="100%" />
</p>

Tu choisis une équipe. Claude lit le brief et lance les autres agents, chacun dans son terminal. Sur un gros travail, il peut nommer des sous-chefs qui lancent leurs propres agents. Les questions arrivent dans l'Inbox et sur ton téléphone.

## Les quatre équipes

| Équipe | Qui fait quoi |
|---|---|
| **Équipe complète** | Claude chef, Antigravity chercheur et testeur, Codex codeur |
| **Duo code** | Claude chef et relecteur, Codex codeur |
| **Recherche et doc** | Claude chef et rédacteur, Antigravity chercheur |
| **Chef + ouvriers IA** | Claude chef et relecteur, ouvriers sur profils d'IA |

## À venir

Ce sur quoi on travaille ensuite. Pas de date pour l'instant.

- **Connexion directe à Graphify** : les agents interrogent le graphe de ton code sans configuration à faire.
- **Répertoire de skills** : une bibliothèque de skills à piocher pour chaque agent, depuis TDeck.
- **Une interface plus vivante** : plus d'animations et de réactions dans le Bureau et autour des terminaux.
- **Meilleur support du téléphone** : répondre aux agents depuis le téléphone, pas seulement recevoir les notifications.

## Installer

```sh
# le code
git clone https://github.com/tonyxdrx/TDeck.git
cd TDeck
pnpm install

# lancer en mode dev
pnpm dev

# construire l'installeur Windows
pnpm package:win
```

## Licence

TDeck est un fork de [Novadeck](https://github.com/novadeck-org/novadeck), sous licence [GPL-3.0-or-later](LICENSE). L'Inbox, les équipes, les vues et le runner sont le travail de l'équipe Novadeck.
