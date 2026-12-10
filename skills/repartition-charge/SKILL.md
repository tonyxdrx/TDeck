---
name: repartition-charge
description: Use when a chef or sub-chef assigns tasks to several AI tools (Claude Code, Codex, Antigravity, profiles) in TDeck or Novadeck. Spreads the work by capability and remaining quota so no subscription sits idle.
---

# Répartition de la charge entre les IA

Origine : décision de Tony du 10/12/2026. Le chef donnait presque tout à Codex et n'ouvrait jamais Antigravity. Claude, Codex et Antigravity sont 3 abonnements séparés : **un quota non utilisé est perdu.**

## Règle d'attribution, pour chaque tâche
1. **Qui sait faire ?** On garde les outils capables de faire ce type de tâche (code, interface, recherche, contrôle, doc).
2. **Qui a le plus de quota restant ?** Parmi eux, on choisit celui qui a le plus de marge : fenêtre de 5 h, puis semaine. Les chiffres viennent de la télémétrie de TDeck (panneau Quotas). Sans chiffre : celui qui a eu le moins de tâches dans la vague.
3. **Exception qualité** : on impose le « meilleur » outil seulement si l'écart est prouvé dans `QUALITE.md` (taux de conformité par outil et par type de tâche), et on note pourquoi.
4. Les profils (DeepSeek, Kimi, GLM…) passent toujours **sous Codex ou Antigravity**, avec des tâches ciblées.

## Équilibre
- Repère par vague : un outil capable de faire les tâches en reçoit **au moins ~25 %**. En dessous, le chef écrit pourquoi dans le compte rendu.
- Les contrôles qualité comptent aussi. Un contrôleur est toujours d'une autre famille que l'auteur, et Codex et Antigravity **alternent** comme contrôleurs.
- Un outil proche de 80 % de sa fenêtre de 5 h ne reçoit plus de nouvelle tâche. Ses tâches vont à celui qui a le plus de marge.
- Ne jamais réduire le nombre d'agents en parallèle pour « équilibrer ». On répartit, on ne bride pas.

## Compte rendu de chaque vague
| Outil | Tâches faites | Contrôles faits | Quota 5 h utilisé | Quota semaine utilisé |
|---|---|---|---|---|

Ajouter en dessous :
- l'outil le moins utilisé et pourquoi ;
- la correction prévue pour la vague suivante.
