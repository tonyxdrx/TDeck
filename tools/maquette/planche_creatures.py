import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

import iso

iso.CREATURES = True

MODELS = [
    "Claude",
    "Codex",
    "Antigravity",
    "Kimi",
    "GLM",
    "MiniMax",
    "DeepSeek",
    "Ollama",
]

ROWS = [
    (
        None,
        ["travaille", "attend", "repos", "travaille", "attend", "repos", "travaille", "attend"],
        True,
    ),
    ("armsup", ["fini"] * 8, False),
    ("headhand", ["bloque"] * 8, True),
]

PAGE_BG = {"light": "#F7F8FA", "dark": "#0E131A"}
FONT = "Inter, system-ui, sans-serif"


def grid_to_iso(px, py):
    u = (px - 548) / 24
    v = (py - 104) / 12
    return round((u + v) / 2, 2), round((v - u) / 2, 2)


def build_planche(theme):
    dark = theme == "dark"
    s = iso.Iso(548, 104, 48, 24, 26)
    s.base.append(f'<rect x="0" y="0" width="1280" height="700" fill="{PAGE_BG[theme]}"/>')

    for r_idx, (pose, states, seat) in enumerate(ROWS):
        for c_idx, model in enumerate(MODELS):
            px = 110 + c_idx * 150
            py = 190 + r_idx * 210
            x, y = grid_to_iso(px, py)
            state = states[c_idx]
            task = "Tâche" if (r_idx == 0 and c_idx % 2 == 0) else None
            iso.agent(
                s,
                x,
                y,
                model,
                model,
                state,
                seat=seat,
                pose=pose,
                dark=dark,
                task=task,
            )

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 700" '
        f'width="1280" height="700" font-family="{FONT}">{s.render()}</svg>'
    )


if __name__ == "__main__":
    ref_dir = os.path.join(os.path.dirname(__file__), "ref")
    os.makedirs(ref_dir, exist_ok=True)
    for theme in ("light", "dark"):
        out_path = os.path.join(ref_dir, f"planche_creatures_{theme}.svg")
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(build_planche(theme))
        print(f"Wrote {out_path}")
