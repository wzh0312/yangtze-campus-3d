import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Coordinate note: Blender Z-up (x, y, z) -> Three.js Y-up (x, z, -y)
const east = new URLSearchParams(location.search).get('campus') === 'east';
const { LANDMARKS, PORTRAIT, labels, model, anchors } = east ? await import('./east.js') : await import('./courtyard.js');
const heading = east ? '长江大学 · 东校区' : '庭院校园';
document.title = heading + ' · 三维漫游';
document.querySelector('.brand-title').textContent = heading;
document.querySelector('.loading-title').textContent = heading;
document.querySelector('.brand-sub').textContent = east ? '非官方模型 · 本地资源' : '原创示例 · 三维漫游';
for (const [view, label] of Object.entries(labels)) {
  const b = document.createElement('button');
  b.dataset.view = view;
  b.textContent = label;
  b.classList.toggle('active', view === 'overview');
  document.querySelector('#landmark-bar').append(b);
}

function framing(key) {
  const portrait = window.innerWidth / window.innerHeight < 0.82;
  return portrait && PORTRAIT[key] ? { ...LANDMARKS[key], ...PORTRAIT[key] } : LANDMARKS[key];
}

const cameraFov = () => THREE.MathUtils.clamp(48 + (0.92 - window.innerWidth / window.innerHeight) * 36, 48, 66);

const TIME_PRESETS = {
  morning: {
    sunPos: [700, 340, -420],
    sunColor: 0xffe0b0,
    sunInt: 2.55,
    hemiSky: 0x9ec9f5,
    hemiGround: 0x566449,
    hemiInt: 1.05,
    fillInt: 0.50,
    skyTop: 0x326aa8,
    skyHorizon: 0xdbe6ef,
    fogColor: 0xdbe6ef,
    emissive: 0.0,
    exposure: 1.04,
  },
  noon: {
    sunPos: [280, 820, 360],
    sunColor: 0xfffaf0,
    sunInt: 2.45,
    hemiSky: 0xcde4ff,
    hemiGround: 0x6f7c60,
    hemiInt: 1.48,
    fillInt: 0.78,
    skyTop: 0x3574b8,
    skyHorizon: 0xcbe0f2,
    fogColor: 0xcbe0f2,
    emissive: 0.0,
    exposure: 1.02,
  },
  golden: {
    sunPos: [-780, 350, 520],
    sunColor: 0xffd59c,
    sunInt: 2.5,
    hemiSky: 0xb2cbe8,
    hemiGround: 0x73634e,
    hemiInt: 1.38,
    fillInt: 0.78,
    skyTop: 0x446b9e,
    skyHorizon: 0xe3d6c4,
    fogColor: 0xe3d6c4,
    emissive: 0.15,
    exposure: 1.06,
  },
  dusk: {
    sunPos: [-920, 145, -240],
    sunColor: 0xff9459,
    sunInt: 1.6,
    hemiSky: 0x6480b0,
    hemiGround: 0x383e4a,
    hemiInt: 1.05,
    fillInt: 0.55,
    skyTop: 0x1b2b4a,
    skyHorizon: 0x5c637d,
    fogColor: 0x5c637d,
    emissive: 2.4,
    exposure: 1.12,
  },
};

const isTouchCapable = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
const isMobile = window.matchMedia('(max-width: 768px)').matches || (isTouchCapable && window.innerWidth <= 1024);

const canvas = document.getElementById('scene-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile || window.devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = TIME_PRESETS.golden.exposure;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const fog = new THREE.FogExp2(TIME_PRESETS.golden.fogColor, 0.00052);
scene.fog = fog;

const camera = new THREE.PerspectiveCamera(cameraFov(), window.innerWidth / window.innerHeight, 1.5, 11000);
camera.position.set(...framing("overview").pos);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxDistance = 2400;
controls.minDistance = 4;
controls.maxPolarAngle = Math.PI * 0.492;
controls.rotateSpeed = isMobile ? 0.75 : 1.0;
controls.panSpeed = isMobile ? 0.85 : 1.0;
controls.zoomSpeed = isMobile ? 0.9 : 1.0;
controls.target.set(...framing("overview").target);
controls.update();

// Lighting (balanced sun + bright sky hemi + cool non-shadow fill so north facades stay crisp!)
const hemiLight = new THREE.HemisphereLight(0xb2cbe8, 0x73634e, 1.38);
scene.add(hemiLight);

const fillLight = new THREE.DirectionalLight(0xc2dcfa, 0.78);
fillLight.position.set(620, 340, -580);
fillLight.castShadow = false;
scene.add(fillLight);

const sunLight = new THREE.DirectionalLight(0xffd59c, 2.5);
sunLight.position.set(...TIME_PRESETS.golden.sunPos);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
sunLight.shadow.camera.near = 250;
sunLight.shadow.camera.far = 2100;
const dShadow = 600;
sunLight.shadow.camera.left = -dShadow;
sunLight.shadow.camera.right = dShadow;
sunLight.shadow.camera.top = dShadow;
sunLight.shadow.camera.bottom = -dShadow;
sunLight.shadow.bias = -0.0010;
sunLight.shadow.normalBias = 0.14;
scene.add(sunLight);

// Smooth procedural sky dome matching fog seamlessly
const skyUniforms = {
  uTopColor: { value: new THREE.Color(TIME_PRESETS.golden.skyTop) },
  uHorizonColor: { value: new THREE.Color(TIME_PRESETS.golden.skyHorizon) },
  uSunDir: { value: new THREE.Vector3(...TIME_PRESETS.golden.sunPos).normalize() },
  uSunColor: { value: new THREE.Color(TIME_PRESETS.golden.sunColor) },
};
const skyGeo = new THREE.SphereGeometry(9500, 32, 20);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: skyUniforms,
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uTopColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    varying vec3 vWorldPos;
    void main() {
      vec3 dir = normalize(vWorldPos);
      float h = clamp(dir.y, 0.0, 1.0);
      vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.52));
      float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
      col += uSunColor * pow(sunAmt, 36.0) * 0.38;
      col += vec3(1.0, 0.96, 0.88) * smoothstep(0.9985, 0.9996, sunAmt) * 0.9;
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

// Dynamic PMREM sky environment rebuilt per time preset so windows/metal reflect dusk/morning accurately!
let currentEnvTex = null;
function rebuildEnvMap(preset) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(preset.skyHorizon);
  envScene.add(new THREE.Mesh(
    new THREE.SphereGeometry(50, 16, 12),
    new THREE.MeshBasicMaterial({ color: preset.skyTop, side: THREE.BackSide })
  ));
  const envGround = new THREE.Mesh(
    new THREE.CircleGeometry(48, 16),
    new THREE.MeshBasicMaterial({ color: preset.hemiGround })
  );
  envGround.rotation.x = -Math.PI / 2;
  envGround.position.y = -4;
  envScene.add(envGround);
  const envSun = new THREE.Mesh(
    new THREE.SphereGeometry(6, 12, 8),
    new THREE.MeshBasicMaterial({ color: preset.sunColor })
  );
  envSun.position.set(...preset.sunPos).normalize().multiplyScalar(28);
  envScene.add(envSun);
  const nextTex = pmrem.fromScene(envScene, 0.04).texture;
  if (currentEnvTex) currentEnvTex.dispose();
  currentEnvTex = nextTex;
  scene.environment = nextTex;
  pmrem.dispose();
}
rebuildEnvMap(TIME_PRESETS.golden);

// Endless subtle procedural plain surrounding the model
function makeMeadowCanvasTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#47593c';
  ctx.fillRect(0, 0, 256, 256);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 8 + rand() * 26;
    const g = Math.floor(82 + rand() * 22);
    ctx.fillStyle = `rgba(${Math.floor(g * 0.78)}, ${g}, ${Math.floor(g * 0.62)}, 0.14)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 90);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const horizonPlain = new THREE.Mesh(
  new THREE.PlaneGeometry(14000, 14000),
  new THREE.MeshStandardMaterial({ map: makeMeadowCanvasTex(), roughness: 0.96, metalness: 0.0 })
);
horizonPlain.rotation.x = -Math.PI / 2;
horizonPlain.position.y = -0.22;
horizonPlain.receiveShadow = true;
scene.add(horizonPlain);

// Grass follows the top triangles of the surveyed pasture. The road, dry plot
// and exposed-soil areas are physically outside that mesh in the exported GLB.
function pastureTriangles(root) {
  const field = root.getObjectByName('FIELD_South_Pasture');
  if (!field) return { triangles: [], area: 0 };
  field.updateWorldMatrix(true, true);
  const triangles = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const tri = new THREE.Triangle(a, b, c);
  const normal = new THREE.Vector3();
  let area = 0;
  field.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const { index, attributes: { position } } = mesh.geometry;
    const count = index ? index.count : position.count;
    const vert = (out, i) => out.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
    for (let i = 0; i < count; i += 3) {
      vert(a, i);
      vert(b, i + 1);
      vert(c, i + 2);
      if (tri.getNormal(normal).y < 0.999) continue;
      area += tri.getArea();
      triangles.push({ a: a.clone(), b: b.clone(), c: c.clone(), area });
    }
  });
  if (!triangles.length) throw new Error('南区草地缺少朝上的地面网格');
  return { triangles, area };
}

const grassTime = { value: 0 };
function buildAnimatedGrass(root) {
  // Build a crisp 3-blade splayed tuft BufferGeometry (1 draw call for entire meadow!)
  const positions = [];
  const colors = [];
  const baseCol = new THREE.Color(0x2a4f1b);
  const tipCol = new THREE.Color(0x6ea13a);
  for (let k = 0; k < 3; k++) {
    const ang = (k * Math.PI * 2) / 3 + 0.2;
    const lx = Math.cos(ang);
    const lz = Math.sin(ang);
    const tx = -lz;
    const tz = lx;
    const bw = 0.087;
    const bh = 0.28 + (k % 2) * 0.11;
    const lean = 0.19;
    const x0 = lx * 0.08;
    const z0 = lz * 0.08;
    // Triangle blade (counter-clockwise)
    positions.push(
      x0 - bw * tx, 0, z0 - bw * tz,
      x0 + bw * tx, 0, z0 + bw * tz,
      x0 + lean * lx, bh, z0 + lean * lz
    );
    colors.push(
      baseCol.r, baseCol.g, baseCol.b,
      baseCol.r, baseCol.g, baseCol.b,
      tipCol.r, tipCol.g, tipCol.b
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ipos = instanceMatrix[3].xyz;
        float sway = sin(uTime * 1.65 + ipos.x * 0.06 + ipos.z * 0.05) * 0.12 * (position.y > 0.1 ? 1.0 : 0.0);
        transformed.x += sway;
        transformed.z += sway * 0.55;
      #endif
      `
    );
  };

  const { triangles, area } = pastureTriangles(root);
  const count = Math.round(area * (isMobile ? 0.15 : 0.40));
  if (!count) return;
  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.castShadow = false;
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const cVar = new THREE.Color();
  let idx = 0;
  let s = 202607;
  const rng = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
  inst.name = 'South_Pasture_Grass';
  for (let n = 0; n < count; n++) {
    const sample = area * rng();
    let lo = 0, hi = triangles.length - 1;
    while (lo < hi) {
      const k = (lo + hi) >> 1;
      if (triangles[k].area < sample) lo = k + 1;
      else hi = k;
    }
    const { a, b, c } = triangles[lo];
    const u = Math.sqrt(rng()), v = rng();
    dummy.position.copy(a).multiplyScalar(1 - u).addScaledVector(b, u * (1 - v)).addScaledVector(c, u * v);
    const sc = 0.8 + rng() * 0.7;
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(sc * 1.15, sc * (0.75 + rng() * 0.6), sc * 1.15);
    dummy.updateMatrix();
    inst.setMatrixAt(idx, dummy.matrix);
    cVar.setHSL(0.24 + (rng() - 0.5) * 0.05, 0.48 + rng() * 0.14, 0.42 + rng() * 0.16);
    inst.setColorAt(idx, cVar);
    idx++;
  }
  inst.count = idx;
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  scene.add(inst);
}


// Track glow materials for dusk lighting
const glowMats = [];
const loadingOverlay = document.getElementById('loading-overlay');
const loadingStatus = document.getElementById('loading-status');
const progressFill = document.getElementById('progress-fill');

// Batch repeated GLB prop meshes (trees, lamps, solar racks, AC, shrubs, benches) into InstancedMesh!
function batchRepeatedProps(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  const toRemove = [];
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const nm = obj.name;
    if (!/^(TREE_|LAMP_|SHRUB_|BENCH_|AC_|.*_Solar_|FLOODLIGHT_)/.test(nm)) return;
    const geo = obj.geometry;
    const mat = obj.material;
    const matKey = Array.isArray(mat) ? mat.map((m) => m?.uuid || '').join(',') : (mat?.uuid || '');
    const key = `${geo.uuid}|${matKey}`;
    if (!buckets.has(key)) buckets.set(key, { geo, mat, matrices: [], castShadow: obj.castShadow });
    buckets.get(key).matrices.push(obj.matrixWorld.clone());
    toRemove.push(obj);
  });
  let batchedCount = 0;
  for (const [, info] of buckets) {
    if (info.matrices.length < 4) continue;
    const inst = new THREE.InstancedMesh(info.geo, info.mat, info.matrices.length);
    inst.castShadow = info.castShadow;
    inst.receiveShadow = true;
    info.matrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    scene.add(inst);
    batchedCount += info.matrices.length;
  }
  // Hide original individual meshes only for buckets that were batched (>=4 instances)
  for (const obj of toRemove) {
    const matKey = Array.isArray(obj.material) ? obj.material.map((m) => m?.uuid || '').join(',') : (obj.material?.uuid || '');
    const key = `${obj.geometry.uuid}|${matKey}`;
    const info = buckets.get(key);
    if (info && info.matrices.length >= 4) {
      obj.visible = false;
    }
  }
  console.log(`InstancedMesh batched ${batchedCount} props across ${buckets.size} prototype groups.`);
}

const loader = new GLTFLoader();
loader.load(
  model,
  (gltf) => {
    const root = gltf.scene;
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    root.traverse((obj) => {
      if (obj.isMesh) {
        const nm = obj.name.toLowerCase();
        // Only flat surfaces skip castShadow; bleachers, rockeries, bridges, canopies & gates ALL cast crisp shadows!
        const isFlatGround =
          nm.includes('base_ground') ||
          nm.includes('ground_sat') ||
          nm.includes('yard_') ||
          nm.includes('lawn_') ||
          nm.includes('roads_') ||
          nm.includes('southroad') ||
          nm.includes('agri_') ||
          nm.includes('courts_') ||
          nm.includes('field_south_') ||
          (nm.startsWith('stadium_') && !nm.includes('bleacher'));
        obj.castShadow = !isFlatGround;
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.name && !m.name.includes('Sign_') && !m.name.includes('Goal_Net')) {
            m.side = THREE.FrontSide;
          }
          if (m.map) {
            m.map.anisotropy = maxAniso;
            m.map.wrapS = THREE.RepeatWrapping;
            m.map.wrapT = THREE.RepeatWrapping;
          }
          if (m.normalMap) {
            m.normalMap.anisotropy = maxAniso;
            m.normalMap.wrapS = THREE.RepeatWrapping;
            m.normalMap.wrapT = THREE.RepeatWrapping;
          }
          if (m.name.includes('Lamp_Glow') || m.name.includes('Atrium_Glow')) {
            glowMats.push(m);
          }
          if (m.name.includes('Sculpture_Silver')) {
            m.color.setHex(0xeef2f6);
            m.metalness = 0.72;
            m.roughness = 0.20;
            m.envMapIntensity = 1.65;
          }
          if (m.name.includes('Gate_Gold')) {
            m.color.setHex(0xf2ca52);
            m.metalness = 0.88;
            m.roughness = 0.26;
            m.emissive = new THREE.Color(0x6e4e10);
            m.emissiveIntensity = 0.28;
          }
          if (m.name.includes('Window_Glass') || m.name.includes('Corner_BlueGlass') || m.name.includes('Glass_GreenStair')) {
            m.envMapIntensity = 1.55;
            if (m.name.includes('Corner_BlueGlass')) {
              m.metalness = 0.55;
              m.roughness = 0.14;
              m.color.setHex(0x285a8f);
            }
          }
          if (m.name.includes('Sign_YangtzeRed')) {
            m.emissive = new THREE.Color(0xc21410);
            m.emissiveIntensity = 0.28;
          }
          if (m.name.startsWith('MAT_V15_statue_')) {
            m.emissive.setHex(0x556465);
            m.emissiveIntensity = m.name.endsWith('_face') ? 0.48 : 0.24;
          }
          if (m.name.includes('Bronze_Statue')) {
            m.color.setHex(0x3a4046);
            m.metalness = 0.85;
            m.roughness = 0.34;
            m.envMapIntensity = 1.45;
          }
          if (m.name.includes('Red_Granite')) {
            m.metalness = 0.08;
            m.roughness = 0.16;
            m.envMapIntensity = 1.35;
          }
          if (m.name.includes('Black_Granite')) {
            m.color.setHex(0x16171a);
            m.metalness = 0.12;
            m.roughness = 0.14;
            m.envMapIntensity = 1.55;
          }
        }
      }
    });
    // Only the operator-provided scene knows the location of the real landmarks.
    if (anchors) {
      root.updateMatrixWorld(true);
      for (const [key, name] of Object.entries(anchors)) {
        const landmark = root.getObjectByName(name);
        if (!landmark) {
          loadingStatus.textContent = '模型缺少对应地标，请检查版本';
          console.error('Missing landmark', name);
          return;
        }
        const center = new THREE.Box3().setFromObject(landmark).getCenter(new THREE.Vector3());
        for (const shot of [LANDMARKS[key], PORTRAIT[key]]) {
          if (!shot) continue;
          for (const v of [shot.pos, shot.target, shot.walk]) {
            if (v) { v[0] += center.x; v[2] += center.z; }
          }
        }
      }
      LANDMARKS.overview.walk = [...LANDMARKS.main_front.walk];
    }
    scene.add(root);
    const _initView = new URLSearchParams(window.location.search).get('view');
    if (_initView && Object.hasOwn(labels, _initView)) {
      flyToLandmark(_initView);
      const _lm = framing(_initView);
      window.__flyTo(_lm.pos, _lm.target);
    }
    buildAnimatedGrass(root);
    batchRepeatedProps(root);
    progressFill.style.width = '100%';
    loadingStatus.textContent = '加载完成';
    setTimeout(() => loadingOverlay.classList.add('done'), 260);
    applyTimePreset('golden');
  },
  (xhr) => {
    if (xhr.total > 0) {
      const pct = Math.min(96, Math.round((xhr.loaded / xhr.total) * 100));
      progressFill.style.width = `${pct}%`;
      loadingStatus.textContent = `正在加载校园模型… ${pct}%`;
    }
  },
  (err) => {
    console.error('GLB load failed:', err);
    loadingStatus.textContent = east ? '请放入已获授权的东校区模型，或打开首页浏览示例' : '模型加载失败，请检查模型文件路径';
  }
);

// Time of day switcher
let currentTime = 'golden';
const fogSlider = document.getElementById('fog-slider');
function updateFogDensity() {
  const val = Number(fogSlider.value) / 100;
  fog.density = val * 0.00125;
}
fogSlider.addEventListener('input', updateFogDensity);

function applyTimePreset(key) {
  currentTime = key;
  const p = TIME_PRESETS[key];
  sunLight.position.set(...p.sunPos);
  sunLight.color.setHex(p.sunColor);
  sunLight.intensity = p.sunInt;
  hemiLight.color.setHex(p.hemiSky);
  hemiLight.groundColor.setHex(p.hemiGround);
  hemiLight.intensity = p.hemiInt;
  fillLight.intensity = p.fillInt;
  skyUniforms.uTopColor.value.setHex(p.skyTop);
  skyUniforms.uHorizonColor.value.setHex(p.skyHorizon);
  skyUniforms.uSunDir.value.set(...p.sunPos).normalize();
  skyUniforms.uSunColor.value.setHex(p.sunColor);
  fog.color.setHex(p.fogColor);
  renderer.toneMappingExposure = p.exposure;
  rebuildEnvMap(p);
  for (const m of glowMats) {
    if (!m.emissive) continue;
    m.emissive.setHex(0xffd28a);
    m.emissiveIntensity = p.emissive;
  }
  document.querySelectorAll('#time-switch button').forEach((b) => {
    b.classList.toggle('active', b.dataset.time === key);
  });
}
document.querySelectorAll('#time-switch button').forEach((btn) => {
  btn.addEventListener('click', () => applyTimePreset(btn.dataset.time));
});

// Smooth camera glide + dual mode (Orbit / Walk) + mobile touch controls
let mode = 'orbit';
let currentView = 'overview';
let glide = null;
let walkYaw = Math.PI;
let walkPitch = 0.12;
let walkVelY = 0;
let isWalkDragging = false;
let lookPointerId = null;
let lastMouseX = 0;
let lastMouseY = 0;
let joyPointerId = null;
let joyX = 0;
let joyY = 0;
let mobileSprint = false;
const keys = new Set();

const walkHint = document.getElementById('walk-hint');
const hintLine = document.getElementById('hint-line');
const controlsCard = document.getElementById('controls-card');
const controlsToggle = document.getElementById('controls-toggle');
const mobileWalkPad = document.getElementById('mobile-walk-pad');
const joyBase = document.getElementById('joy-base');
const joyKnob = document.getElementById('joy-knob');
const btnSprint = document.getElementById('btn-sprint');
const btnJump = document.getElementById('btn-jump');

function setControlsOpen(open) {
  controlsCard.classList.toggle('open', open);
  controlsToggle.classList.toggle('open', open);
  controlsToggle.setAttribute('aria-expanded', String(open));
}
controlsToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  setControlsOpen(!controlsCard.classList.contains('open'));
});
canvas.addEventListener('pointerdown', () => {
  if (window.innerWidth <= 768 && controlsCard.classList.contains('open')) {
    setControlsOpen(false);
  }
});

function refreshHints() {
  const touchUi = window.innerWidth <= 768 || isTouchCapable;
  if (mode === 'walk') {
    hintLine.textContent = touchUi
      ? '左下摇杆行走 · 空白处拖动环顾 · 右侧慢跑/跳跃'
      : '按住左键拖动环顾 · WASD 行走 · Shift 慢跑 · 空格小跳 · 切回航拍可鸟瞰';
    walkHint.textContent = touchUi
      ? '步行模式：左下摇杆移动 · 拖动屏幕环顾'
      : '步行模式：按住左键拖动环顾 · WASD 行走 · Shift 慢跑 · 空格小跳';
    mobileWalkPad.classList.toggle('hidden', !touchUi);
    mobileWalkPad.setAttribute('aria-hidden', String(!touchUi));
  } else {
    hintLine.textContent = touchUi
      ? '单指旋转 · 双指缩放/平移 · 左右滑下方切换地标'
      : '左键拖动旋转 · 右键平移 · 滚轮缩放 · WASD 移动 · Q/E 升降 · Shift 加速';
    mobileWalkPad.classList.add('hidden');
    mobileWalkPad.setAttribute('aria-hidden', 'true');
  }
}
refreshHints();

function setMode(newMode) {
  mode = newMode;
  document.querySelectorAll('#mode-switch button').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === newMode);
  });
  controls.enabled = newMode === 'orbit';
  walkHint.classList.toggle('hidden', newMode !== 'walk');
  joyX = 0;
  joyY = 0;
  joyKnob.style.transform = 'translate(0px, 0px)';
  refreshHints();
  if (newMode === 'walk') {
    glide = null;
    const lm = LANDMARKS[currentView] || LANDMARKS.overview;
    camera.position.set(...lm.walk);
    walkYaw = lm.walkYaw;
    walkPitch = lm.walkPitch;
    updateWalkRotation();
    if (window.innerWidth <= 768) setControlsOpen(false);
  } else {
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    controls.target.copy(camera.position).addScaledVector(dir, 140);
    if (controls.target.y < 0) controls.target.y = 8;
    controls.update();
  }
}

document.querySelectorAll('#mode-switch button').forEach((btn) => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});

function updateWalkRotation() {
  const euler = new THREE.Euler(walkPitch, walkYaw, 0, 'YXZ');
  camera.quaternion.setFromEuler(euler);
}

canvas.addEventListener('pointerdown', (e) => {
  glide = null;
  if (mode === 'walk' && (e.pointerType !== 'mouse' || e.button === 0) && lookPointerId === null) {
    lookPointerId = e.pointerId;
    isWalkDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  }
});
window.addEventListener('pointermove', (e) => {
  if (mode === 'walk' && isWalkDragging && e.pointerId === lookPointerId) {
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    const sens = e.pointerType === 'touch' ? 0.0052 : 0.0042;
    walkYaw -= dx * sens;
    walkPitch = Math.max(-1.05, Math.min(1.15, walkPitch - dy * (sens * 0.9)));
    updateWalkRotation();
  }
});
function endLookDrag(e) {
  if (e.pointerId === lookPointerId) {
    isWalkDragging = false;
    lookPointerId = null;
  }
}
window.addEventListener('pointerup', endLookDrag);
window.addEventListener('pointercancel', endLookDrag);

// Virtual joystick for mobile walk mode
function updateJoystick(clientX, clientY) {
  const rect = joyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  joyX = dx / maxR;
  joyY = dy / maxR;
  joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
}
joyBase.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  joyPointerId = e.pointerId;
  joyBase.setPointerCapture?.(e.pointerId);
  updateJoystick(e.clientX, e.clientY);
});
joyBase.addEventListener('pointermove', (e) => {
  if (e.pointerId === joyPointerId) {
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  }
});
function resetJoystick(e) {
  if (e.pointerId === joyPointerId) {
    joyPointerId = null;
    joyX = 0;
    joyY = 0;
    joyKnob.style.transform = 'translate(0px, 0px)';
  }
}
joyBase.addEventListener('pointerup', resetJoystick);
joyBase.addEventListener('pointercancel', resetJoystick);

btnSprint.addEventListener('click', (e) => {
  e.stopPropagation();
  mobileSprint = !mobileSprint;
  btnSprint.classList.toggle('active', mobileSprint);
});
btnJump.addEventListener('click', (e) => {
  e.stopPropagation();
  if (mode === 'walk' && camera.position.y <= 2.15) {
    walkVelY = 7.2;
  }
});

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space' && mode === 'walk') {
    // Space belongs to the walker even when the mode or landmark button still has focus.
    e.preventDefault();
    if (!e.repeat && camera.position.y <= 2.15) walkVelY = 7.2;
  }
  if (e.code === 'Tab') {
    e.preventDefault();
    setMode(mode === 'orbit' ? 'walk' : 'orbit');
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

function flyToLandmark(key) {
  const lm = framing(key);
  if (!lm) return;
  currentView = key;
  document.querySelectorAll('#landmark-bar button').forEach((b) => {
    const active = b.dataset.view === key;
    b.classList.toggle('active', active);
    if (active) b.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  });
  if (mode === 'walk') {
    camera.position.set(...lm.walk);
    walkYaw = lm.walkYaw;
    walkPitch = lm.walkPitch;
    updateWalkRotation();
    return;
  }
  glide = {
    t: 0,
    dur: 1.05,
    p0: camera.position.clone(),
    p1: new THREE.Vector3(...lm.pos),
    t0: controls.target.clone(),
    t1: new THREE.Vector3(...lm.target),
  };
}
document.querySelectorAll('#landmark-bar button').forEach((btn) => {
  btn.addEventListener('click', () => flyToLandmark(btn.dataset.view));
});
// Instant camera helper & ?view= support for automated verification shots
window.__flyTo = (pos, target) => {
  glide = null;
  camera.position.set(pos[0], pos[1], pos[2]);
  controls.target.set(target[0], target[1], target[2]);
  controls.update();
};
// Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.fov = cameraFov();
  camera.updateProjectionMatrix();
  const compact = window.innerWidth <= 768 || (isTouchCapable && window.innerWidth <= 1024);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, compact ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  refreshHints();
});

// Main loop
const hudFps = document.getElementById('hud-fps');
const hudPos = document.getElementById('hud-pos');
const clock = new THREE.Clock();
const fwd = new THREE.Vector3();
const right = new THREE.Vector3();
const moveVec = new THREE.Vector3();
let fpsAcc = 0;
let fpsFrames = 0;
let fpsTimer = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  grassTime.value += dt;

  if (glide) {
    glide.t += dt;
    const u = Math.min(1, glide.t / glide.dur);
    const e = 1 - Math.pow(1 - u, 3);
    camera.position.lerpVectors(glide.p0, glide.p1, e);
    controls.target.lerpVectors(glide.t0, glide.t1, e);
    if (u >= 1) glide = null;
  }

  // Keyboard & touch-joystick flight / walking
  const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || (mode === 'walk' && mobileSprint);
  const spd = mode === 'walk' ? (sprint ? 26 : 12) : (sprint ? 240 : 95);
  camera.getWorldDirection(fwd);
  fwd.y = 0;
  if (fwd.lengthSq() > 0.0001) fwd.normalize();
  right.crossVectors(fwd, THREE.Object3D.DEFAULT_UP).normalize();
  moveVec.set(0, 0, 0);
  if (keys.has('KeyW') || keys.has('ArrowUp')) moveVec.add(fwd);
  if (keys.has('KeyS') || keys.has('ArrowDown')) moveVec.sub(fwd);
  if (keys.has('KeyD') || keys.has('ArrowRight')) moveVec.add(right);
  if (keys.has('KeyA') || keys.has('ArrowLeft')) moveVec.sub(right);
  if (mode === 'walk' && (Math.abs(joyX) > 0.06 || Math.abs(joyY) > 0.06)) {
    moveVec.addScaledVector(fwd, -joyY);
    moveVec.addScaledVector(right, joyX);
  }
  if (moveVec.lengthSq() > 0) {
    glide = null;
    if (moveVec.lengthSq() > 1) moveVec.normalize();
    moveVec.multiplyScalar(spd * dt);
    camera.position.add(moveVec);
    if (mode === 'orbit') controls.target.add(moveVec);
  }

  if (mode === 'orbit') {
    let dy = 0;
    if (keys.has('KeyE')) dy += spd * 0.75 * dt;
    if (keys.has('KeyQ')) dy -= spd * 0.75 * dt;
    if (dy !== 0) {
      glide = null;
      camera.position.y = Math.max(2.5, camera.position.y + dy);
      controls.target.y = Math.max(0.0, controls.target.y + dy);
    }
    controls.update();
  } else {
    walkVelY -= 19.6 * dt;
    camera.position.y += walkVelY * dt;
    if (camera.position.y < 2.1) {
      camera.position.y = 2.1;
      walkVelY = 0;
    }
    // Keep walker loosely inside campus horizon bounds
    camera.position.x = Math.max(-720, Math.min(560, camera.position.x));
    camera.position.z = Math.max(-720, Math.min(620, camera.position.z));
  }

  // Dynamic camera.near (sharp close-ups in walk mode, zero Z-fighting in aerial view)
  const targetNear = mode === 'walk' ? 0.35 : (camera.position.y > 120 ? 2.2 : 1.0);
  if (Math.abs(camera.near - targetNear) > 0.08) {
    camera.near = targetNear;
    camera.updateProjectionMatrix();
  }
  // Keep directional shadow frustum centered near camera target for crisp shadows everywhere!
  const pSun = TIME_PRESETS[currentTime];
  const sDir = new THREE.Vector3(...pSun.sunPos).normalize();
  const focus = mode === 'walk' ? camera.position : controls.target;
  sunLight.position.copy(focus).addScaledVector(sDir, 900);
  sunLight.target.position.copy(focus);
  if (!sunLight.target.parent) scene.add(sunLight.target);
  const viewDistance = camera.position.distanceTo(controls.target);
  const sSpan = mode === 'walk' ? 86 : Math.min(792, Math.max(48, Math.ceil(viewDistance / 28) * 28));
  sunLight.shadow.bias = -Math.min(0.00086, sSpan * 0.00000136);
  sunLight.shadow.normalBias = Math.min(0.20, 0.026 + sSpan * 0.00033);
  if (Math.abs(sunLight.shadow.camera.right - sSpan) > 1) {
    sunLight.shadow.camera.left = -sSpan;
    sunLight.shadow.camera.right = sSpan;
    sunLight.shadow.camera.top = sSpan;
    sunLight.shadow.camera.bottom = -sSpan;
    sunLight.shadow.camera.updateProjectionMatrix();
  }

  renderer.render(scene, camera);

  // Update lightweight HUD every 0.3s
  fpsFrames++;
  fpsAcc += dt;
  fpsTimer += dt;
  if (fpsTimer >= 0.3) {
    const fps = Math.round(fpsFrames / Math.max(0.001, fpsAcc));
    hudFps.textContent = `${fps} FPS`;
    hudPos.textContent = `X ${Math.round(camera.position.x)}  Z ${Math.round(camera.position.z)}`;
    fpsFrames = 0;
    fpsAcc = 0;
    fpsTimer = 0;
  }
}
animate();
