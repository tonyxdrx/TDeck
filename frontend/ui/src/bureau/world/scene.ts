import type { BureauDesk } from "@novadeck/core/bureau"
import * as THREE from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js"

import type { FurnitureKind, WorldLayout } from "./layout"
import type { Pose, Walker } from "./walker"

export type WorldScene = {
  update(walkers: readonly Walker[], desks: readonly BureauDesk[]): void
  resize(width: number, height: number): void
  setTheme(dark: boolean): void
  setZoom(zoom: number): void
  project(terminalId: string): { x: number; y: number } | null
  pick(x: number, y: number): string | null
  readonly animating: boolean
  render(dt: number): void
  dispose(): void
}

const LIGHT_SKY = new THREE.Color(0xdfe7ee)
const DARK_SKY = new THREE.Color(0x141a22)
const DARK_ZONE = new THREE.Color(0x2b2540)

// Footprint goal per prop, normalized on the widest axis.
const PROP_SIZE: Partial<Record<FurnitureKind, number>> = {
  desk: 0.9,
  computer: 0.4,
  chairDesk: 0.55,
  plant: 0.5,
  shelf: 0.55,
  loungeSofa: 1.6,
  rugRectangle: 2.2,
  tableCoffee: 0.65,
  table: 0.9,
  lampRoundFloor: 0.65,
  kitchenCoffeeMachine: 0.5,
  board: 0.85,
}
// Walls are built as boxes, never from their GLB: exact heights, continuous runs.
const WALL_HEIGHT: Partial<Record<FurnitureKind, number>> = {
  wall: 1.2,
  wallHalf: 0.3,
  wallCorner: 1.2,
}
const WALL_TINT = 0xb9b0cf

// Fallback box [width, height, depth] when a prop GLB failed to load.
const FALLBACK_BOX: Partial<Record<FurnitureKind, readonly number[]>> = {
  rugRectangle: [2.2, 0.02, 1.5],
  board: [0.85, 0.85, 0.08],
  tree: [0.7, 1.5, 0.7],
  flowers: [0.5, 0.3, 0.5],
  bench: [0.9, 0.5, 0.4],
  path: [0.9, 0.02, 0.9],
  pouf: [0.6, 0.4, 0.6],
  wallGlass: [1, 0.8, 0.1],
  counter: [0.9, 0.7, 0.5],
}

const FALLBACK_TINT: Partial<Record<FurnitureKind, number>> = {
  tree: 0x46aa64,
  flowers: 0xec6aaa,
  bench: 0xa8683a,
  path: 0xdccaaa,
  pouf: 0xef78ad,
  wallGlass: 0x9bd5dc,
  counter: 0xc4814b,
}

const CHARACTER_SIZE = 0.95
// AI to character file and clothing tint, from the maquette manifest (RELECTURE-1 §7).
const CHAR_AI: ReadonlyMap<string, string> = new Map(
  Object.entries({
    claude: "claude",
    codex: "codex",
    agy: "agy",
    deepseek: "deepseek",
    "ollama-kimi": "ollama-kimi",
    "ollama-glm": "ollama-glm",
  }),
)
const AI_TINT: Readonly<Record<string, number>> = {
  claude: 0xd5876d,
  codex: 0x7ca4c7,
  agy: 0xad90c8,
  deepseek: 0x6cb7c0,
  "ollama-kimi": 0xdaa96d,
  "ollama-glm": 0x9cb47b,
}
const DEFAULT_TINT = 0x9491a6

// Poses map to Kenney mini-characters clips (PLAN-P5-IMPL §8).
const POSE_CLIP: Record<Pose, string> = {
  walk: "walk",
  type: "interact-right",
  wait: "emote-yes",
  celebrate: "emote-yes",
  rest: "idle",
  sit: "sit",
}
// Poses whose clip animates in place and justifies the 10 f/s loop.
const POSES_ACTIVE: ReadonlySet<Pose> = new Set(["type", "wait", "celebrate"])

type Character = { scene: THREE.Group; clips: readonly THREE.AnimationClip[] }

type Agent = {
  groupe: THREE.Group
  clips: readonly THREE.AnimationClip[]
  mixer: THREE.AnimationMixer
  actions: Map<string, THREE.AnimationAction>
  current: THREE.AnimationAction | null
  pose: Pose
}

const clipFor = (clips: readonly THREE.AnimationClip[], name: string): THREE.AnimationClip | null =>
  clips.find((each) => each.name.toLowerCase() === name) ??
  clips.find((each) => each.name.toLowerCase().startsWith(name)) ??
  null

const disposeMaterial = (one: THREE.Material): void => {
  for (const value of Object.values(one))
    if (value && typeof value === "object" && (value as THREE.Texture).isTexture)
      (value as THREE.Texture).dispose()
  one.dispose()
}

const disposeObject = (node: THREE.Object3D): void => {
  const mesh = node as THREE.Mesh
  if (mesh.geometry) mesh.geometry.dispose()
  const materials = mesh.material
    ? Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material]
    : []
  for (const one of materials) if (one) disposeMaterial(one)
}

const glbUrl = (name: string): URL => new URL(`../assets/${name}.glb`, import.meta.url)

const tintClothes = (model: THREE.Object3D, tint: number): boolean => {
  const seen = new Set<THREE.Material>()
  model.traverse((each) => {
    const mesh = each as THREE.Mesh
    if (!mesh.isMesh || !mesh.material) return
    for (const one of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const colored = one as THREE.MeshStandardMaterial
      if (!seen.has(one) && colored.color) {
        seen.add(one)
        colored.color = colored.color.clone().multiply(new THREE.Color(tint))
      }
    }
  })
  return seen.size > 0
}

const zoneColor = (tint: number, dark: boolean): THREE.Color =>
  dark ? new THREE.Color(tint).lerp(DARK_ZONE, 0.72) : new THREE.Color(tint)

// Frees an agent's own materials only: geometry and textures stay shared with the library.
const disposeAgentMaterials = (groupe: THREE.Group): void => {
  groupe.traverse((each) => {
    const mesh = each as THREE.Mesh
    if (!mesh.material) return
    for (const one of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) one?.dispose()
  })
}

export const createScene: (
  canvas: HTMLCanvasElement,
  layout: WorldLayout,
) => Promise<WorldScene> = async (canvas, layout) => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  scene.background = LIGHT_SKY.clone()

  const target = new THREE.Vector3(layout.width / 2, 0, layout.depth / 2)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 800)
  const extent = Math.max(1, layout.width, layout.depth)
  const reach = extent * 2
  camera.position.set(target.x + reach, reach, target.z + reach)
  camera.lookAt(target)

  const sky = new THREE.HemisphereLight(0xf2f0ff, 0x9a8fb5, 1)
  scene.add(sky)
  const sun = new THREE.DirectionalLight(0xfff6ea, 1.2)
  sun.position.set(target.x + reach * 0.3, reach * 0.9, target.z + reach * 0.2)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  const span = extent * 0.75
  const shadowBox = sun.shadow.camera
  shadowBox.left = -span
  shadowBox.right = span
  shadowBox.top = span
  shadowBox.bottom = -span
  shadowBox.near = 1
  shadowBox.far = reach * 4
  shadowBox.updateProjectionMatrix()
  sun.shadow.bias = -0.0005
  scene.add(sun)

  // The character GLBs reference Textures/colormap.png; the file sits flat beside them.
  const colormap = new URL("../assets/colormap.png", import.meta.url).href
  const manager = new THREE.LoadingManager()
  manager.setURLModifier((url) => (url.endsWith("Textures/colormap.png") ? colormap : url))
  const loader = new GLTFLoader(manager)

  const furnitureGlbs = new Map<FurnitureKind, Character>()
  const characterGlbs = new Map<string, Character>()
  const load = async (kind: "furniture" | "character", name: string): Promise<void> => {
    try {
      const fetched = await loader.loadAsync(
        glbUrl(kind === "character" ? `char-${name}` : name).href,
      )
      const glb: Character = { scene: fetched.scene, clips: fetched.animations ?? [] }
      if (kind === "furniture") furnitureGlbs.set(name as FurnitureKind, glb)
      else characterGlbs.set(name, glb)
    } catch (error) {
      // Visible, never swallowed: the prop falls back to its box while the load keeps going.
      console.warn(`[bureau] GLB ${kind} ${name} non chargé`, error)
    }
  }
  const kinds = [...new Set(layout.furniture.map((each) => each.kind))]
  await Promise.all([
    ...kinds.map((kind) => load("furniture", kind)),
    ...[...CHAR_AI.values(), "default"].map((name) => load("character", name)),
  ])

  // Normalizes a GLB: feet on the floor, centered, goal size on the widest axis.
  const normalize = (glb: Character, size: number): THREE.Group => {
    const model = SkeletonUtils.clone(glb.scene)
    const box = new THREE.Box3().setFromObject(model)
    const dims = new THREE.Vector3()
    box.getSize(dims)
    const base = Math.max(dims.x, dims.y, dims.z)
    const scale = size / Math.max(base, 0.001)
    model.scale.setScalar(scale)
    model.position.set(
      -(box.min.x + dims.x / 2) * scale,
      -box.min.y * scale,
      -(box.min.z + dims.z / 2) * scale,
    )
    model.traverse((each) => {
      const mesh = each as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
    })
    const holder = new THREE.Group()
    holder.add(model)
    return holder
  }

  const zoneMats: { mat: THREE.MeshLambertMaterial; tint: number }[] = []
  for (const zone of layout.zones) {
    // x0..x1 are inclusive bounds: one more cell than the delta.
    const sizeX = zone.x1 - zone.x0 + 1
    const sizeZ = zone.z1 - zone.z0 + 1
    if (sizeX <= 0 || sizeZ <= 0) continue
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(sizeX, sizeZ),
      new THREE.MeshLambertMaterial({ color: new THREE.Color(zone.tint) }),
    )
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set((zone.x0 + zone.x1) / 2, 0, (zone.z0 + zone.z1) / 2)
    mesh.receiveShadow = true
    scene.add(mesh)
    zoneMats.push({ mat: mesh.material as THREE.MeshLambertMaterial, tint: zone.tint })
  }

  // Desk tops receive the computer the layout puts on the same cell.
  const deskTops = new Map<string, number>()
  for (const each of layout.furniture) {
    const baseHeight = WALL_HEIGHT[each.kind]
    if (baseHeight) {
      const rear =
        each.x ===
          Math.min(...layout.zones.filter((zone) => zone.kind === "room").map((zone) => zone.x0)) ||
        each.z ===
          Math.min(...layout.zones.filter((zone) => zone.kind === "room").map((zone) => zone.z0))
      const height = rear ? 1.2 : 0.6
      // Walls, always boxes: exact height, one cell wide, continuous across the run.
      // rot even = run along X, rot odd = run along Z; the wall crosses its cell.
      const horizontal = each.rot % 2 === 0
      const dims = horizontal ? [1.02, height, 0.14] : [0.14, height, 1.02]
      const mat = new THREE.MeshLambertMaterial({ color: new THREE.Color(WALL_TINT) })
      zoneMats.push({ mat, tint: WALL_TINT })
      if (each.kind === "wallCorner") {
        // A corner holds both arms so the two runs meet without a gap.
        const armX = new THREE.Mesh(new THREE.BoxGeometry(0.55, height, 0.14), mat)
        armX.position.set(-0.24, height / 2, 0)
        armX.castShadow = true
        armX.receiveShadow = true
        const armZ = new THREE.Mesh(new THREE.BoxGeometry(0.14, height, 0.55), mat)
        armZ.position.set(0, height / 2, -0.24)
        armZ.castShadow = true
        armZ.receiveShadow = true
        const wrap = new THREE.Group()
        wrap.add(armX, armZ)
        wrap.position.set(each.x, 0, each.z)
        wrap.rotation.y = (2 - each.rot) * (Math.PI / 2)
        scene.add(wrap)
        continue
      }
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(dims[0], dims[1], dims[2]), mat)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.position.set(each.x, height / 2, each.z)
      scene.add(mesh)
      continue
    }
    const rotation = -each.rot * (Math.PI / 2)
    const size = PROP_SIZE[each.kind] ?? 1
    const [boxWidth, boxHeight, boxDepth] = FALLBACK_BOX[each.kind] ?? [0.9, 0.6, 0.8]
    const boxSize = [boxWidth ?? 0.9, boxHeight ?? 0.6, boxDepth ?? 0.8] as const
    let holder: THREE.Group
    const glb = furnitureGlbs.get(each.kind)
    if (glb) {
      holder = normalize(glb, size)
    } else {
      // Missing prop: an explicit box keeps the room readable, centered inside its holder.
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(boxSize[0], boxSize[1], boxSize[2]),
        new THREE.MeshLambertMaterial({ color: FALLBACK_TINT[each.kind] ?? 0x8a7a6a }),
      )
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.position.set(0, boxSize[1] / 2, 0)
      const wrap = new THREE.Group()
      wrap.add(mesh)
      holder = wrap
    }
    holder.position.set(each.x, 0, each.z)
    holder.rotation.y = rotation
    scene.add(holder)
    if (each.kind === "desk")
      deskTops.set(`${each.x},${each.z}`, new THREE.Box3().setFromObject(holder).max.y)
    if (each.kind === "computer" && deskTops.has(`${each.x},${each.z}`))
      holder.position.y = deskTops.get(`${each.x},${each.z}`)!
  }

  // Frames the real decor: Box3 projected in camera space, 8 % margin around, centered.
  let width = canvas.clientWidth || 960
  let height = canvas.clientHeight || 600
  const agents = new Map<string, Agent>()
  let walking = false
  let acting = false
  let grace = 0
  let disposed = false

  const actionFor = (agent: Agent, pose: Pose): THREE.AnimationAction | null => {
    const key = POSE_CLIP[pose]
    const cached = agent.actions.get(key)
    if (cached) return cached
    const clip =
      clipFor(agent.clips, key) ??
      (pose === "walk" ? null : (clipFor(agent.clips, "idle") ?? agent.clips[0] ?? null))
    if (!clip) return null
    const action = agent.mixer.clipAction(clip)
    agent.actions.set(key, action)
    return action
  }

  const createAgent = (walker: Walker, desks: readonly BureauDesk[]): Agent => {
    const ai = desks.find((each) => each.terminalId === walker.terminalId)?.ai ?? ""
    const key = CHAR_AI.get(ai) ?? "default"
    const glb = characterGlbs.get(key) ?? characterGlbs.get("default") ?? null
    const tint = AI_TINT[ai] ?? DEFAULT_TINT
    // No character GLB: an explicit blocky stand-in keeps the agent visible anyway.
    const model = glb
      ? normalize(glb, CHARACTER_SIZE)
      : ((): THREE.Group => {
          const body = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 0.55, 0.35),
            new THREE.MeshLambertMaterial({ color: tint }),
          )
          body.position.y = 0.4
          const head = new THREE.Mesh(
            new THREE.BoxGeometry(0.3, 0.3, 0.3),
            new THREE.MeshLambertMaterial({ color: 0xe8c39e }),
          )
          head.position.y = 0.85
          const wrap = new THREE.Group()
          wrap.add(body, head)
          wrap.traverse((each) => {
            const mesh = each as THREE.Mesh
            if (!mesh.isMesh) return
            mesh.castShadow = true
            mesh.receiveShadow = true
          })
          return wrap
        })()
    if (model) {
      // Kenney clones share materials: clone per agent so each AI gets its own tint.
      // A single material stays single: an array on a groupless geometry draws nothing.
      model.traverse((each) => {
        const mesh = each as THREE.Mesh
        if (!mesh.isMesh || !mesh.material) return
        mesh.castShadow = true
        mesh.receiveShadow = true
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh)
          (mesh as THREE.SkinnedMesh).frustumCulled = false
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map((one) => one.clone())
          : (mesh.material as THREE.Material).clone()
      })
    }
    if (model) tintClothes(model, tint)
    const groupe = new THREE.Group()
    if (model) groupe.add(model)
    groupe.position.set(walker.x, 0, walker.z)
    scene.add(groupe)
    const clips = glb?.clips ?? []
    const mixer = new THREE.AnimationMixer(groupe)
    const agent: Agent = {
      groupe,
      clips,
      mixer,
      actions: new Map(),
      current: null,
      pose: walker.pose,
    }
    const first = actionFor(agent, agent.pose)
    if (first) {
      agent.current = first
      first.play()
    }
    agents.set(walker.terminalId, agent)
    return agent
  }

  const sceneApi: WorldScene = {
    update(walkers, desks) {
      for (const walker of walkers) if (!agents.has(walker.terminalId)) createAgent(walker, desks)
      for (const [id, agent] of agents)
        if (!walkers.some((each) => each.terminalId === id)) {
          agent.mixer.stopAllAction()
          agent.mixer.uncacheRoot(agent.groupe)
          disposeAgentMaterials(agent.groupe)
          agent.groupe.removeFromParent()
          agents.delete(id)
        }
      walking = false
      acting = false
      for (const walker of walkers) {
        const agent = agents.get(walker.terminalId)
        if (!agent) continue
        agent.groupe.position.set(walker.x, 0, walker.z)
        agent.groupe.rotation.y = walker.facing
        if (walker.pose === "walk") walking = true
        else if (POSES_ACTIVE.has(walker.pose)) acting = true
        if (walker.pose !== agent.pose) {
          const next = actionFor(agent, walker.pose)
          if (next && next !== agent.current) {
            next.reset().fadeIn(0.2).play()
            agent.current?.fadeOut(0.2)
            agent.current = next
            grace = 0.4
          } else if (!next && agent.current && walker.pose !== "walk") {
            agent.current.fadeOut(0.2)
            agent.current = null
          }
          agent.pose = walker.pose
        }
      }
    },

    resize(newWidth, newHeight) {
      width = Math.max(1, newWidth)
      height = Math.max(1, newHeight)
      renderer.setSize(width, height, false)
      // The real decor box, seen through the iso axis, fills the frame at a 8 % margin.
      const box = new THREE.Box3().setFromObject(scene)
      if (box.isEmpty()) box.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5))
      box.getCenter(target)
      const diagonal = Math.max(box.getSize(new THREE.Vector3()).length(), 1)
      const direction = new THREE.Vector3(1, 1.2, 1).normalize()
      const distance = diagonal * 2 + 2
      camera.position.set(
        target.x + direction.x * distance,
        target.y + direction.y * distance,
        target.z + direction.z * distance,
      )
      camera.lookAt(target)
      camera.updateMatrixWorld()
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
      const corner = new THREE.Vector3()
      let reachX = 0.001
      let reachY = 0.001
      let reachZ = 0.001
      for (const [sx, sz] of [
        [box.min.x, box.min.z],
        [box.min.x, box.max.z],
        [box.max.x, box.min.z],
        [box.max.x, box.max.z],
      ] as const)
        for (const sy of [box.min.y, box.max.y]) {
          corner.set(sx, sy, sz).applyMatrix4(camera.matrixWorldInverse)
          reachX = Math.max(reachX, Math.abs(corner.x))
          reachY = Math.max(reachY, Math.abs(corner.y))
          reachZ = Math.max(reachZ, Math.abs(corner.z))
        }
      const margin = 1.08
      camera.top = Math.max(reachY, (reachX * height) / width) * margin
      camera.bottom = -camera.top
      camera.right = (camera.top * width) / height
      camera.left = -camera.right
      camera.near = Math.max(0.1, distance - reachZ * margin)
      camera.far = distance + reachZ * margin
      camera.updateProjectionMatrix()
    },

    setTheme(dark) {
      scene.background = dark ? DARK_SKY.clone() : LIGHT_SKY.clone()
      for (const each of zoneMats) each.mat.color = zoneColor(each.tint, dark)
      sky.groundColor = dark ? new THREE.Color(0x2f2a44) : new THREE.Color(0x9a8fb5)
    },

    setZoom(zoom) {
      camera.zoom = Math.min(3, Math.max(0.5, zoom))
      camera.updateProjectionMatrix()
    },

    project(terminalId) {
      const agent = agents.get(terminalId)
      if (!agent) return null
      const point = new THREE.Vector3(
        agent.groupe.position.x,
        1.2,
        agent.groupe.position.z,
      ).project(camera)
      return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height }
    },

    pick(x, y) {
      const ray = new THREE.Raycaster()
      ray.setFromCamera(
        new THREE.Vector2((x / Math.max(width, 1)) * 2 - 1, -(y / Math.max(height, 1)) * 2 + 1),
        camera,
      )
      const groups = [...agents.values()].map((each) => each.groupe)
      const hit = ray.intersectObjects(groups, true)[0]
      if (!hit) return null
      let node: THREE.Object3D | null = hit.object
      while (node) {
        for (const [id, agent] of agents) if (agent.groupe === node) return id
        node = node.parent
      }
      return null
    },

    get animating() {
      return walking || acting || grace > 0
    },

    render(dt) {
      grace = Math.max(0, grace - dt)
      for (const agent of agents.values()) agent.mixer.update(dt)
      renderer.render(scene, camera)
    },

    dispose() {
      // The canvas stays with React; only GPU resources are released here. Idempotent.
      if (disposed) return
      disposed = true
      for (const agent of agents.values()) {
        agent.mixer.stopAllAction()
        agent.mixer.uncacheRoot(agent.groupe)
      }
      scene.traverse(disposeObject)
      scene.clear()
      // Library sources carry clips and textures that never joined the live scene.
      for (const glb of [...furnitureGlbs.values(), ...characterGlbs.values()])
        glb.scene.traverse(disposeObject)
      renderer.dispose()
    },
  }

  return sceneApi
}
