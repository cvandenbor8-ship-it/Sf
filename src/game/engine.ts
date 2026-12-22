import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { buildShanghaiBlueContainers, SHANGHAI_CONTAINERS, stripClassicContainerTriangles } from './containers';
import { buildShanghaiWoodenCrates, SHANGHAI_CRATES, stripClassicCrateTriangles } from './crates';
import { buildShanghaiLampPoles, stripClassicLampTriangles, type LampSystemHandle } from './lamps';
import { buildShanghaiGarageDoors, stripClassicGarageDoorTriangles } from './garageDoors';
import { buildShanghaiPersonnelDoors, stripClassicPersonnelDoorTriangles } from './personnelDoors';
import { buildShanghaiRoads, stripClassicRoadTriangles } from './roads';
import { buildShanghaiFloors, stripClassicFloorTriangles } from './floors';
import { buildShanghaiWarehouses, stripClassicWarehouseTriangles } from './warehouses';
import { buildShanghaiBuildings, stripClassicBuildingTriangles } from './buildings';
import { buildShanghaiVehicles, stripClassicVehicleTriangles } from './vehicles';
import { buildShanghaiWindows } from './windows';
import { buildShanghaiHarborProps, stripClassicHarborPropTriangles } from './harborProps';
import { createGearMaterialSet, type GearMaterialSet } from './gearTextures';
import { MapCollider, type NavGrid } from './mapCollision';
import { createGoldenHourSkyDome, createRealisticHarborWater } from './pbrTextures';
import { batchStaticOpaqueGroup } from './staticBatch';
import { buildSoldierRig, type SoldierRig } from './soldiers';
import { createBulletHoleTexture, createDetailBumpTexture, createMuzzleFlashTexture } from './textures';
import {
  DEFAULT_LOADOUT,
  WEAPONS,
  getLoadoutSlots,
  getSlotWeaponId,
  type GameMode,
  type GraphicsMode,
  type HudSnapshot,
  type KillFeedItem,
  type LoadoutState,
  type MatchPhase,
  type RadarBlip,
  type ScoreRow,
  type Team,
  type WeaponId,
  type WeaponSlot,
} from './types';
import { buildSingleWeaponViewModel, type WeaponViewModel } from './weapons';

// Reusable math helpers (zero per-frame allocations)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _camEuler = new THREE.Euler(0, 0, 0, 'YXZ');

interface BotEntity {
  id: string;
  name: string;
  team: Team;
  rig: SoldierRig;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  kills: number;
  deaths: number;
  waypointIdx: number;
  path: THREE.Vector3[];
  pathIdx: number;
  strafeDir: number;
  strafeTimer: number;
  fireCooldown: number;
  muzzleFlashTimer: number;
  hitFlashTimer: number;
  flinchAmount: number;
  gunRecoil: number;
  walkPhase: number;
  stuckTimer: number;
  lastPos: THREE.Vector3;
  reactionTimer: number;
  velX: number;
  velZ: number;
  state: 'patrol' | 'strafe_burst' | 'jiggle_peek' | 'crouch_fire' | 'retreat' | 'evade' | 'blinded';
  stateTimer: number;
  crouchBlend: number;
  blindTimer: number;
  burstLeft: number;
  burstPause: number;
  weaponId: string;
}

interface ThrownGrenade {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fuse: number;
  kind: 'frag' | 'rgd5' | 'pineapple' | 'gas' | 'smoke' | 'flash';
  radius: number;
  damage: number;
  ownerTeam: Team;
  ownerName: string;
  weaponName: string;
}

interface HazardCloud {
  group: THREE.Group;
  pos: THREE.Vector3;
  radius: number;
  life: number;
  maxLife: number;
  kind: 'gas' | 'smoke';
  tickAccum: number;
  ownerTeam: Team;
  ownerName: string;
  weaponName: string;
}

interface Tracer {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  isSmoke?: boolean;
}

interface BrassCasing {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

interface WeaponState {
  ammo: number;
  reserve: number;
}

const SCORE_LIMIT = 30;
const MATCH_DURATION = 300;
const PLAYER_EYE_STAND = 1.66;
const PLAYER_EYE_CROUCH = 1.04;
const PLAYER_RADIUS = 0.42;
const PLAYER_HEIGHT_STAND = 1.82;
const PLAYER_HEIGHT_CROUCH = 1.18;

// Verified open, flat, flood-fill reachable coordinates from the authentic imported Shanghai GLTF mesh
// (Excludes walled-off z=70 island, outer z=-52 catwalk ledge, and tight wall pockets)
const RAW_ALPHA_SPAWNS: Array<[number, number]> = [
  [10, 32],
  [12, 38],
  [12, 26],
  [14, 34],
  [6, 38],
  [16, 32],
];

const RAW_BRAVO_SPAWNS: Array<[number, number]> = [
  [12, -20],
  [16, -20],
  [16, -16],
  [12, -16],
  [-16, -28],
  [-20, -28],
];

const RAW_WAYPOINTS: Array<[number, number]> = [
  [10, 32],
  [12, 26],
  [10, 38],
  [6, 38],
  [16, 32],
  [8, 14],
  [16, 8],
  [20, 4],
  [-4, 8],
  [-8, 8],
  [-8, 4],
  [-28, 8],
  [12, -16],
  [16, -16],
  [12, -20],
  [16, -20],
  [-16, -24],
  [-20, -24],
  [-20, -28],
  [-16, -32],
];

export class ShanghaiFpsEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private weaponCamera: THREE.PerspectiveCamera;
  private weaponScene: THREE.Scene;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private menuOrbitAngle = 0.35;

  // Lighting & environment
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private ambientClassic: THREE.AmbientLight;
  private skyDome: THREE.Mesh;
  private water: { mesh: THREE.Mesh; uniforms: { uTime: { value: number }; uSunDir: { value: THREE.Vector3 } } };
  private muzzleLight: THREE.PointLight;
  private worldMuzzleLight: THREE.PointLight;
  private worldMuzzleTimer = 0;
  private dustMotes: THREE.Points | null = null;
  private shotFovPunch = 0;

  // Map data (Authentic imported Shanghai GLTF map!)
  private mapMeshes: THREE.Mesh[] = [];
  private classicMats = new Map<THREE.Mesh, THREE.Material>();
  private remasteredMats = new Map<THREE.Mesh, THREE.Material>();
  private originalGeos = new Map<THREE.Mesh, THREE.BufferGeometry>();
  private strippedGeos = new Map<THREE.Mesh, THREE.BufferGeometry>();
  private blueContainers: THREE.Group | null = null;
  private woodenCrates: THREE.Group | null = null;
  private lampSystem: LampSystemHandle | null = null;
  private garageDoors: THREE.Group | null = null;
  private personnelDoors: THREE.Group | null = null;
  private roads: THREE.Group | null = null;
  private floors: THREE.Group | null = null;
  private warehouses: THREE.Group | null = null;
  private buildings: THREE.Group | null = null;
  private vehicles: THREE.Group | null = null;
  private mapWindows: THREE.Group | null = null;
  private harborProps: THREE.Group | null = null;
  private collider: MapCollider | null = null;
  private navGrid: NavGrid | null = null;
  private radarMapUrl: string | null = null;
  private radarBounds = { minX: -46, maxX: 46, minZ: -58, maxZ: 76 };
  private alphaSpawns: THREE.Vector3[] = [];
  private bravoSpawns: THREE.Vector3[] = [];
  private waypoints: THREE.Vector3[] = [];

  // Shared high-res gear materials, textures & viewmodels
  private gear: GearMaterialSet;
  private flashTexture: THREE.CanvasTexture;
  private holeTexture: THREE.CanvasTexture;
  private bumpTexture: THREE.CanvasTexture;
  private viewModels = new Map<string, WeaponViewModel>();
  private weaponHolder: THREE.Group;
  private grenadeGeo: THREE.SphereGeometry;
  private cloudPuffGeo: THREE.SphereGeometry;
  private grenades: ThrownGrenade[] = [];
  private clouds: HazardCloud[] = [];

  // VFX pools
  private tracers: Tracer[] = [];
  private particles: Particle[] = [];
  private casings: BrassCasing[] = [];
  private decals: THREE.Mesh[] = [];
  private decalGeo: THREE.PlaneGeometry;
  private decalMat: THREE.MeshBasicMaterial;
  private sparkGeo: THREE.BoxGeometry;
  private tracerGeo: THREE.CylinderGeometry;
  private smokeGeo: THREE.SphereGeometry;
  private sparkMat: THREE.MeshBasicMaterial;
  private dustPuffMat: THREE.MeshBasicMaterial;
  private bloodMat: THREE.MeshBasicMaterial;
  private casingGeo: THREE.CylinderGeometry;

  // Game state
  private phase: MatchPhase = 'loading';
  private loadProgress = 0;
  private loadStatus = 'Initializing renderer...';
  private mode: GameMode = 'tdm';
  private graphics: GraphicsMode = 'remastered';
  private sensitivity = 1.0;
  private pointerLocked = false;
  private mobileActive = false;
  private lastError: string | null = null;

  // Match stats
  private alphaScore = 0;
  private bravoScore = 0;
  private timeRemaining = MATCH_DURATION;
  private winner: Team | 'draw' | null = null;
  private killFeed: KillFeedItem[] = [];
  private killFeedSeq = 1;
  private playerKills = 0;
  private playerDeaths = 0;

  // Player state (tuned for crisp Soldier Front feel!)
  private playerPos = new THREE.Vector3(10, 2.15, 32);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0.25;
  private playerPitch = 0;
  private eyeHeight = PLAYER_EYE_STAND;
  private camRoll = 0;
  private landDip = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private crouched = false;
  private sprinting = false;
  private hp = 100;
  private ap = 50;
  private playerAlive = true;
  private playerRespawnTimer = 0;
  private footstepAccum = 0;
  private bobPhase = 0;
  private bobAmount = 0;

  // Mobile inputs
  private mobileMoveX = 0;
  private mobileMoveY = 0;
  private mobileJumpQueued = false;

  // 5-Slot Loadout & Weapon State (Golden UZI featured in Primary Slot 1!)
  private loadout: LoadoutState = { ...DEFAULT_LOADOUT };
  private activeSlot: WeaponSlot = 1;
  private previousSlot: WeaponSlot = 2;
  private currentWeapon: WeaponId = DEFAULT_LOADOUT.primary;
  private weaponStates = new Map<string, WeaponState>();
  private fireCooldown = 0;
  private reloadTimer = 0;
  private equipTimer = 0;
  private scopeStage: 0 | 1 | 2 = 0;
  private spreadBloom = 0;
  private recoilKickZ = 0;
  private recoilKickPitch = 0;
  private boltOffset = 0;
  private leftBoltOffset = 0;
  private dualSide: 0 | 1 = 0;
  private barrelSpinVel = 0;
  private meleeSwingTimer = 0;
  private meleeSwingHeavy = false;
  private meleeSwingDur = 0.28;
  private swayX = 0;
  private swayY = 0;
  private muzzleFlashTimer = 0;
  private leftMuzzleFlashTimer = 0;
  private fireHeld = false;
  private fireJustPressed = false;
  private currentFov = 74;

  // Feedback & Status Effects
  private hitmarkerType: 'none' | 'hit' | 'headshot' | 'kill' = 'none';
  private hitmarkerTimer = 0;
  private damageFlash = 0;
  private damageAngle: number | null = null;
  private damageAngleTimer = 0;
  private screenShake = 0;
  private flashAlpha = 0;
  private gasAlpha = 0;

  // Bots
  private bots: BotEntity[] = [];

  // Input listeners
  private keys: Record<string, boolean> = {};
  private keyDownHandler: (e: KeyboardEvent) => void;
  private keyUpHandler: (e: KeyboardEvent) => void;
  private mouseMoveHandler: (e: MouseEvent) => void;
  private mouseDownHandler: (e: MouseEvent) => void;
  private mouseUpHandler: (e: MouseEvent) => void;
  private wheelHandler: (e: WheelEvent) => void;
  private contextMenuHandler: (e: MouseEvent) => void;
  private pointerLockHandler: () => void;
  private resizeHandler: () => void;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.mobileActive =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860);

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    const pixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.35);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcfb591);
    this.scene.fog = new THREE.FogExp2(0xd0b896, 0.0036);

    this.camera = new THREE.PerspectiveCamera(74, width / height, 0.12, 650);
    this.camera.rotation.order = 'YXZ';

    this.weaponScene = new THREE.Scene();
    this.weaponCamera = new THREE.PerspectiveCamera(58, width / height, 0.02, 10);

    // Procedural Studio Environment Reflection (essential for gunmetal, optics & visors!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.weaponScene.environment = envTex;
    pmrem.dispose();

    // Balanced warm/cool outdoor harbor lighting
    this.hemiLight = new THREE.HemisphereLight(0xaac2d6, 0x706252, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdca3, 2.25);
    this.sunLight.position.set(62, 54, -42);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.left = -75;
    this.sunLight.shadow.camera.right = 75;
    this.sunLight.shadow.camera.top = 75;
    this.sunLight.shadow.camera.bottom = -75;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 210;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x7ca2c8, 0.65);
    this.rimLight.position.set(-50, 28, 58);
    this.scene.add(this.rimLight);

    this.ambientClassic = new THREE.AmbientLight(0xffffff, 0.0);
    this.scene.add(this.ambientClassic);

    // Crisp weapon viewmodel 3-point lighting so brushed steel & scratches gleam
    this.weaponScene.add(new THREE.HemisphereLight(0xc2d4e6, 0x5c5042, 1.05));
    const wKey = new THREE.DirectionalLight(0xffe6bd, 2.5);
    wKey.position.set(2.8, 3.0, 1.2);
    this.weaponScene.add(wKey);
    const wRim = new THREE.DirectionalLight(0x88b4de, 1.1);
    wRim.position.set(-2.6, 1.6, -2.0);
    this.weaponScene.add(wRim);
    const wFill = new THREE.DirectionalLight(0xffffff, 0.55);
    wFill.position.set(0.0, -1.2, 2.2);
    this.weaponScene.add(wFill);

    this.muzzleLight = new THREE.PointLight(0xffb44c, 0, 8);
    this.weaponScene.add(this.muzzleLight);
    this.worldMuzzleLight = new THREE.PointLight(0xffae47, 0, 14, 1.8);
    this.scene.add(this.worldMuzzleLight);

    // Sky dome & shimmering harbor water surround (frozen matrices; renderOrder = 1 water, 2 sky for early-Z occlusion!)
    this.skyDome = createGoldenHourSkyDome();
    this.skyDome.updateMatrixWorld(true);
    this.skyDome.matrixAutoUpdate = false;
    this.skyDome.matrixWorldAutoUpdate = false;
    this.scene.add(this.skyDome);
    this.water = createRealisticHarborWater();
    this.water.mesh.updateMatrixWorld(true);
    this.water.mesh.matrixAutoUpdate = false;
    this.water.mesh.matrixWorldAutoUpdate = false;
    this.scene.add(this.water.mesh);

    // Atmospheric golden-hour harbor dust motes
    const moteCount = this.isSoftwareGl ? 36 : 96;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 90;
      motePos[i * 3 + 1] = 2.2 + Math.random() * 11.5;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 95;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteCanvas = document.createElement('canvas');
    moteCanvas.width = 32;
    moteCanvas.height = 32;
    const mctx = moteCanvas.getContext('2d')!;
    const mg = mctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    mg.addColorStop(0, 'rgba(255, 240, 205, 0.95)');
    mg.addColorStop(0.45, 'rgba(255, 224, 170, 0.45)');
    mg.addColorStop(1, 'rgba(255, 224, 170, 0)');
    mctx.fillStyle = mg;
    mctx.fillRect(0, 0, 32, 32);
    const moteTex = new THREE.CanvasTexture(moteCanvas);
    moteTex.needsUpdate = true;
    const moteMat = new THREE.PointsMaterial({
      color: 0xffe8bf,
      map: moteTex,
      size: 0.22,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustMotes = new THREE.Points(moteGeo, moteMat);
    this.scene.add(this.dustMotes);

    // High-res PBR materials for Weapons & Tactical Operators (native MSAA direct render = sharp + much higher FPS!)
    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.gear = createGearMaterialSet(maxAniso);
    this.flashTexture = createMuzzleFlashTexture();
    this.holeTexture = createBulletHoleTexture();
    this.bumpTexture = createDetailBumpTexture(maxAniso);
    this.bumpTexture.anisotropy = Math.min(4, maxAniso);

    // Shared VFX assets
    this.decalGeo = new THREE.PlaneGeometry(0.24, 0.24);
    this.decalMat = new THREE.MeshBasicMaterial({
      map: this.holeTexture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.sparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
    this.tracerGeo = new THREE.CylinderGeometry(0.016, 0.028, 1.0, 6);
    this.tracerGeo.rotateX(Math.PI / 2);
    this.smokeGeo = new THREE.SphereGeometry(0.14, 7, 6);
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xffe082 });
    this.dustPuffMat = new THREE.MeshBasicMaterial({ color: 0xc9beac, transparent: true, opacity: 0.56, depthWrite: false });
    this.bloodMat = new THREE.MeshBasicMaterial({ color: 0xc21e1e });
    this.casingGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.028, 6);
    this.casingGeo.rotateZ(Math.PI / 2);

    // Lazy archetype-driven PBR viewmodels + shared throwable/cloud geometries
    this.grenadeGeo = new THREE.SphereGeometry(0.11, 10, 8);
    this.cloudPuffGeo = new THREE.SphereGeometry(1.15, 8, 7);
    this.weaponHolder = new THREE.Group();
    this.weaponScene.add(this.weaponHolder);
    this.resetLoadoutAmmo();
    const initialVm = this.getOrBuildViewModel(this.currentWeapon);
    initialVm.group.position.copy(initialVm.basePos);
    initialVm.group.visible = true;

    // Bind events
    this.keyDownHandler = (e) => this.onKeyDown(e);
    this.keyUpHandler = (e) => this.onKeyUp(e);
    this.mouseMoveHandler = (e) => this.onMouseMove(e);
    this.mouseDownHandler = (e) => this.onMouseDown(e);
    this.mouseUpHandler = (e) => this.onMouseUp(e);
    this.wheelHandler = (e) => this.onWheel(e);
    this.contextMenuHandler = (e) => {
      if (this.phase === 'playing') e.preventDefault();
    };
    this.pointerLockHandler = () => {
      const locked = document.pointerLockElement === this.renderer.domElement;
      this.pointerLocked = locked;
      if (!locked && !this.mobileActive && this.phase === 'playing') {
        this.phase = 'paused';
        this.fireHeld = false;
        this.emitHud();
      }
    };
    this.resizeHandler = () => this.onResize();

    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);
    window.addEventListener('mousemove', this.mouseMoveHandler);
    window.addEventListener('mousedown', this.mouseDownHandler);
    window.addEventListener('mouseup', this.mouseUpHandler);
    window.addEventListener('wheel', this.wheelHandler, { passive: true });
    window.addEventListener('contextmenu', this.contextMenuHandler);
    document.addEventListener('pointerlockchange', this.pointerLockHandler);
    window.addEventListener('resize', this.resizeHandler);

    this.lastTime = performance.now();
    this.scheduleNextFrame();
    this.loadAuthenticShanghaiMap();
  }

  private async loadAuthenticShanghaiMap() {
    const manager = new THREE.LoadingManager();
    manager.onProgress = (_url, loaded, total) => {
      if (total > 0) {
        this.loadProgress = Math.min(92, Math.round((loaded / total) * 85));
        this.loadStatus = `Loading classic Shanghai map (${loaded}/${total})...`;
        this.emitHud();
      }
    };

    const loader = new GLTFLoader(manager);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    try {
      const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
        loader.load('/models/shanghai/scene.gltf', resolve, undefined, reject);
      });
      if (this.disposed) return;

      this.loadStatus = 'Building collision grid & deploying operators...';
      this.loadProgress = 95;
      this.emitHud();

      gltf.scene.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const origMat = Array.isArray(child.material) ? child.material[0] : child.material;
        const mapTex = origMat && 'map' in origMat ? (origMat as THREE.MeshBasicMaterial).map : null;
        if (mapTex) {
          mapTex.colorSpace = THREE.SRGBColorSpace;
          mapTex.minFilter = THREE.LinearMipmapLinearFilter;
          mapTex.magFilter = THREE.LinearFilter;
          mapTex.anisotropy = Math.min(4, maxAniso);
          mapTex.needsUpdate = true;
        }
        const classicMat = new THREE.MeshBasicMaterial({ map: mapTex, side: THREE.DoubleSide });
        const litMat = new THREE.MeshStandardMaterial({
          map: mapTex,
          side: THREE.DoubleSide,
          roughness: 0.8,
          metalness: 0.09,
          bumpMap: this.bumpTexture,
          bumpScale: 0.075,
          envMapIntensity: 0.72,
        });
        this.mapMeshes.push(child);
        this.classicMats.set(child, classicMat);
        this.remasteredMats.set(child, litMat);
        child.material = this.graphics === 'remastered' ? litMat : classicMat;
        child.castShadow = !this.isSoftwareGl;
        child.receiveShadow = !this.isSoftwareGl;
      });

      this.scene.add(gltf.scene);
      gltf.scene.updateMatrixWorld(true);
      this.collider = new MapCollider(gltf.scene);

      // Register solid OBB volumes for every container & wooden crate so players/bots never clip inside
      for (const c of SHANGHAI_CONTAINERS) {
        this.collider.addSolidBox(
          (c.minX + c.maxX) * 0.5,
          (c.minZ + c.maxZ) * 0.5,
          c.minY,
          c.maxY + 0.016,
          (c.maxX - c.minX) * 0.5 + 0.011,
          (c.maxZ - c.minZ) * 0.5 + 0.011,
          0
        );
      }
      for (const cr of SHANGHAI_CRATES) {
        const hs = cr.size * 0.506;
        this.collider.addSolidBox(cr.cx, cr.cz, cr.minY, cr.minY + cr.size * 1.006, hs, hs, cr.rotY);
      }

      // Build stripped visual geometry (removes ONLY replaced prop triangles while keeping physics untouched!)
      for (const mesh of this.mapMeshes) {
        this.originalGeos.set(mesh, mesh.geometry);
        const noContainers = stripClassicContainerTriangles(mesh.geometry, mesh.matrixWorld);
        const noCrates = stripClassicCrateTriangles(noContainers, mesh.matrixWorld);
        const noLamps = stripClassicLampTriangles(noCrates, mesh.matrixWorld);
        const noGarage = stripClassicGarageDoorTriangles(noLamps, mesh.matrixWorld);
        const noPersonnel = stripClassicPersonnelDoorTriangles(noGarage, mesh.matrixWorld);
        const noRoads = stripClassicRoadTriangles(noPersonnel);
        const noFloors = stripClassicFloorTriangles(noRoads, mesh.matrixWorld);
        const noVehicles = stripClassicVehicleTriangles(noFloors, mesh.matrixWorld);
        const noWarehouses = stripClassicWarehouseTriangles(noVehicles, mesh.matrixWorld);
        const noBuildings = stripClassicBuildingTriangles(noWarehouses, mesh.matrixWorld);
        this.strippedGeos.set(mesh, stripClassicHarborPropTriangles(noBuildings, mesh.matrixWorld));
      }
      this.blueContainers = buildShanghaiBlueContainers(maxAniso, !this.isSoftwareGl);
      this.scene.add(this.blueContainers);
      this.woodenCrates = buildShanghaiWoodenCrates(maxAniso, !this.isSoftwareGl);
      this.scene.add(this.woodenCrates);
      this.lampSystem = buildShanghaiLampPoles(this.scene, maxAniso, !this.isSoftwareGl);
      this.scene.add(this.lampSystem.group);
      this.garageDoors = buildShanghaiGarageDoors(maxAniso, !this.isSoftwareGl);
      this.scene.add(this.garageDoors);
      this.personnelDoors = buildShanghaiPersonnelDoors(maxAniso, !this.isSoftwareGl);
      this.scene.add(this.personnelDoors);
      this.roads = buildShanghaiRoads(this.mapMeshes, maxAniso, !this.isSoftwareGl);
      this.scene.add(this.roads);
      this.floors = buildShanghaiFloors(this.mapMeshes, maxAniso, !this.isSoftwareGl);
      this.scene.add(this.floors);
      this.warehouses = buildShanghaiWarehouses(this.mapMeshes, maxAniso, !this.isSoftwareGl);
      this.scene.add(this.warehouses);
      this.buildings = buildShanghaiBuildings(this.mapMeshes, maxAniso, !this.isSoftwareGl);
      this.scene.add(this.buildings);
      this.vehicles = buildShanghaiVehicles(maxAniso, !this.isSoftwareGl);
      this.scene.add(this.vehicles);
      this.mapWindows = buildShanghaiWindows(this.mapMeshes, maxAniso, !this.isSoftwareGl);
      this.scene.add(this.mapWindows);
      this.harborProps = buildShanghaiHarborProps(this.mapMeshes, maxAniso, !this.isSoftwareGl);
      this.scene.add(this.harborProps);

      // Batch static opaque prop meshes by material to slash WebGL draw calls ~10x,
      // then freeze static world matrices so Three.js never recomputes immutable transforms per frame!
      batchStaticOpaqueGroup(this.blueContainers);
      batchStaticOpaqueGroup(this.woodenCrates);
      batchStaticOpaqueGroup(this.lampSystem.group);
      batchStaticOpaqueGroup(this.garageDoors);
      batchStaticOpaqueGroup(this.personnelDoors);
      batchStaticOpaqueGroup(this.roads);
      batchStaticOpaqueGroup(this.floors);
      batchStaticOpaqueGroup(this.warehouses);
      batchStaticOpaqueGroup(this.buildings);
      batchStaticOpaqueGroup(this.vehicles);
      batchStaticOpaqueGroup(this.mapWindows);
      batchStaticOpaqueGroup(this.harborProps);

      const freezeGroup = (obj: THREE.Object3D | null) => {
        if (!obj) return;
        obj.updateMatrixWorld(true);
        obj.traverse((c) => {
          c.matrixAutoUpdate = false;
          c.matrixWorldAutoUpdate = false;
        });
      };
      freezeGroup(gltf.scene);
      freezeGroup(this.blueContainers);
      freezeGroup(this.woodenCrates);
      freezeGroup(this.lampSystem.group);
      freezeGroup(this.garageDoors);
      freezeGroup(this.personnelDoors);
      freezeGroup(this.roads);
      freezeGroup(this.floors);
      freezeGroup(this.warehouses);
      freezeGroup(this.buildings);
      freezeGroup(this.vehicles);
      freezeGroup(this.mapWindows);
      freezeGroup(this.harborProps);
      this.renderer.shadowMap.needsUpdate = true;

      const radar = this.collider.bakeRadarTexture();
      this.radarMapUrl = radar.url;
      this.radarBounds = radar.bounds;

      const reachableArea = this.collider.computeReachableArea(10, 32);
      this.navGrid = reachableArea;
      this.alphaSpawns = this.validatePoints(RAW_ALPHA_SPAWNS, new THREE.Vector3(10, 2.15, 32), reachableArea, 2.6);
      this.bravoSpawns = this.validatePoints(RAW_BRAVO_SPAWNS, new THREE.Vector3(12, 2.51, -20), reachableArea, 2.6);
      this.waypoints = this.validatePoints(RAW_WAYPOINTS, new THREE.Vector3(10, 2.15, 32), reachableArea, 2.0);

      this.respawnPlayer();
      this.spawnBots();
      this.applyGraphicsMode(this.graphics);

      if (!this.isSoftwareGl) this.renderer.compile(this.scene, this.camera);

      this.loadProgress = 100;
      this.loadStatus = 'Ready';
      this.phase = 'menu';
      this.emitHud();
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : 'Failed to load Shanghai map.';
      this.loadStatus = this.lastError;
      this.phase = 'menu';
      this.emitHud();
    }
  }

  private validatePoints(
    raw: Array<[number, number]>,
    fallback: THREE.Vector3,
    area: { step: number; x0: number; z0: number; w: number; h: number; reachable: Uint8Array },
    minWallClearance: number
  ): THREE.Vector3[] {
    if (!this.collider) return [fallback.clone()];
    const valid: THREE.Vector3[] = [];
    for (const [x, z] of raw) {
      const y = this.collider.getFloorHeight(x, z, 3.2, 1.8);
      if (y === null) continue;
      const pt = new THREE.Vector3(x, y, z);
      this.collider.resolveWalls(pt, 0.7, 1.75, 0.55);
      const finalY = this.collider.getFloorHeight(pt.x, pt.z, pt.y + 0.6, 1.8);
      if (finalY === null) continue;
      pt.y = finalY;

      // Reject points disconnected from the main courtyard (behind walls / outer islands)
      const ix = Math.round((pt.x - area.x0) / area.step);
      const iz = Math.round((pt.z - area.z0) / area.step);
      if (ix < 0 || ix >= area.w || iz < 0 || iz >= area.h) continue;
      if (!area.reachable[iz * area.w + ix]) continue;

      // Reject narrow ledges, crate tops, and tight wall pockets
      if (!this.collider.hasContinuousFloor(pt.x, pt.y, pt.z, 1.35, 0.45)) continue;
      if (this.collider.getMinWallClearance(pt.x, pt.y, pt.z, Math.max(6, minWallClearance + 1)) < minWallClearance) continue;
      if (this.collider.getCeilingHeight(pt.x, pt.z, pt.y, pt.y + 3.2) !== null) continue;

      valid.push(pt);
    }
    return valid.length > 0 ? valid : [fallback.clone()];
  }

  public applyGraphicsMode(mode: GraphicsMode) {
    this.graphics = mode;
    const isLit = mode === 'remastered';
    for (const mesh of this.mapMeshes) {
      const mat = isLit ? this.remasteredMats.get(mesh) : this.classicMats.get(mesh);
      if (mat) mesh.material = mat;
      const geo = isLit ? this.strippedGeos.get(mesh) : this.originalGeos.get(mesh);
      if (geo) mesh.geometry = geo;
      mesh.castShadow = isLit && !this.isSoftwareGl;
      mesh.receiveShadow = isLit && !this.isSoftwareGl;
    }
    if (this.blueContainers) this.blueContainers.visible = isLit;
    if (this.woodenCrates) this.woodenCrates.visible = isLit;
    if (this.lampSystem) this.lampSystem.setVisible(isLit);
    if (this.garageDoors) this.garageDoors.visible = isLit;
    if (this.personnelDoors) this.personnelDoors.visible = isLit;
    if (this.roads) this.roads.visible = isLit;
    if (this.floors) this.floors.visible = isLit;
    if (this.warehouses) this.warehouses.visible = isLit;
    if (this.buildings) this.buildings.visible = isLit;
    if (this.vehicles) this.vehicles.visible = isLit;
    if (this.mapWindows) this.mapWindows.visible = isLit;
    if (this.harborProps) this.harborProps.visible = isLit;
    if (!this.isSoftwareGl) this.renderer.shadowMap.needsUpdate = true;
    if (isLit) {
      this.scene.fog = new THREE.FogExp2(0xd0b896, 0.0036);
      this.scene.background = new THREE.Color(0xcfb591);
      this.hemiLight.intensity = 0.92;
      this.sunLight.intensity = 2.25;
      this.rimLight.intensity = 0.65;
      this.ambientClassic.intensity = 0.0;
      this.renderer.toneMappingExposure = 1.1;
    } else {
      this.scene.fog = new THREE.FogExp2(0xcfd8de, 0.003);
      this.scene.background = new THREE.Color(0xcfd8de);
      this.hemiLight.intensity = 0.35;
      this.sunLight.intensity = 0.45;
      this.rimLight.intensity = 0.2;
      this.ambientClassic.intensity = 0.95;
      this.renderer.toneMappingExposure = 1.0;
    }
    this.emitHud();
  }

  // Mobile Touch Controls API
  public setMobileMove(x: number, y: number) {
    this.mobileActive = true;
    this.mobileMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.mobileMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }
  public addMobileLook(dx: number, dy: number) {
    if (this.phase !== 'playing') return;
    this.mobileActive = true;
    const scopeSens = this.scopeStage === 2 ? 0.25 : this.scopeStage === 1 ? 0.42 : 1.0;
    const sens = 0.0044 * this.sensitivity * scopeSens;
    this.playerYaw -= dx * sens;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * sens, -1.42, 1.42);
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00032, -0.032, 0.032);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00032, -0.025, 0.025);
  }
  public setMobileFire(active: boolean) {
    soundEngine.unlock();
    this.mobileActive = true;
    if (active && !this.fireHeld) this.fireJustPressed = true;
    this.fireHeld = active;
  }
  public triggerMobileJump() {
    this.mobileJumpQueued = true;
  }
  public triggerMobileCrouch() {
    this.crouched = !this.crouched;
  }
  public triggerMobileScope() {
    if (this.phase !== 'playing') return;
    const spec = WEAPONS[this.currentWeapon];
    if (spec.category === 'melee') {
      this.performMeleeAttack(true);
      return;
    }
    if (spec.category === 'lethal' || spec.category === 'tactical') {
      this.throwActiveGrenade(true);
      return;
    }
    if (spec.hasScope) this.scopeStage = ((this.scopeStage + 1) % 3) as 0 | 1 | 2;
    else this.scopeStage = this.scopeStage === 0 ? 1 : 0;
    soundEngine.playScopeClick();
  }
  public triggerMobileReload() {
    this.startReload();
  }
  public getLoadout(): LoadoutState {
    return { ...this.loadout };
  }
  public setLoadout(next: LoadoutState) {
    this.loadout = { ...next };
    this.resetLoadoutAmmo();
    const targetId = getSlotWeaponId(this.loadout, this.activeSlot);
    this.switchWeapon(targetId, false);
    this.emitHud();
  }
  public switchToSlot(slot: WeaponSlot) {
    if (slot === this.activeSlot) return;
    this.previousSlot = this.activeSlot;
    this.activeSlot = slot;
    this.switchWeapon(getSlotWeaponId(this.loadout, slot));
    this.emitHud();
  }
  public switchWeaponById(id: WeaponId) {
    const spec = WEAPONS[id];
    if (!spec) return;
    if (getSlotWeaponId(this.loadout, spec.slot) !== id) {
      const copy = { ...this.loadout };
      if (spec.slot === 1) copy.primary = id;
      else if (spec.slot === 2) copy.secondary = id;
      else if (spec.slot === 3) copy.melee = id;
      else if (spec.slot === 4) copy.lethal = id;
      else copy.tactical = id;
      this.loadout = copy;
      this.resetLoadoutAmmo();
    }
    this.activeSlot = spec.slot;
    this.switchWeapon(id);
    this.emitHud();
  }
  public triggerQuickThrow() {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    const lethalWs = this.getWeaponState(this.loadout.lethal);
    const tacWs = this.getWeaponState(this.loadout.tactical);
    if (lethalWs.ammo + lethalWs.reserve > 0) {
      const prev = this.activeSlot;
      this.activeSlot = 4;
      this.currentWeapon = this.loadout.lethal;
      this.throwActiveGrenade(false);
      this.activeSlot = prev;
      this.currentWeapon = getSlotWeaponId(this.loadout, prev);
    } else if (tacWs.ammo + tacWs.reserve > 0) {
      const prev = this.activeSlot;
      this.activeSlot = 5;
      this.currentWeapon = this.loadout.tactical;
      this.throwActiveGrenade(false);
      this.activeSlot = prev;
      this.currentWeapon = getSlotWeaponId(this.loadout, prev);
    }
    this.emitHud();
  }

  private getOrBuildViewModel(id: string): WeaponViewModel {
    const existing = this.viewModels.get(id);
    if (existing) return existing;
    const spec = WEAPONS[id] ?? WEAPONS.golden_uzi;
    const vm = buildSingleWeaponViewModel(spec, this.flashTexture, this.gear);
    vm.group.position.copy(vm.basePos);
    vm.group.visible = false;
    this.weaponHolder.add(vm.group);
    this.viewModels.set(id, vm);
    return vm;
  }

  private getWeaponState(id: string): WeaponState {
    let ws = this.weaponStates.get(id);
    if (!ws) {
      const spec = WEAPONS[id] ?? WEAPONS.golden_uzi;
      ws = { ammo: spec.magSize, reserve: spec.reserveMax };
      this.weaponStates.set(id, ws);
    }
    return ws;
  }

  private resetLoadoutAmmo() {
    for (const s of getLoadoutSlots(this.loadout)) {
      const spec = WEAPONS[s.id];
      if (!spec) continue;
      this.weaponStates.set(s.id, { ammo: spec.magSize, reserve: spec.reserveMax });
    }
  }

  private spawnBots() {
    for (const b of this.bots) this.scene.remove(b.rig.root);
    this.bots = [];

    const allyCount = this.mode === 'tdm' ? 3 : 0;
    const enemyCount = 4;

    const alphaPool = ['m4a1', 'hk416', 'mp5', 'scar_h', 'psg1'];
    const bravoPool = ['ak74', 'ak103', 'uzi', 'p90', 'svd', 'spas12'];

    const addBot = (team: Team, idx: number, spawn: THREE.Vector3) => {
      const rig = buildSoldierRig(team, this.flashTexture, this.gear);
      rig.root.position.copy(spawn);
      this.scene.add(rig.root);
      const wpIdx = (idx * 3 + (team === 'alpha' ? 2 : 5)) % this.waypoints.length;
      const pool = team === 'alpha' ? alphaPool : bravoPool;
      const bot: BotEntity = {
        id: `${team}-${idx + 1}`,
        name: `${team.toUpperCase()}-${idx + 1}`,
        team,
        rig,
        pos: spawn.clone(),
        yaw: team === 'alpha' ? 0 : Math.PI,
        hp: 100,
        maxHp: 100,
        alive: true,
        respawnTimer: 0,
        kills: 0,
        deaths: 0,
        waypointIdx: wpIdx,
        path: [],
        pathIdx: 0,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeTimer: 1.1,
        fireCooldown: 0.4 + Math.random() * 0.5,
        muzzleFlashTimer: 0,
        hitFlashTimer: 0,
        flinchAmount: 0,
        gunRecoil: 0,
        walkPhase: Math.random() * Math.PI * 2,
        stuckTimer: 0,
        lastPos: spawn.clone(),
        reactionTimer: 0.35,
        velX: 0,
        velZ: 0,
        state: 'patrol',
        stateTimer: 1.0,
        crouchBlend: 0,
        blindTimer: 0,
        burstLeft: 3,
        burstPause: 0,
        weaponId: pool[idx % pool.length],
      };
      this.assignBotPath(bot, wpIdx);
      this.bots.push(bot);
    };

    for (let i = 0; i < allyCount; i++) {
      addBot('alpha', i, this.alphaSpawns[(i + 1) % this.alphaSpawns.length]);
    }
    for (let i = 0; i < enemyCount; i++) {
      addBot('bravo', i, this.bravoSpawns[i % this.bravoSpawns.length]);
    }
  }

  private assignBotPath(bot: BotEntity, targetIdx?: number) {
    if (!this.collider || !this.navGrid || this.waypoints.length === 0) return;
    let idx = targetIdx;
    if (idx === undefined) {
      // Pick a waypoint at least 6m away so bots patrol actively across the map
      idx = Math.floor(Math.random() * this.waypoints.length);
      for (let t = 0; t < 4; t++) {
        const cand = Math.floor(Math.random() * this.waypoints.length);
        if (this.waypoints[cand].distanceToSquared(bot.pos) > 36) {
          idx = cand;
          break;
        }
      }
    }
    bot.waypointIdx = idx;
    const goal = this.waypoints[idx];
    bot.path = this.collider.findPath(this.navGrid, bot.pos.x, bot.pos.z, goal.x, goal.z);
    bot.pathIdx = 0;
  }

  public startMatch(mode?: GameMode) {
    soundEngine.unlock();
    if (mode) this.mode = mode;

    this.alphaScore = 0;
    this.bravoScore = 0;
    this.timeRemaining = MATCH_DURATION;
    this.winner = null;
    this.killFeed = [];
    this.playerKills = 0;
    this.playerDeaths = 0;

    this.resetLoadoutAmmo();
    this.activeSlot = 1;
    this.previousSlot = 2;
    this.switchWeapon(this.loadout.primary, true);
    this.respawnPlayer();
    this.spawnBots();
    this.clearDecals();
    this.clearThrowables();

    this.phase = 'playing';
    if (!this.mobileActive) this.requestPointerLock();
    this.emitHud();
  }

  public resumeMatch() {
    soundEngine.unlock();
    this.phase = 'playing';
    if (!this.mobileActive) this.requestPointerLock();
    this.emitHud();
  }

  public returnToMenu() {
    this.phase = 'menu';
    this.fireHeld = false;
    this.scopeStage = 0;
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
    this.emitHud();
  }

  public setMode(mode: GameMode) {
    this.mode = mode;
    this.emitHud();
  }

  public setSensitivity(sens: number) {
    this.sensitivity = Math.max(0.25, Math.min(2.5, sens));
    this.emitHud();
  }

  private requestPointerLock() {
    if (this.disposed || !this.renderer.domElement.isConnected) return;
    try {
      const maybePromise = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      // Ignore in restricted frames
    }
  }

  private respawnPlayer() {
    const spawn = this.alphaSpawns[0]?.clone() ?? new THREE.Vector3(10, 2.15, 32);
    this.playerPos.copy(spawn);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = 0.25;
    this.playerPitch = 0;
    this.eyeHeight = PLAYER_EYE_STAND;
    this.camRoll = 0;
    this.landDip = 0;
    this.hp = 100;
    this.ap = 50;
    this.playerAlive = true;
    this.playerRespawnTimer = 0;
    this.crouched = false;
    this.sprinting = false;
    this.grounded = true;
    this.coyoteTimer = 0.12;
    this.scopeStage = 0;
    this.reloadTimer = 0;
    this.spreadBloom = 0;
    this.damageFlash = 0;
    this.damageAngle = null;
    this.flashAlpha = 0;
    this.gasAlpha = 0;
    this.resetLoadoutAmmo();
  }

  private clearDecals() {
    for (const d of this.decals) this.scene.remove(d);
    this.decals = [];
  }

  private clearThrowables() {
    for (const gr of this.grenades) this.scene.remove(gr.mesh);
    this.grenades = [];
    for (const c of this.clouds) this.scene.remove(c.group);
    this.clouds = [];
  }

  private switchWeapon(id: WeaponId, silent = false) {
    if (!WEAPONS[id]) return;
    if (id === this.currentWeapon && !silent) return;
    if (!silent) soundEngine.playEquip();
    this.currentWeapon = id;
    this.reloadTimer = 0;
    this.scopeStage = 0;
    this.equipTimer = WEAPONS[id].equipTime;
    this.recoilKickZ = 0;
    this.recoilKickPitch = 0;
    this.boltOffset = 0;
    this.leftBoltOffset = 0;
    this.meleeSwingTimer = 0;
    this.spreadBloom *= 0.35;

    const targetVm = this.getOrBuildViewModel(id);
    for (const [wid, vm] of this.viewModels) {
      vm.group.visible = wid === id;
      vm.mag.position.copy(vm.magRestPos);
      vm.bolt.position.z = vm.boltRestZ;
      if (vm.leftBolt && vm.leftBoltRestZ !== undefined) vm.leftBolt.position.z = vm.leftBoltRestZ;
      if (vm.swingPivot) {
        vm.swingPivot.rotation.set(0, 0, 0);
        vm.swingPivot.position.set(0, 0, 0);
      }
      (vm.muzzleFlash.material as THREE.SpriteMaterial).opacity = 0;
      if (vm.leftMuzzleFlash) (vm.leftMuzzleFlash.material as THREE.SpriteMaterial).opacity = 0;
    }
    targetVm.group.visible = true;
  }

  private startReload() {
    const spec = WEAPONS[this.currentWeapon];
    if (spec.category === 'melee' || spec.category === 'lethal' || spec.category === 'tactical') return;
    const ws = this.getWeaponState(this.currentWeapon);
    if (this.reloadTimer > 0 || ws.ammo >= spec.magSize || ws.reserve <= 0) return;
    this.scopeStage = 0;
    this.reloadTimer = spec.reloadTime;
    soundEngine.playReload('start');
  }

  private onKeyDown(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys[e.code] = true;
    if (this.phase !== 'playing') return;

    if (e.code === 'Digit1') this.switchToSlot(1);
    else if (e.code === 'Digit2') this.switchToSlot(2);
    else if (e.code === 'Digit3') this.switchToSlot(3);
    else if (e.code === 'Digit4') this.switchToSlot(4);
    else if (e.code === 'Digit5') this.switchToSlot(5);
    else if (e.code === 'KeyQ') this.switchToSlot(this.previousSlot);
    else if (e.code === 'KeyG') this.triggerQuickThrow();
    else if (e.code === 'KeyR') this.startReload();
    else if (e.code === 'KeyC') this.crouched = !this.crouched;
  }

  private onKeyUp(e: KeyboardEvent) {
    this.keys[e.code] = false;
  }

  private onMouseMove(e: MouseEvent) {
    if (this.phase !== 'playing' || !this.pointerLocked) return;
    const scopeSens = this.scopeStage === 2 ? 0.25 : this.scopeStage === 1 ? 0.42 : 1.0;
    const sens = 0.0021 * this.sensitivity * scopeSens;
    const dx = e.movementX || 0;
    const dy = e.movementY || 0;

    this.playerYaw -= dx * sens;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * sens, -1.42, 1.42);
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00032, -0.032, 0.032);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00032, -0.025, 0.025);
  }

  private onMouseDown(e: MouseEvent) {
    if (this.phase !== 'playing' || this.mobileActive) return;
    soundEngine.unlock();
    if (!this.pointerLocked) {
      this.requestPointerLock();
      return;
    }
    if (e.button === 0) {
      this.fireHeld = true;
      this.fireJustPressed = true;
    } else if (e.button === 2) {
      this.triggerMobileScope();
    }
  }

  private onMouseUp(e: MouseEvent) {
    if (e.button === 0 && !this.mobileActive) this.fireHeld = false;
  }

  private onWheel(e: WheelEvent) {
    if (this.phase !== 'playing') return;
    const slots: WeaponSlot[] = [1, 2, 3, 4, 5];
    const idx = slots.indexOf(this.activeSlot);
    const next = slots[(idx + (e.deltaY > 0 ? 1 : -1) + slots.length) % slots.length];
    this.switchToSlot(next);
  }

  private onResize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.weaponCamera.aspect = w / h;
    this.weaponCamera.updateProjectionMatrix();
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.35);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 6);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.water.uniforms.uTime.value = this.elapsed;
    const skyMat = this.skyDome.material as THREE.ShaderMaterial;
    if (skyMat.uniforms.uTime) skyMat.uniforms.uTime.value = this.elapsed;

    if (this.phase === 'menu' || this.phase === 'loading') {
      this.menuOrbitAngle += dt * 0.14;
      const rx = Math.sin(this.menuOrbitAngle) * 32 + 6;
      const rz = Math.cos(this.menuOrbitAngle) * 34 + 10;
      this.camera.position.set(rx, 14.5 + Math.sin(this.menuOrbitAngle * 1.3) * 1.6, rz);
      this.camera.lookAt(4, 3.8, 2);
      if (this.camera.fov !== 62) {
        this.camera.fov = 62;
        this.camera.updateProjectionMatrix();
      }
    } else if (this.phase === 'playing') {
      this.updateMatchClock(dt);
      this.updatePlayer(dt);
      this.updateWeapon(dt);
      this.updateBots(dt);
      this.updateThrowables(dt);
    }

    this.updateVfx(dt);

    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) this.hitmarkerType = 'none';
    }
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 0.48);
    if (this.gasAlpha > 0) this.gasAlpha = Math.max(0, this.gasAlpha - dt * 1.4);
    if (this.damageAngleTimer > 0) {
      this.damageAngleTimer -= dt;
      if (this.damageAngleTimer <= 0) this.damageAngle = null;
    }
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 6);

    if (this.worldMuzzleTimer > 0) {
      this.worldMuzzleTimer -= dt;
      this.worldMuzzleLight.intensity = Math.max(0, this.worldMuzzleTimer / 0.06) * 28;
    } else {
      this.worldMuzzleLight.intensity = 0;
    }
    if (this.dustMotes) {
      this.dustMotes.rotation.y += dt * 0.009;
      this.dustMotes.position.y = Math.sin(this.elapsed * 0.35) * 0.35;
    }
    if (this.lampSystem) {
      this.lampSystem.updateLights(this.playerPos, this.elapsed, this.graphics === 'remastered');
    }

    // Dual-pass direct hardware-MSAA render (razor-sharp native ACES tone mapping, zero HDR/bloom fillrate bottleneck!)
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (this.phase === 'playing' && this.playerAlive && !(WEAPONS[this.currentWeapon].hasScope && this.scopeStage > 0)) {
      this.renderer.clearDepth();
      this.renderer.render(this.weaponScene, this.weaponCamera);
    }

    if (this.phase === 'playing') {
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.066) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }

    this.fireJustPressed = false;
    this.scheduleNextFrame();
  }

  private updateMatchClock(dt: number) {
    if (this.mode === 'practice') return;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.alphaScore >= SCORE_LIMIT || this.bravoScore >= SCORE_LIMIT || this.timeRemaining <= 0) {
      this.phase = 'ended';
      this.winner =
        this.alphaScore > this.bravoScore ? 'alpha' : this.bravoScore > this.alphaScore ? 'bravo' : 'draw';
      this.fireHeld = false;
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
      this.emitHud();
    }
  }

  private computeCurrentSpread(): number {
    const spec = WEAPONS[this.currentWeapon];
    const hSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    let spread = spec.baseSpread + this.spreadBloom;
    if (!this.grounded) spread += spec.jumpSpread;
    else if (hSpeed > 0.7) spread += spec.moveSpread * Math.min(1, hSpeed / 6.2);
    const crouched = this.crouched || Boolean(this.keys['ControlLeft'] || this.keys['ControlRight']);
    const walking = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    if (crouched) spread *= spec.crouchMult;
    else if (walking) spread *= spec.walkMult;
    if (this.scopeStage > 0) spread *= spec.adsSpreadMult;
    return spread;
  }

  private updatePlayer(dt: number) {
    if (!this.playerAlive) {
      this.playerRespawnTimer -= dt;
      if (this.playerRespawnTimer <= 0) this.respawnPlayer();
      return;
    }

    const spec = WEAPONS[this.currentWeapon];
    const isCrouched = this.crouched || Boolean(this.keys['ControlLeft'] || this.keys['ControlRight']);
    const isWalking = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);

    const kbFwd = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const kbRight = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
    const forwardInput = THREE.MathUtils.clamp(kbFwd + this.mobileMoveY, -1, 1);
    const strafeInput = THREE.MathUtils.clamp(kbRight + this.mobileMoveX, -1, 1);

    _fwd.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
    _vecA.set(0, 0, 0).addScaledVector(_fwd, forwardInput).addScaledVector(_right, strafeInput);
    const mag = _vecA.length();
    if (mag > 1) _vecA.divideScalar(mag);

    // SF crisp pace + weapon weight scaling + sprint boost when not shooting/scoped/crouched
    const canSprint = !isCrouched && !isWalking && this.scopeStage === 0 && !this.fireHeld && forwardInput > 0.25 && this.reloadTimer <= 0;
    this.sprinting = canSprint && mag > 0.4 && this.grounded;
    let maxSpeed = 8.1 * spec.moveSpeedMult;
    if (this.sprinting) maxSpeed *= 1.1;
    if (isCrouched) maxSpeed *= 0.52;
    else if (isWalking) maxSpeed *= 0.56;
    if (this.scopeStage > 0) maxSpeed *= spec.hasScope ? 0.58 : 0.74;

    const targetVx = _vecA.x * maxSpeed;
    const targetVz = _vecA.z * maxSpeed;
    if (this.grounded) {
      this.coyoteTimer = 0.12;
      const rate = mag > 0.05 ? 20 : 29;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, rate, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, rate, dt);
      if (mag < 0.05 && Math.hypot(this.playerVel.x, this.playerVel.z) < 0.28) {
        this.playerVel.x = 0;
        this.playerVel.z = 0;
      }
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, 5.8, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, 5.8, dt);
    }

    if ((this.grounded || this.coyoteTimer > 0) && (this.keys['Space'] || this.mobileJumpQueued)) {
      this.playerVel.y = 7.45;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.crouched = false;
      this.mobileJumpQueued = false;
    } else {
      this.mobileJumpQueued = false;
    }

    this.playerVel.y -= 20.4 * dt;
    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.z += this.playerVel.z * dt;
    const playerHeight = isCrouched ? PLAYER_HEIGHT_CROUCH : PLAYER_HEIGHT_STAND;
    // Tighter airborne step height prevents phasing sideways into the top rim of crates/containers mid-jump
    const stepH = this.grounded ? 0.58 : 0.24;
    if (this.collider) this.collider.resolveWalls(this.playerPos, PLAYER_RADIUS, playerHeight, stepH);

    const prevGrounded = this.grounded;
    this.playerPos.y += this.playerVel.y * dt;

    if (this.collider) {
      const floorY = this.collider.getFloorHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y + 0.9, -2);
      if (floorY !== null && this.playerPos.y <= floorY + 0.06 && this.playerVel.y <= 0.1) {
        if (!prevGrounded && this.playerVel.y < -3.0) {
          this.landDip = Math.min(0.18, Math.abs(this.playerVel.y) * 0.018);
          soundEngine.playLand();
        }
        this.playerPos.y = floorY;
        this.playerVel.y = 0;
        this.grounded = true;
      } else if (floorY !== null && prevGrounded && this.playerPos.y - floorY < 0.68) {
        this.playerPos.y = floorY;
        this.playerVel.y = 0;
        this.grounded = true;
      } else {
        this.grounded = false;
      }
      if (this.playerPos.y < -3.2) {
        this.respawnPlayer();
        return;
      }
    }

    // Smooth crouch eye height, jump landing dip, & subtle strafe roll tilt!
    const targetEye = isCrouched ? PLAYER_EYE_CROUCH : PLAYER_EYE_STAND;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 16, dt);
    this.landDip = THREE.MathUtils.damp(this.landDip, 0, 12, dt);
    const targetRoll = this.scopeStage > 0 ? 0 : -strafeInput * 0.026;
    this.camRoll = THREE.MathUtils.damp(this.camRoll, targetRoll, 11, dt);

    const hSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.grounded && hSpeed > 0.6) {
      this.bobPhase += dt * (isCrouched ? 7.6 : isWalking ? 8.6 : 12.2);
      this.bobAmount = THREE.MathUtils.damp(this.bobAmount, Math.min(1, hSpeed / 6.8), 11, dt);
      if (!isCrouched && !isWalking) {
        this.footstepAccum += dt * hSpeed;
        if (this.footstepAccum >= 2.75) {
          this.footstepAccum = 0;
          soundEngine.playFootstep(1.0);
        }
      }
    } else {
      this.bobAmount = THREE.MathUtils.damp(this.bobAmount, 0, 11, dt);
    }

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 0.022 : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 0.022 : 0;

    this.camera.position.set(
      this.playerPos.x,
      this.playerPos.y + this.eyeHeight - this.landDip + Math.sin(this.bobPhase * 2) * 0.032 * this.bobAmount,
      this.playerPos.z
    );
    _camEuler.set(this.playerPitch + this.recoilKickPitch * 0.42 + shakeY, this.playerYaw + shakeX, this.camRoll, 'YXZ');
    this.camera.quaternion.setFromEuler(_camEuler);

    this.shotFovPunch = THREE.MathUtils.damp(this.shotFovPunch, 0, 14, dt);
    let targetFov = this.sprinting ? 78 : 74;
    if (this.scopeStage === 1) targetFov = spec.adsFov;
    else if (this.scopeStage === 2) targetFov = 12;
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov + this.shotFovPunch, 18, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private updateWeapon(dt: number) {
    if (!this.playerAlive) return;
    const spec = WEAPONS[this.currentWeapon];
    const ws = this.getWeaponState(this.currentWeapon);
    const vm = this.getOrBuildViewModel(this.currentWeapon);

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.equipTimer > 0) this.equipTimer -= dt;

    if (vm.barrelSpinObj) {
      const spinTarget = this.fireHeld && spec.archetype === 'mg_gatling' && ws.ammo > 0 ? 22 : 0;
      this.barrelSpinVel = THREE.MathUtils.damp(this.barrelSpinVel, spinTarget, 7, dt);
      vm.barrelSpinObj.rotation.z += this.barrelSpinVel * dt;
    }

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      const p = Math.max(0, Math.min(1, 1 - this.reloadTimer / Math.max(0.1, spec.reloadTime)));
      const magDrop = p < 0.35 ? p / 0.35 : p > 0.7 ? (1 - p) / 0.3 : 1.0;
      vm.mag.position.y = vm.magRestPos.y - magDrop * 0.24;
      vm.mag.rotation.x = magDrop * 0.22;

      if (this.reloadTimer <= 0) {
        const load = Math.min(spec.magSize - ws.ammo, ws.reserve);
        ws.ammo += load;
        ws.reserve -= load;
        vm.mag.position.copy(vm.magRestPos);
        vm.mag.rotation.x = 0;
        this.boltOffset = 0.055;
        soundEngine.playReload('end');
      }
    } else {
      vm.mag.position.copy(vm.magRestPos);
      vm.mag.rotation.x = 0;
    }

    this.boltOffset = THREE.MathUtils.damp(this.boltOffset, 0, 22, dt);
    this.leftBoltOffset = THREE.MathUtils.damp(this.leftBoltOffset, 0, 22, dt);
    vm.bolt.position.z = vm.boltRestZ + this.boltOffset;
    if (vm.leftBolt && vm.leftBoltRestZ !== undefined) vm.leftBolt.position.z = vm.leftBoltRestZ + this.leftBoltOffset;

    if (this.meleeSwingTimer > 0 && vm.swingPivot) {
      this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - dt);
      const t = 1 - this.meleeSwingTimer / Math.max(0.05, this.meleeSwingDur);
      const swing = Math.sin(t * Math.PI);
      if (this.meleeSwingHeavy) {
        vm.swingPivot.rotation.set(-swing * 1.15, swing * 0.35, -swing * 0.5);
        vm.swingPivot.position.set(-swing * 0.06, swing * 0.04, -swing * 0.14);
      } else {
        vm.swingPivot.rotation.set(-swing * 0.65, swing * 1.05, swing * 0.8);
        vm.swingPivot.position.set(-swing * 0.1, 0, -swing * 0.09);
      }
    } else if (vm.swingPivot) {
      vm.swingPivot.rotation.x = THREE.MathUtils.damp(vm.swingPivot.rotation.x, 0, 16, dt);
      vm.swingPivot.rotation.y = THREE.MathUtils.damp(vm.swingPivot.rotation.y, 0, 16, dt);
      vm.swingPivot.rotation.z = THREE.MathUtils.damp(vm.swingPivot.rotation.z, 0, 16, dt);
      vm.swingPivot.position.set(0, 0, 0);
    }

    const canFire = this.pointerLocked || this.mobileActive;
    const wantsFire = spec.automatic ? this.fireHeld : this.fireJustPressed;
    if (wantsFire && this.fireCooldown <= 0 && this.reloadTimer <= 0 && this.equipTimer <= 0 && canFire) {
      if (spec.category === 'melee') {
        this.performMeleeAttack(false);
      } else if (spec.category === 'lethal' || spec.category === 'tactical') {
        this.throwActiveGrenade(false);
      } else if (ws.ammo > 0) {
        this.firePlayerWeapon();
      } else {
        soundEngine.playDryFire();
        this.fireCooldown = 0.22;
        if (ws.reserve > 0) this.startReload();
      }
    }

    this.spreadBloom = Math.max(0, this.spreadBloom - spec.spreadRecovery * dt);
    this.recoilKickZ = THREE.MathUtils.damp(this.recoilKickZ, 0, 16, dt);
    this.recoilKickPitch = THREE.MathUtils.damp(this.recoilKickPitch, 0, 14, dt);
    this.swayX = THREE.MathUtils.damp(this.swayX, 0, 10, dt);
    this.swayY = THREE.MathUtils.damp(this.swayY, 0, 10, dt);

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      const ratio = Math.max(0, this.muzzleFlashTimer / 0.052);
      (vm.muzzleFlash.material as THREE.SpriteMaterial).opacity = ratio;
      this.muzzleLight.intensity = ratio * 4.6;
    } else {
      (vm.muzzleFlash.material as THREE.SpriteMaterial).opacity = 0;
      this.muzzleLight.intensity = 0;
    }
    if (vm.leftMuzzleFlash) {
      if (this.leftMuzzleFlashTimer > 0) {
        this.leftMuzzleFlashTimer -= dt;
        (vm.leftMuzzleFlash.material as THREE.SpriteMaterial).opacity = Math.max(0, this.leftMuzzleFlashTimer / 0.052);
      } else {
        (vm.leftMuzzleFlash.material as THREE.SpriteMaterial).opacity = 0;
      }
    }

    const targetPos = this.scopeStage > 0 ? vm.adsPos : vm.basePos;
    const isReloading = this.reloadTimer > 0;
    const reloadTilt = isReloading && spec.reloadTime > 0 ? Math.sin(Math.min(1, 1 - this.reloadTimer / spec.reloadTime) * Math.PI) * 0.42 : 0;
    const equipDrop = this.equipTimer > 0 && spec.equipTime > 0 ? Math.pow(this.equipTimer / spec.equipTime, 1.5) * 0.26 : 0;
    const crouchCant = this.crouched && this.scopeStage === 0 ? 0.08 : 0;
    const sprintCant = this.sprinting ? -0.18 : 0;
    const idleBreath = Math.sin(this.elapsed * 2.1) * 0.0028;

    vm.group.position.x = THREE.MathUtils.damp(
      vm.group.position.x,
      targetPos.x + this.swayX + Math.sin(this.bobPhase) * 0.011 * this.bobAmount * (this.scopeStage > 0 ? 0.18 : 1),
      16,
      dt
    );
    vm.group.position.y = THREE.MathUtils.damp(
      vm.group.position.y,
      targetPos.y + this.swayY + idleBreath - this.landDip * 0.35 + Math.abs(Math.cos(this.bobPhase)) * 0.009 * this.bobAmount * (this.scopeStage > 0 ? 0.18 : 1) - equipDrop - reloadTilt * 0.12 - (this.sprinting ? 0.032 : 0),
      16,
      dt
    );
    vm.group.position.z = THREE.MathUtils.damp(vm.group.position.z, targetPos.z + this.recoilKickZ, 20, dt);

    vm.group.rotation.x = this.recoilKickPitch * 1.45 - equipDrop * 1.8 - reloadTilt * 0.5 + sprintCant * 0.55;
    vm.group.rotation.y = this.swayX * 1.8 + (this.sprinting ? 0.18 : 0);
    vm.group.rotation.z = reloadTilt * 0.9 + crouchCant + sprintCant + this.camRoll * 1.8 + equipDrop * 0.65;
  }

  private performMeleeAttack(heavy: boolean) {
    const spec = WEAPONS[this.currentWeapon];
    this.meleeSwingHeavy = heavy;
    this.meleeSwingDur = heavy ? 0.38 : 0.25;
    this.meleeSwingTimer = this.meleeSwingDur;
    this.fireCooldown = heavy ? 0.68 : 1 / spec.fireRate;
    soundEngine.playMeleeSwing(heavy);

    const range = (spec.meleeRange ?? 2.6) * (heavy ? 1.12 : 1.0);
    const origin = this.camera.position.clone();
    _vecA.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    let bestBot: BotEntity | null = null;
    let bestDist = range;
    let hitHead = false;
    const hitPt = origin.clone();

    for (const bot of this.bots) {
      if (!bot.alive || bot.team === 'alpha') continue;
      const headT = this.intersectSphere(origin, _vecA, bot.pos.x, bot.pos.y + 1.56, bot.pos.z, 0.36);
      if (headT !== null && headT < bestDist) {
        bestDist = headT;
        bestBot = bot;
        hitHead = true;
        hitPt.copy(origin).addScaledVector(_vecA, headT);
        continue;
      }
      for (const oy of [1.22, 0.88]) {
        const bodyT = this.intersectSphere(origin, _vecA, bot.pos.x, bot.pos.y + oy, bot.pos.z, 0.48);
        if (bodyT !== null && bodyT < bestDist) {
          bestDist = bodyT;
          bestBot = bot;
          hitHead = false;
          hitPt.copy(origin).addScaledVector(_vecA, bodyT);
        }
      }
    }

    if (bestBot) {
      const dmg = Math.round(spec.damage * (heavy ? 1.55 : 1.0) * (hitHead ? 1.35 : 1.0));
      soundEngine.playMeleeHit();
      this.spawnBurst(hitPt, this.bloodMat, 10, 4.6);
      const killed = this.damageBot(bestBot, dmg, 'YOU', 'alpha', spec.shortName, hitHead);
      this.hitmarkerType = killed ? 'kill' : hitHead ? 'headshot' : 'hit';
      soundEngine.playHitmarker(killed ? 'kill' : hitHead ? 'headshot' : 'hit');
      this.hitmarkerTimer = 0.24;
    }
  }

  private throwActiveGrenade(underhand: boolean) {
    const spec = WEAPONS[this.currentWeapon];
    const ws = this.getWeaponState(this.currentWeapon);
    if (ws.ammo <= 0) {
      if (ws.reserve <= 0) return;
      ws.reserve -= 1;
      ws.ammo = 1;
    }
    ws.ammo -= 1;
    if (ws.ammo === 0 && ws.reserve > 0) {
      ws.reserve -= 1;
      ws.ammo = 1;
    }
    this.fireCooldown = 0.72;
    soundEngine.playPinPull();

    const kind = spec.throwKind ?? 'frag';
    const colorMap: Record<typeof kind, number> = {
      frag: 0x3f5430,
      rgd5: 0x4f6236,
      pineapple: 0x2d3b22,
      gas: 0x84cc16,
      smoke: 0x94a3b8,
      flash: 0xe2e8f0,
    };
    const mat = new THREE.MeshStandardMaterial({ color: colorMap[kind], roughness: 0.48, metalness: 0.35 });
    const mesh = new THREE.Mesh(this.grenadeGeo, mat);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const pos = this.camera.position.clone().addScaledVector(dir, 0.7);
    mesh.position.copy(pos);
    this.scene.add(mesh);

    const speed = underhand ? 10.5 : 19.5;
    const vel = dir.multiplyScalar(speed);
    vel.y += underhand ? 2.4 : 4.2;

    this.grenades.push({
      mesh,
      pos,
      vel,
      fuse: kind === 'flash' ? 1.45 : kind === 'smoke' || kind === 'gas' ? 1.8 : 2.15,
      kind,
      radius: spec.blastRadius ?? 8.5,
      damage: spec.blastDamage ?? 120,
      ownerTeam: 'alpha',
      ownerName: 'YOU',
      weaponName: spec.shortName,
    });
  }

  private firePlayerWeapon() {
    const spec = WEAPONS[this.currentWeapon];
    const ws = this.getWeaponState(this.currentWeapon);
    const vm = this.getOrBuildViewModel(this.currentWeapon);

    ws.ammo -= 1;
    this.fireCooldown = 1 / spec.fireRate;

    const useLeft = Boolean(spec.dualWield && this.dualSide === 1);
    if (spec.dualWield) this.dualSide = this.dualSide === 0 ? 1 : 0;

    if (useLeft && vm.leftMuzzleFlash) {
      this.leftMuzzleFlashTimer = 0.052;
      this.leftBoltOffset = 0.052;
      vm.leftMuzzleFlash.material.rotation = Math.random() * Math.PI * 2;
    } else {
      this.muzzleFlashTimer = 0.052;
      this.boltOffset = spec.category === 'pistol' ? 0.048 : 0.068;
      vm.muzzleFlash.material.rotation = Math.random() * Math.PI * 2;
    }

    this.muzzleLight.position.set(useLeft ? -0.18 : 0.18, -0.04, -0.78);
    this.worldMuzzleTimer = 0.06;
    this.worldMuzzleLight.position.copy(this.camera.position);
    soundEngine.playShot(spec.audio, 1.0);
    window.setTimeout(() => {
      if (!this.disposed) soundEngine.playShellBounce();
    }, 240 + Math.random() * 80);

    this.shotFovPunch = Math.min(4.8, this.shotFovPunch + (spec.hasScope ? 4.2 : spec.category === 'shotgun' ? 3.2 : spec.audio === 'ak' ? 1.9 : 1.1));
    if (!(spec.hasScope && this.scopeStage > 0)) this.spawnShellCasing(vm);

    const spread = this.computeCurrentSpread();
    const pellets = spec.pellets ?? 1;
    const origin = this.camera.position.clone();
    let anyHit = false;
    let anyHead = false;
    let anyKill = false;

    for (let p = 0; p < pellets; p++) {
      const rx = (Math.random() - 0.5) * 2 * spread;
      const ry = (Math.random() - 0.5) * 2 * spread;
      _vecA.set(rx, ry, -1).normalize().applyQuaternion(this.camera.quaternion);
      const dir = _vecA.clone();

      const wallHit = this.collider ? this.collider.raycast(origin, dir, 190) : null;
      const maxDist = wallHit ? wallHit.distance : 190;
      let hitBot: BotEntity | null = null;
      let hitDist = maxDist;
      let hitHead = false;
      const hitPoint = wallHit ? wallHit.point.clone() : origin.clone().addScaledVector(dir, 140);

      for (const bot of this.bots) {
        if (!bot.alive || bot.team === 'alpha') continue;
        const headY = bot.pos.y + 1.66 - bot.crouchBlend * 0.48;
        const headT = this.intersectSphere(origin, dir, bot.pos.x, headY, bot.pos.z, 0.24);
        if (headT !== null && headT < hitDist) {
          hitDist = headT;
          hitBot = bot;
          hitHead = true;
          hitPoint.copy(origin).addScaledVector(dir, headT);
          continue;
        }
        for (const oy of [1.3, 0.96, 0.54]) {
          const bodyT = this.intersectSphere(origin, dir, bot.pos.x, bot.pos.y + oy * (1 - bot.crouchBlend * 0.28), bot.pos.z, 0.34);
          if (bodyT !== null && bodyT < hitDist) {
            hitDist = bodyT;
            hitBot = bot;
            hitHead = false;
            hitPoint.copy(origin).addScaledVector(dir, bodyT);
          }
        }
      }

      if (p < 3) {
        _vecB.set(this.scopeStage > 0 ? 0 : useLeft ? -0.18 : 0.16, this.scopeStage > 0 ? -0.05 : -0.14, -0.55).applyQuaternion(this.camera.quaternion).add(origin);
        this.spawnTracer(_vecB, hitPoint, spec.tracerColor);
        if (p === 0) this.spawnSmokeWisp(_vecB, dir);
      }

      if (hitBot) {
        anyHit = true;
        if (hitHead) anyHead = true;
        const dmg = Math.round(spec.damage * (hitHead ? spec.headshotMult : 1));
        this.spawnBurst(hitPoint, this.bloodMat, pellets > 1 ? 4 : 9, 4.4);
        if (this.damageBot(hitBot, dmg, 'YOU', 'alpha', spec.shortName, hitHead)) anyKill = true;
      } else if (wallHit && p < 3) {
        this.spawnDecal(wallHit.point, wallHit.normal);
        this.spawnBurst(wallHit.point, this.sparkMat, pellets > 1 ? 3 : 7, 5.8);
        this.spawnBurst(wallHit.point, this.dustPuffMat, pellets > 1 ? 3 : 8, 2.8);
      }
    }

    if (anyHit) {
      this.hitmarkerType = anyHead ? 'headshot' : anyKill ? 'kill' : 'hit';
      soundEngine.playHitmarker(anyHead ? 'headshot' : anyKill ? 'kill' : 'hit');
      this.hitmarkerTimer = 0.24;
    }

    this.spreadBloom = Math.min(spec.maxSpread, this.spreadBloom + spec.spreadPerShot);
    this.recoilKickZ = Math.min(0.125, this.recoilKickZ + (spec.hasScope ? 0.095 : spec.category === 'shotgun' ? 0.1 : 0.062));
    this.recoilKickPitch = Math.min(0.14, this.recoilKickPitch + spec.recoilPitch * 1.32);
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + spec.recoilPitch * 0.52, -1.42, 1.42);
    this.playerYaw += (Math.random() - 0.5) * spec.recoilYaw;
    this.screenShake = Math.min(1, this.screenShake + (spec.hasScope ? 0.92 : spec.category === 'shotgun' ? 0.72 : 0.24));

    if (ws.ammo === 0 && ws.reserve > 0 && !spec.automatic) {
      setTimeout(() => {
        if (this.phase === 'playing' && this.getWeaponState(this.currentWeapon).ammo === 0) this.startReload();
      }, 280);
    }
  }

  private spawnShellCasing(vm: WeaponViewModel) {
    const mesh = new THREE.Mesh(this.casingGeo, this.gear.brass);
    vm.ejectionPoint.getWorldPosition(mesh.position);
    this.weaponScene.add(mesh);
    this.casings.push({
      mesh,
      vel: new THREE.Vector3(1.8 + Math.random() * 1.1, 1.3 + Math.random() * 0.7, 0.25 + (Math.random() - 0.5) * 0.4),
      rotVel: new THREE.Vector3(Math.random() * 24, Math.random() * 18, Math.random() * 24),
      life: 0.48,
    });
  }

  private damageBot(bot: BotEntity, dmg: number, killerName: string, killerTeam: Team, weapon: string, headshot: boolean): boolean {
    if (!bot.alive) return false;
    bot.hp -= dmg;
    bot.hitFlashTimer = 0.12;
    bot.flinchAmount = 0.35; // crisp hit stagger!
    if (bot.hp <= 0) {
      bot.alive = false;
      bot.hp = 0;
      bot.deaths += 1;
      bot.respawnTimer = 3.2;
      bot.rig.deathProgress = 0.01; // trigger collapse fall animation!
      if (killerName === 'YOU') this.playerKills += 1;
      else {
        const kb = this.bots.find((b) => b.name === killerName);
        if (kb) kb.kills += 1;
      }
      if (killerTeam === 'alpha') this.alphaScore += 1;
      else this.bravoScore += 1;
      this.pushKillFeed(killerName, killerTeam, bot.name, bot.team, weapon, headshot);
      return true;
    }
    return false;
  }

  private damagePlayer(dmg: number, attackerPos: THREE.Vector3, attackerName: string, attackerTeam: Team) {
    if (!this.playerAlive || this.phase !== 'playing') return;
    if (this.mode === 'practice') dmg = Math.round(dmg * 0.25);
    let remaining = dmg;
    if (this.ap > 0) {
      const absorb = Math.min(this.ap, Math.round(dmg * 0.35));
      this.ap -= absorb;
      remaining -= absorb;
    }
    this.hp = Math.max(0, this.hp - remaining);
    this.damageFlash = Math.min(1, this.damageFlash + 0.55);
    this.screenShake = Math.min(1, this.screenShake + 0.45);
    soundEngine.playDamageTaken();
    const dx = attackerPos.x - this.playerPos.x;
    const dz = attackerPos.z - this.playerPos.z;
    this.damageAngle = Math.atan2(-dx, -dz) - this.playerYaw;
    this.damageAngleTimer = 0.85;
    if (this.hp <= 0) {
      this.playerAlive = false;
      this.playerDeaths += 1;
      this.playerRespawnTimer = 3.0;
      this.scopeStage = 0;
      this.fireHeld = false;
      this.bravoScore += 1;
      const kb = this.bots.find((b) => b.name === attackerName);
      if (kb) kb.kills += 1;
      this.pushKillFeed(attackerName, attackerTeam, 'YOU', 'alpha', 'AK74', false);
    }
  }

  private pushKillFeed(killer: string, killerTeam: Team, victim: string, victimTeam: Team, weapon: string, headshot: boolean) {
    this.killFeed.unshift({
      id: this.killFeedSeq++,
      killer,
      killerTeam,
      victim,
      victimTeam,
      weapon,
      headshot,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.length = 5;
  }

  private updateBots(dt: number) {
    if (!this.collider) return;
    for (const bot of this.bots) {
      if (!bot.alive) {
        bot.respawnTimer -= dt;
        // Smooth ragdoll-style collapse fall onto the concrete!
        if (bot.rig.deathProgress < 1) {
          bot.rig.deathProgress = Math.min(1, bot.rig.deathProgress + dt * 3.8);
          const ease = 1 - Math.pow(1 - bot.rig.deathProgress, 3);
          bot.rig.root.rotation.x = ease * (Math.PI * 0.48);
          bot.rig.root.position.y = bot.pos.y + ease * 0.14;
          bot.rig.leftKnee.rotation.x = ease * -0.45;
          bot.rig.rightKnee.rotation.x = ease * -0.65;
          (bot.rig.muzzleFlash.material as THREE.SpriteMaterial).opacity = 0;
        }
        if (bot.respawnTimer <= 0) {
          const spawns = bot.team === 'alpha' ? this.alphaSpawns : this.bravoSpawns;
          // Prefer a validated open spawn not right next to the player
          let chosen = spawns[Math.floor(Math.random() * spawns.length)];
          if (bot.team === 'bravo' && spawns.length > 1) {
            let bestDistSq = -1;
            for (let attempt = 0; attempt < 3; attempt++) {
              const cand = spawns[Math.floor(Math.random() * spawns.length)];
              const dSq = cand.distanceToSquared(this.playerPos);
              if (dSq > bestDistSq) {
                bestDistSq = dSq;
                chosen = cand;
              }
            }
          }
          bot.pos.copy(chosen);
          bot.hp = bot.maxHp;
          bot.alive = true;
          bot.hitFlashTimer = 0;
          bot.flinchAmount = 0;
          bot.gunRecoil = 0;
          for (const m of bot.rig.hitMaterials) m.emissive.setRGB(0, 0, 0);
          bot.rig.deathProgress = 0;
          bot.rig.root.position.y = bot.pos.y;
          bot.rig.root.rotation.x = 0;
          bot.rig.leftKnee.rotation.x = 0;
          bot.rig.rightKnee.rotation.x = 0;
          bot.rig.root.visible = true;
          bot.stuckTimer = 0;
          bot.lastPos.copy(bot.pos);
          this.assignBotPath(bot);
          bot.reactionTimer = 0.45;
        }
        continue;
      }

      if (bot.hitFlashTimer > 0) {
        bot.hitFlashTimer -= dt;
        const flash = bot.hitFlashTimer > 0 ? 0.55 : 0;
        for (const m of bot.rig.hitMaterials) m.emissive.setRGB(flash, flash * 0.15, flash * 0.15);
      }
      bot.flinchAmount = THREE.MathUtils.damp(bot.flinchAmount, 0, 14, dt);
      bot.gunRecoil = THREE.MathUtils.damp(bot.gunRecoil, 0, 18, dt);

      if (bot.muzzleFlashTimer > 0) {
        bot.muzzleFlashTimer -= dt;
        (bot.rig.muzzleFlash.material as THREE.SpriteMaterial).opacity = Math.max(0, bot.muzzleFlashTimer / 0.06);
      } else {
        (bot.rig.muzzleFlash.material as THREE.SpriteMaterial).opacity = 0;
      }
      if (bot.fireCooldown > 0) bot.fireCooldown -= dt;

      let targetPos: THREE.Vector3 | null = null;
      let targetBot: BotEntity | null = null;
      let targetIsPlayer = false;
      let bestDist = 48;
      _vecA.set(bot.pos.x, bot.pos.y + 1.5 - bot.crouchBlend * 0.4, bot.pos.z);

      if (bot.blindTimer > 0) bot.blindTimer = Math.max(0, bot.blindTimer - dt);

      if (bot.blindTimer <= 0) {
        if (bot.team === 'bravo' && this.playerAlive) {
          const d = bot.pos.distanceTo(this.playerPos);
          if (d < bestDist && this.hasLineOfSight(_vecA, this.playerPos.x, this.playerPos.y + this.eyeHeight - 0.15, this.playerPos.z)) {
            bestDist = d;
            targetPos = this.playerPos;
            targetIsPlayer = true;
          }
        }
        for (const other of this.bots) {
          if (!other.alive || other.team === bot.team) continue;
          const d = bot.pos.distanceTo(other.pos);
          if (d < bestDist && this.hasLineOfSight(_vecA, other.pos.x, other.pos.y + 1.35, other.pos.z)) {
            bestDist = d;
            targetPos = other.pos;
            targetBot = other;
            targetIsPlayer = false;
          }
        }
      }

      let threatPos: THREE.Vector3 | null = null;
      for (const gr of this.grenades) {
        if (gr.kind !== 'smoke' && gr.pos.distanceToSquared(bot.pos) < 36) {
          threatPos = gr.pos;
          break;
        }
      }
      if (!threatPos) {
        for (const c of this.clouds) {
          if (c.kind === 'gas' && c.pos.distanceToSquared(bot.pos) < (c.radius + 1.5) ** 2) {
            threatPos = c.pos;
            break;
          }
        }
      }

      let desiredVx = 0;
      let desiredVz = 0;
      let targetCrouch = 0;
      let strafeLean = 0;

      if (bot.blindTimer > 0) {
        bot.state = 'blinded';
        bot.yaw += Math.sin(this.elapsed * 3.5 + bot.walkPhase) * dt * 2.4;
        desiredVx = Math.cos(bot.yaw) * 1.4;
        desiredVz = -Math.sin(bot.yaw) * 1.4;
      } else if (threatPos) {
        bot.state = 'evade';
        const ex = bot.pos.x - threatPos.x;
        const ez = bot.pos.z - threatPos.z;
        const el = Math.max(0.1, Math.hypot(ex, ez));
        desiredVx = (ex / el) * 5.6;
        desiredVz = (ez / el) * 5.6;
        bot.yaw = this.dampAngle(bot.yaw, Math.atan2(-ex, -ez), 11, dt);
      } else if (targetPos) {
        bot.yaw = this.dampAngle(bot.yaw, Math.atan2(-(targetPos.x - bot.pos.x), -(targetPos.z - bot.pos.z)), 10.5, dt);
        bot.stateTimer -= dt;
        if (bot.stateTimer <= 0) {
          if (bot.hp < 32 && Math.random() < 0.7) {
            bot.state = 'retreat';
            bot.stateTimer = 0.8 + Math.random() * 0.6;
          } else {
            const roll = Math.random();
            bot.state = roll < 0.36 ? 'strafe_burst' : roll < 0.68 ? 'jiggle_peek' : 'crouch_fire';
            bot.stateTimer = bot.state === 'jiggle_peek' ? 0.36 + Math.random() * 0.25 : 0.9 + Math.random() * 0.9;
            bot.strafeDir = Math.random() > 0.5 ? 1 : -1;
          }
        }
        if (bot.state === 'jiggle_peek') {
          desiredVx = Math.cos(bot.yaw) * bot.strafeDir * 4.35;
          desiredVz = -Math.sin(bot.yaw) * bot.strafeDir * 4.35;
          strafeLean = -bot.strafeDir * 0.14;
        } else if (bot.state === 'crouch_fire') {
          targetCrouch = 1;
          desiredVx = Math.cos(bot.yaw) * bot.strafeDir * 0.9;
          desiredVz = -Math.sin(bot.yaw) * bot.strafeDir * 0.9;
        } else if (bot.state === 'retreat') {
          const rx = bot.pos.x - targetPos.x;
          const rz = bot.pos.z - targetPos.z;
          const rl = Math.max(0.1, Math.hypot(rx, rz));
          desiredVx = (rx / rl) * 4.9;
          desiredVz = (rz / rl) * 4.9;
        } else {
          desiredVx = Math.cos(bot.yaw) * bot.strafeDir * 3.35;
          desiredVz = -Math.sin(bot.yaw) * bot.strafeDir * 3.35;
          strafeLean = -bot.strafeDir * 0.09;
        }

        bot.reactionTimer -= dt;
        bot.burstPause = Math.max(0, bot.burstPause - dt);
        if ((this.mode === 'tdm' || Math.random() < 0.18) && bot.reactionTimer <= 0 && bot.fireCooldown <= 0 && bot.burstPause <= 0) {
          this.botFire(bot, targetPos, targetBot, targetIsPlayer, bestDist);
          bot.burstLeft -= 1;
          if (bot.burstLeft <= 0) {
            bot.burstLeft = 2 + Math.floor(Math.random() * 4);
            bot.burstPause = 0.28 + Math.random() * 0.36;
          }
        }
      } else {
        bot.state = 'patrol';
        bot.reactionTimer = 0.28 + Math.random() * 0.22;
        if (bot.path.length === 0 || bot.pathIdx >= bot.path.length) this.assignBotPath(bot);
        const node = bot.path[bot.pathIdx] ?? this.waypoints[bot.waypointIdx];
        if (node) {
          const dx = node.x - bot.pos.x;
          const dz = node.z - bot.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 1.15) {
            bot.pathIdx++;
            if (bot.pathIdx >= bot.path.length) this.assignBotPath(bot);
          } else {
            bot.yaw = this.dampAngle(bot.yaw, Math.atan2(-dx, -dz), 7.8, dt);
            desiredVx = (dx / dist) * 4.6;
            desiredVz = (dz / dist) * 4.6;
          }
        }
      }

      bot.velX = THREE.MathUtils.damp(bot.velX, desiredVx, 11, dt);
      bot.velZ = THREE.MathUtils.damp(bot.velZ, desiredVz, 11, dt);
      bot.crouchBlend = THREE.MathUtils.damp(bot.crouchBlend, targetCrouch, 10, dt);

      bot.pos.x += bot.velX * dt;
      bot.pos.z += bot.velZ * dt;
      const hitWall = this.collider.resolveWalls(bot.pos, 0.48, 1.75 - bot.crouchBlend * 0.45, 0.55);
      if (hitWall && targetPos) {
        bot.strafeDir *= -1;
        bot.stateTimer = 0.4;
      }

      const floorY = this.collider.getFloorHeight(bot.pos.x, bot.pos.z, bot.pos.y + 0.65, 1.5);
      if (floorY !== null) {
        bot.pos.y = floorY;
      } else {
        bot.pos.copy(bot.lastPos);
        this.assignBotPath(bot);
      }

      const movedSq = (bot.pos.x - bot.lastPos.x) ** 2 + (bot.pos.z - bot.lastPos.z) ** 2;
      if (!targetPos && movedSq < 0.0004) {
        bot.stuckTimer += dt;
        if (bot.stuckTimer > 0.55) {
          bot.stuckTimer = 0;
          this.assignBotPath(bot);
          if (bot.path.length > 0) {
            const next = bot.path[0];
            bot.pos.x = THREE.MathUtils.lerp(bot.pos.x, next.x, 0.18);
            bot.pos.z = THREE.MathUtils.lerp(bot.pos.z, next.z, 0.18);
            this.collider.resolveWalls(bot.pos, 0.48, 1.75, 0.55);
          }
        }
      } else {
        bot.stuckTimer = Math.max(0, bot.stuckTimer - dt * 2);
      }
      bot.lastPos.copy(bot.pos);

      const moveSpeed = Math.hypot(bot.velX, bot.velZ);
      bot.rig.root.position.copy(bot.pos);
      bot.rig.root.rotation.y = bot.yaw;
      bot.rig.upperBody.rotation.z = THREE.MathUtils.damp(bot.rig.upperBody.rotation.z, strafeLean, 10, dt);
      bot.rig.upperBody.rotation.x = bot.flinchAmount + (moveSpeed > 0.35 ? -0.07 : 0) + bot.crouchBlend * 0.18;
      bot.rig.gunArm.position.z = -0.04 + bot.gunRecoil;

      const crouchDrop = bot.crouchBlend * 0.28;
      if (moveSpeed > 0.25) {
        bot.walkPhase += dt * moveSpeed * 2.7;
        const p = bot.walkPhase;
        bot.rig.leftHip.rotation.x = Math.sin(p) * 0.54 - bot.crouchBlend * 0.38;
        bot.rig.rightHip.rotation.x = Math.sin(p + Math.PI) * 0.54 - bot.crouchBlend * 0.38;
        bot.rig.leftKnee.rotation.x = -Math.max(0, Math.cos(p - 0.5)) * 0.72 - bot.crouchBlend * 0.58;
        bot.rig.rightKnee.rotation.x = -Math.max(0, Math.cos(p + Math.PI - 0.5)) * 0.72 - bot.crouchBlend * 0.58;
        bot.rig.upperBody.position.y = 0.96 - crouchDrop + Math.abs(Math.sin(p)) * 0.042;
      } else {
        bot.rig.leftHip.rotation.x = THREE.MathUtils.damp(bot.rig.leftHip.rotation.x, -bot.crouchBlend * 0.55, 10, dt);
        bot.rig.rightHip.rotation.x = THREE.MathUtils.damp(bot.rig.rightHip.rotation.x, -bot.crouchBlend * 0.55, 10, dt);
        bot.rig.leftKnee.rotation.x = THREE.MathUtils.damp(bot.rig.leftKnee.rotation.x, -bot.crouchBlend * 0.85, 10, dt);
        bot.rig.rightKnee.rotation.x = THREE.MathUtils.damp(bot.rig.rightKnee.rotation.x, -bot.crouchBlend * 0.85, 10, dt);
        bot.rig.upperBody.position.y = 0.96 - crouchDrop + Math.sin(this.elapsed * 2.4 + bot.walkPhase) * 0.012;
      }
    }
  }

  private botFire(bot: BotEntity, targetPos: THREE.Vector3, targetBot: BotEntity | null, targetIsPlayer: boolean, dist: number) {
    const bSpec = WEAPONS[bot.weaponId] ?? WEAPONS.ak74;
    bot.fireCooldown = Math.max(0.11, 1 / Math.max(2, bSpec.fireRate) * 1.65);
    bot.muzzleFlashTimer = 0.06;
    bot.gunRecoil = 0.065;
    bot.rig.muzzleFlash.material.rotation = Math.random() * Math.PI * 2;
    bot.rig.muzzlePoint.getWorldPosition(_vecB);
    _vecC.set(
      targetPos.x + (Math.random() - 0.5) * 1.45,
      targetPos.y + (targetIsPlayer ? 1.35 : 1.15) + (Math.random() - 0.5) * 0.9,
      targetPos.z + (Math.random() - 0.5) * 1.45
    );
    this.spawnTracer(_vecB, _vecC, bot.team === 'alpha' ? 0x8ad0ff : 0xff9b70);
    const pd = bot.pos.distanceTo(this.playerPos);
    if (pd < 55) soundEngine.playShot(bSpec.audio, Math.max(0.08, 1 - pd / 55) * 0.48);

    const crouchBonus = bot.crouchBlend > 0.5 ? 0.08 : 0;
    const hitChance = THREE.MathUtils.clamp(0.44 + crouchBonus - dist * 0.008, 0.08, 0.46);
    if (Math.random() < hitChance) {
      const dmg = Math.round(8 + Math.random() * 7);
      if (targetIsPlayer) this.damagePlayer(dmg, bot.pos, bot.name, bot.team);
      else if (targetBot) this.damageBot(targetBot, dmg, bot.name, bot.team, bSpec.shortName, Math.random() < 0.14);
    }
  }

  private hasLineOfSight(origin: THREE.Vector3, tx: number, ty: number, tz: number): boolean {
    if (!this.collider) return false;
    // Smoke clouds block bot line of sight!
    for (const c of this.clouds) {
      if (c.kind !== 'smoke') continue;
      const sx = tx - origin.x, sy = ty - origin.y, sz = tz - origin.z;
      const segLenSq = sx * sx + sy * sy + sz * sz;
      if (segLenSq < 0.01) continue;
      const t = Math.max(0, Math.min(1, ((c.pos.x - origin.x) * sx + (c.pos.y - origin.y) * sy + (c.pos.z - origin.z) * sz) / segLenSq));
      const dx = origin.x + sx * t - c.pos.x;
      const dy = origin.y + sy * t - c.pos.y;
      const dz = origin.z + sz * t - c.pos.z;
      if (dx * dx + dy * dy + dz * dz < (c.radius * 0.78) ** 2) return false;
    }
    _vecB.set(tx - origin.x, ty - origin.y, tz - origin.z);
    const dist = _vecB.length();
    if (dist < 0.2) return true;
    _vecB.divideScalar(dist);
    return this.collider.raycast(origin, _vecB, dist - 0.35) === null;
  }

  private updateThrowables(dt: number) {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const gr = this.grenades[i];
      gr.fuse -= dt;
      gr.vel.y -= 19.5 * dt;
      gr.pos.addScaledVector(gr.vel, dt);
      gr.mesh.rotation.x += dt * 8;
      gr.mesh.rotation.z += dt * 5;

      if (this.collider) {
        const hitWall = this.collider.resolveWalls(gr.pos, 0.14, 0.22, 0.12);
        if (hitWall) {
          gr.vel.x *= -0.45;
          gr.vel.z *= -0.45;
          soundEngine.playGrenadeBounce(Math.min(0.28, gr.vel.length() * 0.02));
        }
        const fy = this.collider.getFloorHeight(gr.pos.x, gr.pos.z, gr.pos.y + 0.45, 0.8);
        if (fy !== null && gr.pos.y < fy + 0.11) {
          gr.pos.y = fy + 0.11;
          if (gr.vel.y < -1.8) {
            gr.vel.y *= -0.42;
            gr.vel.x *= 0.68;
            gr.vel.z *= 0.68;
            soundEngine.playGrenadeBounce(Math.min(0.26, Math.abs(gr.vel.y) * 0.03));
          } else {
            gr.vel.y = 0;
            gr.vel.x *= 0.84;
            gr.vel.z *= 0.84;
          }
        }
      }
      gr.mesh.position.copy(gr.pos);

      if (gr.fuse <= 0) {
        this.scene.remove(gr.mesh);
        (gr.mesh.material as THREE.Material).dispose();
        this.detonateGrenade(gr);
        this.grenades.splice(i, 1);
      }
    }

    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.scene.remove(c.group);
        c.group.traverse((child) => {
          if (child instanceof THREE.Mesh) (child.material as THREE.Material).dispose();
        });
        this.clouds.splice(i, 1);
        continue;
      }
      const fade = Math.min(1, c.life / 1.8);
      c.group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mat = child.material as THREE.MeshBasicMaterial;
          mat.opacity = (c.kind === 'smoke' ? 0.62 : 0.34) * fade;
        }
      });
      if (c.kind === 'gas') {
        if (this.playerAlive && this.playerPos.distanceTo(c.pos) < c.radius) {
          this.gasAlpha = Math.max(this.gasAlpha, 0.52);
        }
        c.tickAccum += dt;
        if (c.tickAccum >= 0.5) {
          c.tickAccum = 0;
          for (const bot of this.bots) {
            if (!bot.alive || bot.team === c.ownerTeam) continue;
            if (bot.pos.distanceTo(c.pos) < c.radius) {
              const killed = this.damageBot(bot, 14, c.ownerName, c.ownerTeam, c.weaponName, false);
              if (c.ownerName === 'YOU') {
                this.hitmarkerType = killed ? 'kill' : 'hit';
                soundEngine.playHitmarker(killed ? 'kill' : 'hit');
                this.hitmarkerTimer = 0.2;
              }
            }
          }
        }
      }
    }
  }

  private detonateGrenade(gr: ThrownGrenade) {
    const pDist = gr.pos.distanceTo(this.playerPos);
    if (gr.kind === 'smoke' || gr.kind === 'gas') {
      soundEngine.playGasHiss();
      const group = new THREE.Group();
      group.position.copy(gr.pos);
      const count = 9;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const r = i === 0 ? 0 : 1.6 + Math.random() * 1.4;
        const mat = new THREE.MeshBasicMaterial({
          color: gr.kind === 'gas' ? 0x84cc16 : 0xcbd5e1,
          transparent: true,
          opacity: gr.kind === 'gas' ? 0.34 : 0.62,
          depthWrite: false,
        });
        const puff = new THREE.Mesh(this.cloudPuffGeo, mat);
        puff.position.set(Math.cos(ang) * r, 0.7 + Math.random() * 1.1, Math.sin(ang) * r);
        puff.scale.setScalar(1.1 + Math.random() * 0.7);
        group.add(puff);
      }
      this.scene.add(group);
      this.clouds.push({
        group,
        pos: gr.pos.clone(),
        radius: gr.radius,
        life: gr.kind === 'gas' ? 8.5 : 10.5,
        maxLife: gr.kind === 'gas' ? 8.5 : 10.5,
        kind: gr.kind,
        tickAccum: 0,
        ownerTeam: gr.ownerTeam,
        ownerName: gr.ownerName,
        weaponName: gr.weaponName,
      });
      return;
    }

    if (gr.kind === 'flash') {
      let playerBlind = 0;
      if (pDist < gr.radius) {
        const toFlash = _vecA.copy(gr.pos).sub(this.camera.position).normalize();
        const look = _vecB.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
        const dot = Math.max(0, look.dot(toFlash));
        playerBlind = (1 - pDist / gr.radius) * (0.25 + dot * 0.85);
        this.flashAlpha = Math.max(this.flashAlpha, Math.min(1, playerBlind * 1.25));
      }
      soundEngine.playFlashbang(playerBlind);
      for (const bot of this.bots) {
        if (!bot.alive || bot.team === gr.ownerTeam) continue;
        const d = bot.pos.distanceTo(gr.pos);
        if (d < gr.radius) {
          bot.blindTimer = Math.max(bot.blindTimer, 3.2 * (1 - d / gr.radius));
          bot.state = 'blinded';
        }
      }
      return;
    }

    soundEngine.playExplosion(Math.max(0.15, 1 - pDist / 65));
    this.screenShake = Math.min(1, this.screenShake + Math.max(0, 1 - pDist / 26) * 0.9);
    this.spawnBurst(gr.pos, this.sparkMat, 22, 10.5);
    this.spawnBurst(gr.pos, this.dustPuffMat, 16, 6.2);

    let killedAny = false;
    let hitAny = false;
    for (const bot of this.bots) {
      if (!bot.alive || bot.team === gr.ownerTeam) continue;
      const d = bot.pos.distanceTo(gr.pos);
      if (d < gr.radius) {
        hitAny = true;
        const dmg = Math.round(gr.damage * (1 - d / gr.radius));
        if (this.damageBot(bot, Math.max(12, dmg), gr.ownerName, gr.ownerTeam, gr.weaponName, false)) killedAny = true;
      }
    }
    if (hitAny && gr.ownerName === 'YOU') {
      this.hitmarkerType = killedAny ? 'kill' : 'hit';
      soundEngine.playHitmarker(killedAny ? 'kill' : 'hit');
      this.hitmarkerTimer = 0.28;
    }
  }

  private intersectSphere(orig: THREE.Vector3, dir: THREE.Vector3, cx: number, cy: number, cz: number, r: number): number | null {
    const ocx = orig.x - cx, ocy = orig.y - cy, ocz = orig.z - cz;
    const b = ocx * dir.x + ocy * dir.y + ocz * dir.z;
    const c = ocx * ocx + ocy * ocy + ocz * ocz - r * r;
    const disc = b * b - c;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    return t > 0.05 ? t : null;
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, color: number) {
    const dir = _vecC.subVectors(end, start);
    const len = dir.length();
    if (len < 0.4) return;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.tracerGeo, mat);
    mesh.position.copy(start).addScaledVector(dir, 0.5);
    mesh.lookAt(end);
    mesh.scale.set(1, 1, Math.min(len, 65));
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.085, maxLife: 0.085 });
  }

  private spawnSmokeWisp(origin: THREE.Vector3, forward: THREE.Vector3) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd9d2c7,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.smokeGeo, mat);
    mesh.position.copy(origin).addScaledVector(forward, 0.25);
    mesh.scale.setScalar(0.55 + Math.random() * 0.35);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vel: new THREE.Vector3(forward.x * 1.6 + (Math.random() - 0.5) * 0.5, 0.75 + Math.random() * 0.55, forward.z * 1.6 + (Math.random() - 0.5) * 0.5),
      life: 0.52,
      maxLife: 0.52,
      gravity: -0.6,
      isSmoke: true,
    });
  }

  private spawnDecal(point: THREE.Vector3, normal: THREE.Vector3) {
    const mesh = new THREE.Mesh(this.decalGeo, this.decalMat);
    mesh.position.copy(point).addScaledVector(normal, 0.025);
    _quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    mesh.quaternion.copy(_quat);
    mesh.rotateZ(Math.random() * Math.PI * 2);
    this.scene.add(mesh);
    this.decals.push(mesh);
    if (this.decals.length > 64) this.scene.remove(this.decals.shift()!);
  }

  private spawnBurst(point: THREE.Vector3, mat: THREE.Material, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(point);
      mesh.scale.setScalar(0.6 + Math.random() * 0.9);
      this.scene.add(mesh);
      const maxLife = 0.24 + Math.random() * 0.2;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.8 + 0.8, (Math.random() - 0.5) * speed),
        life: maxLife,
        maxLife,
        gravity: 11.5,
      });
    }
  }

  private updateVfx(dt: number) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        (t.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        const ratio = t.life / t.maxLife;
        (t.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.92;
        t.mesh.scale.x = ratio * 0.9 + 0.2;
        t.mesh.scale.y = ratio * 0.9 + 0.2;
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (p.isSmoke) (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      } else {
        p.vel.y -= p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        if (p.isSmoke) {
          const r = p.life / p.maxLife;
          p.mesh.scale.multiplyScalar(1 + dt * 2.1);
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = r * 0.28;
        } else {
          p.mesh.scale.multiplyScalar(0.92);
        }
      }
    }
    // Update ejecting spinning brass shell casings
    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.weaponScene.remove(c.mesh);
        this.casings.splice(i, 1);
      } else {
        c.vel.y -= 9.8 * dt;
        c.mesh.position.addScaledVector(c.vel, dt);
        c.mesh.rotation.x += c.rotVel.x * dt;
        c.mesh.rotation.y += c.rotVel.y * dt;
        c.mesh.rotation.z += c.rotVel.z * dt;
      }
    }
  }

  private dampAngle(current: number, target: number, lambda: number, dt: number): number {
    let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * (1 - Math.exp(-lambda * dt));
  }

  private getZoneLabel(): string {
    const z = this.playerPos.z;
    const x = this.playerPos.x;
    if (z > 42) return 'SOUTH DOCK';
    if (z < -26) return 'NORTH WAREHOUSE';
    if (x < -12) return 'WEST CONTAINERS';
    if (x > 14) return 'EAST QUAY';
    return 'MID YARD';
  }

  private emitHud() {
    if (this.disposed) return;
    const spec = WEAPONS[this.currentWeapon];
    const ws = this.getWeaponState(this.currentWeapon);
    const now = performance.now();
    this.killFeed = this.killFeed.filter((k) => now - k.timestamp < 7000);

    const scoreboard: ScoreRow[] = [
      {
        id: 'player',
        name: 'YOU',
        team: 'alpha' as Team,
        kills: this.playerKills,
        deaths: this.playerDeaths,
        isPlayer: true,
        alive: this.playerAlive,
      },
      ...this.bots.map((b) => ({
        id: b.id,
        name: b.name,
        team: b.team,
        kills: b.kills,
        deaths: b.deaths,
        isPlayer: false,
        alive: b.alive,
      })),
    ].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);

    const radarBlips: RadarBlip[] = [];
    if (this.playerAlive) {
      radarBlips.push({ x: this.playerPos.x, z: this.playerPos.z, yaw: this.playerYaw, team: 'alpha', isPlayer: true, firing: this.muzzleFlashTimer > 0 });
    }
    for (const b of this.bots) {
      if (!b.alive) continue;
      if (b.team === 'alpha' || b.muzzleFlashTimer > 0 || b.pos.distanceTo(this.playerPos) < 30) {
        radarBlips.push({ x: b.pos.x, z: b.pos.z, yaw: b.yaw, team: b.team, isPlayer: false, firing: b.muzzleFlashTimer > 0 });
      }
    }

    const crosshairGap = Math.round(Math.max(4, Math.min(44, this.computeCurrentSpread() * 540)));
    const lethalWs = this.getWeaponState(this.loadout.lethal);
    const tacWs = this.getWeaponState(this.loadout.tactical);
    const slotCounts: Record<WeaponSlot, number> = {
      1: this.getWeaponState(this.loadout.primary).ammo,
      2: this.getWeaponState(this.loadout.secondary).ammo,
      3: 1,
      4: lethalWs.ammo + lethalWs.reserve,
      5: tacWs.ammo + tacWs.reserve,
    };

    this.onHudUpdate({
      phase: this.phase,
      loadProgress: this.loadProgress,
      loadStatus: this.loadStatus,
      mode: this.mode,
      graphics: this.graphics,
      hp: this.hp,
      maxHp: 100,
      ap: this.ap,
      maxAp: 50,
      alive: this.playerAlive,
      respawnTimer: Math.max(0, this.playerRespawnTimer),
      weaponId: this.currentWeapon,
      activeSlot: this.activeSlot,
      loadout: { ...this.loadout },
      slotCounts,
      ammo: ws.ammo,
      reserve: ws.reserve,
      reloading: this.reloadTimer > 0,
      reloadProgress: this.reloadTimer > 0 && spec.reloadTime > 0 ? 1 - this.reloadTimer / spec.reloadTime : 0,
      scoped: this.scopeStage > 0,
      scopeStage: this.scopeStage,
      crouched: this.crouched || Boolean(this.keys['ControlLeft'] || this.keys['ControlRight']),
      walking: Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']),
      sprinting: this.sprinting,
      airborne: !this.grounded,
      crosshairGap,
      hitmarkerType: this.hitmarkerType,
      damageFlash: this.damageFlash,
      damageAngle: this.damageAngle,
      flashAlpha: this.flashAlpha,
      gasAlpha: this.gasAlpha,
      alphaScore: this.alphaScore,
      bravoScore: this.bravoScore,
      scoreLimit: SCORE_LIMIT,
      timeRemaining: this.timeRemaining,
      winner: this.winner,
      killFeed: [...this.killFeed],
      scoreboard,
      radarBlips,
      radarMapUrl: this.radarMapUrl,
      radarBounds: this.radarBounds,
      speedKmh: Math.round(Math.hypot(this.playerVel.x, this.playerVel.z) * 3.6),
      sensitivity: this.sensitivity,
      pointerLocked: this.pointerLocked,
      lastError: this.lastError,
      zoneLabel: this.getZoneLabel(),
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    window.removeEventListener('mousemove', this.mouseMoveHandler);
    window.removeEventListener('mousedown', this.mouseDownHandler);
    window.removeEventListener('mouseup', this.mouseUpHandler);
    window.removeEventListener('wheel', this.wheelHandler);
    window.removeEventListener('contextmenu', this.contextMenuHandler);
    document.removeEventListener('pointerlockchange', this.pointerLockHandler);
    window.removeEventListener('resize', this.resizeHandler);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
