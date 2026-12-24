import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CAMPUS_LOOK, campusLookLighting, finishCampusMaterial, updateCampusShadows } from 'campus-inline/campus-look.js';
import { WALK_EYE_HEIGHT, advanceWalkerJump, canWalk, findWalkSpawn, moveWalker, nearPond, walkGround } from 'campus-inline/walk-nav.js';

import { createStudent } from 'campus-inline/student-avatar.js';
import { createFollowClearance } from 'campus-inline/follow-clearance.js';
import { createVehicleMotion, createCampusVehicles, BIKE_MAX_MPS } from 'campus-inline/campus-vehicles.js';

// Coordinate note: Blender Z-up (x, y, z) -> Three.js Y-up (x, z, -y)
const LANDMARKS = {
  gemflower: {pos:[325,127,-218],target:[268,7,-312],walk:[258,2.1,-320],walkYaw:Math.PI,walkPitch:0.05},
  tree_tunnel_v30: {"pos":[-264,2.05,-449.7],"target":[-351,4.65,-451.2],"walk":[-267,2.1,-449.9],"walkYaw":1.553557,"walkPitch":0.029872},
  qinghua_louver_v30: {"pos":[235,7,-493],"target":[201.8,2,-494],"walk":[220.5,2.1,-490],"walkYaw":1.540685,"walkPitch":-0.149412},
  hall_shops_v30: {"pos":[264.837,4.8,-276.376],"target":[272.871,4.7,-262.503],"walk":[266.837,2.1,-265.641],"walkYaw":-2.616675,"walkPitch":-0.006238},
  v30_qinghua_route: {"pos":[223,2.2,-344],"target":[217.8,2.4,-375],"walk":[220.95,2.1,-342],"walkYaw":0.166195,"walkPitch":0.006363},
  main_zebra_v30: {"pos":[-158,9,-201],"target":[-153,4,-216],"walk":[-153,2.1,-203.4],"walkYaw":-0.321751,"walkPitch":-0.306277},
  main_bollards_v30: {"pos":[-227,6.2,-184.8],"target":[-249,0.45,-185.4],"walk":[-229,2.1,-185],"walkYaw":1.570796,"walkPitch":-0.13},
  central_link_v30: {"pos":[-40,21,41],"target":[-40,7.4,17.5],"walk":[-38.2,2.1,34.5],"walkYaw":0.0,"walkPitch":-0.524628},
  future_hall_gate: {"pos":[282.103,2.58,-279.845],"target":[297.172,3.75,-277.636],"walk":[284.762,2.1,-278.098],"walkYaw":-1.924,"walkPitch":0.1},
  main_podium: {"pos":[-179,2.25,-199],"target":[-150,8.5,-173],"walk":[-151,2.1,-192],"walkYaw":-2.301703,"walkPitch":0.159111},
  main_plaza_detail: {"pos":[-177,13,-181],"target":[-149.5,0,-197],"walk":[-177,2.1,-193],"walkYaw":-1.63,"walkPitch":-0.387899},
  lecture11: {"pos":[-117,5.0,-205.0],"target":[-86,8.0,-169],"walk":[-105,2.1,-188],"walkYaw":-2.12,"walkPitch":0.063064},
  qinghua_inner_three: {"pos":[174.0,2.2,-490.6],"target":[168.0,1.8,-496.5],"walk":[171.25,2.1,-485.7],"walkYaw":0.793801,"walkPitch":-0.047499},
  gate: {
    pos: [-148.0, 14, -608],
    target: [-148.0, 7.5, -526],
    walk: [-148.0, 2.1, -580],
    walkYaw: Math.PI,
    walkPitch: 0.04,
  },
  gate_east1: {
    pos: [371, 18, -509],
    target: [331.1, 4.2, -486.14],
    walk: [345, 2.1, -492.2],
    walkYaw: 1.97,
    walkPitch: 0.10,
  },
  east1_history: {
    pos: [351.2, 3.9, -481.0],
    target: [338.78, 1.45, -476.18],
    walk: [343.8, 2.1, -479.0],
    walkYaw: 2.08,
    walkPitch: 0.02,
  },
  gate_west1: {
    pos: [-546, 20, -470],
    target: [-510.8, 2.6, -443.3],
    walk: [-524, 2.1, -449],
    walkYaw: -Math.PI / 2,
    walkPitch: 0.08,
  },
  gate_west2: {
    pos: [-544, 8.6, -96.5],
    target: [-507.7, 2.0, -93.45],
    walk: [-522, 2.1, -93.4],
    walkYaw: -Math.PI / 2,
    walkPitch: 0.07,
  },
  qinghuage: {
    pos: [242, 53, -452],
    target: [180, 8, -493],
    walk: [198, 2.1, -457],
    walkYaw: 0.635,
    walkPitch: 0.11,
  },
  qinghua_entry: {pos:[149,2.35,-484.6],target:[166.8,2.5,-484.55],walk:[153,2.1,-483.8791],walkYaw:-1.5707963,walkPitch:0.01},
  qinghua_yard: {pos:[168.6,2.85,-488.6],target:[196.9,2.65,-497.1],walk:[170.5,2.1,-485.8],walkYaw:-1.78,walkPitch:0},
  tengfei: {
    pos: [-149.5, 6.2, -514.75],
    target: [-149.0, 4.52, -498.8],
    walk: [-149.0, 2.1, -518],
    walkYaw: Math.PI,
    walkPitch: 0.14,
  },
  pond: {
    pos: [272.7, 4.32, -481.24],
    target: [286.6, 1.95, -461.8],
    walk: [272.11, 2.1, -479.93],
    walkYaw: -2.678,
    walkPitch: -0.05,
  },
  east_street: {
    pos: [225.5, 3.25, -449.51],
    target: [180, 3.8, -453.2],
    walk: [225, 2.1, -451],
    walkYaw: 1.54,
    walkPitch: 0.03,
  },
  east_courts: {
    pos: [158.4, 4.15, -452.1],
    target: [132, 2.8, -453],
    walk: [158.4, 2.1, -452],
    walkYaw: 1.54,
    walkPitch: 0.01,
  },
  future_hall_front: {
    pos: [384, 7.2, -267],
    target: [354, 3.7, -274],
    walk: [368, 2.1, -282],
    walkYaw: 1.9,
    walkPitch: .05,
  },
  science_access: {
    pos: [354, 205, -328],
    target: [302, 2.7, -259],
    walk: [254, 2.1, -258],
    walkYaw: -1.35,
    walkPitch: 0.03,
  },
  future_wall: {
    pos: [267, 12, -475],
    target: [210.5, 1.6, -500],
    walk: [237, 2.1, -499],
    walkYaw: 1.57,
    walkPitch: 0.01,
  },
  future_plaza: {
    pos: [267.2, 6.6, -499.6],
    target: [259, 4.15, -518],
    walk: [264.1, 2.1, -505.2],
    walkYaw: 0.38,
    walkPitch: 0.06,
  },
  main_front: {
    pos: [-151, 28, -286],
    target: [-151, 34, -147],
    walk: [-151, 2.1, -245],
    walkYaw: Math.PI,
    walkPitch: 0.20,
  },
  motto: {
    pos: [-166, 3.1, -195.7],
    target: [-168, 1.8, -204],
    walk: [-168, 2.1, -196],
    walkYaw: 0,
    walkPitch: 0.04,
  },
  geo_corridor: {
    pos: [-301.6, 4.75, -263.35],
    target: [-321.2, 1.62, -265],
    walk: [-311.2, 2.1, -265],
    walkYaw: Math.PI * 0.5,
    walkPitch: 0.02,
  },
  south_road: {
    pos: [-198, 53, -17],
    target: [-172, 3.5, -99],
    walk: [-169, 2.217, -73.025],
    walkYaw: -Math.PI / 2,
    walkPitch: 0.01,
  },
  meadow: {
    pos: [-250, 14, 118],
    target: [-168, 22, -135],
    walk: [-250, 2.1, 88],
    walkYaw: -0.35,
    walkPitch: 0.10,
  },
  humanities: {
    pos: [-345, 28, -12],
    target: [-334, 20, -164],
    walk: [-334, 2.1, -91],
    walkYaw: 0.0,
    walkPitch: 0.16,
  },
  stadium: {
    pos: [174, 82, -173],
    target: [56, 4, -277],
    walk: [122, 2.1, -220],
    walkYaw: 1.0,
    walkPitch: -0.02,
  },
  sw_stadium: {
    pos: [-367, 57.5, 400],
    target: [-455, 4.1, 314],
    walk: [-422, 2.1, 368],
    walkYaw: 1.15,
    walkPitch: 0.05,
  },
  east_yard: {
    pos: [40.4, 4.6, -175.8],
    target: [34.9, 2.34, -155],
    walk: [37, 2.1, -175],
    walkYaw: Math.PI,
    walkPitch: 0.08,
  },
  overview: {
    pos: [-344, 720, 918],
    target: [-65, 10, 7],
    walk: [-151, 2.1, -245],
    walkYaw: Math.PI,
    walkPitch: 0.20,
  },
  teaching13_entry: {pos:[-436.5,2.6,-264.15],target:[-449,2.8,-265.2],walk:[-437,2.1,-264.15],walkYaw:1.57,walkPitch:0.01},
  teaching13_hall: {pos:[-446.4,2.484,-232.7],target:[-454,2.85,-239.8],walk:[-446.4,2.484,-232.7],walkYaw:0.82,walkPitch:0.02},
  route13_road: {pos:[-416.05,3.15,-270.8],target:[-413,1.85,-226],walk:[-416,2.1,-268.7],walkYaw:3.12,walkPitch:-0.05},
  teaching14_gallery: {pos:[-424,2.75,-309],target:[-382,12.9,-321],walk:[-404.25,2.1,-325.5],walkYaw:-1.57,walkPitch:0.16},
  teaching13: {
    pos: [-410.8, 3.7, -261.7],
    target: [-449, 10.25, -235.5],
    walk: [-436, 2.1, -235.5],
    walkYaw: Math.PI / 2,
    walkPitch: 0.17,
  },
  atrium13: {
    pos: [-478.6, 2.1, -250.1],
    target: [-470.8, 8.89, -261.8],
    walk: [-478.6, 2.1, -250.1],
    walkYaw: -0.588,
    walkPitch: 0.47,
  },
  teaching14: {
    pos: [-422, 23, -283.5],
    target: [-379, 11.7, -324.8],
    walk: [-395, 2.1, -302],
    walkYaw: -0.72,
    walkPitch: 0.26,
  },
  library: {
    pos: [-157.6, 5.75, -388.1],
    target: [-181, 5.33, -386],
    walk: [-163, 2.1, -386],
    walkYaw: Math.PI * 0.5,
    walkPitch: 0.12,
  },
  wengwenbo: {
    pos: [-149.62, 2.28, -364.25],
    target: [-150, 1.78, -369],
    walk: [-150, 2.0, -363.7],
    walkYaw: 0.0,
    walkPitch: 0.05,
  },
  // Extra verification views accessible via ?view=...
  w9_hall: {
    pos: [92, 16, -245],
    target: [110, 9, -392],
    walk: [60, 2.1, -172],
    walkYaw: -0.3,
    walkPitch: 0.08,
  },
  east_gym: {
    pos: [199, 9, -110],
    target: [206.5, 6, -59],
    walk: [196, 2.1, -98],
    walkYaw: Math.PI,
    walkPitch: 0.08,
  },
  gate_east2: {
    pos: [363, 12.5, -97.2],
    target: [326.3, 5.0, -92.85],
    walk: [280, 2.1, -92],
    walkYaw: -Math.PI * 0.5,
    walkPitch: 0.04,
  },
  road_junction: {
    pos: [-132, 14, -420],
    target: [-190, 9, -408],
    walk: [-148, 2.1, -415],
    walkYaw: Math.PI * 0.45,
    walkPitch: 0.06,
  },
  south_dorms: {
    pos: [-290, 44, 185],
    target: [-462, 16, 80],
    walk: [-320, 2.1, 130],
    walkYaw: 0.9,
    walkPitch: 0.12,
  },
  water_towers: {
    pos: [-82, 26, -240],
    target: [-42, 16, -205],
    walk: [-68, 2.1, -225],
    walkYaw: -2.2,
    walkPitch: 0.25,
  },
  south_overview: {
    pos: [-120, 620, 280],
    target: [-95, 0, 145],
    walk: [-151, 2.1, 40],
    walkYaw: 0.0,
    walkPitch: -0.2,
  },
};

// In portrait, give the outer buildings enough horizontal room and bring the
// shopfront and the red tower into the centre of the narrow view.
const PORTRAIT = {
  tree_tunnel_v30: {"pos":[-266,2.15,-450.2],"target":[-355,4.2,-451.7]},
  qinghua_louver_v30: {"pos":[230,6,-493],"target":[201.8,2,-494]},
  hall_shops_v30: {"pos":[264.5,5.9,-279.5],"target":[273.4,4.9,-262.8]},
  v30_qinghua_route: {"pos":[222.6,2.3,-345.5],"target":[221,2.6,-376]},
  main_zebra_v30: {"pos":[-155,9.7,-196],"target":[-153,4.8,-220]},
  main_bollards_v30: {"pos":[-220,9,-190],"target":[-245,0.8,-190]},
  central_link_v30: {"pos":[-40,22,43.6],"target":[-40,7.4,17.5]},
  future_hall_gate: {"pos":[285.083,2.64,-285.074],"target":[292.428,3.8,-275.271]},
  main_podium: {"pos":[-172,2.3,-200],"target":[-151,9,-173]},
  main_plaza_detail: {"pos":[-160,21,-181],"target":[-151,0,-197]},
  lecture11: {"pos":[-106,5.5,-207],"target":[-78,8.0,-169]},
  qinghua_inner_three: {"pos":[175.0,2.3,-491.1],"target":[168.0,1.8,-496.5]},
  gate_east1: { pos: [388, 18, -510], target: [331.1, 4.2, -486.14] },
  gate_east2: { pos: [382, 16, -94], target: [326.3, 4.7, -92.85] },
  gate_west1: { pos: [-566, 25, -472], target: [-510.8, 2.6, -443.3] },
  gate_west2: { pos: [-552, 11, -97.2], target: [-507.7, 2.0, -93.45] },
  east1_history: { pos: [357.4, 4.9, -484.3], target: [338.78, 1.45, -476.18] },
  qinghuage: { pos: [266, 72, -443], target: [180, 9, -494] },
  qinghua_entry: {pos:[145.2,2.4,-484.75],target:[166.8,2.5,-484.55]},
  qinghua_yard: {pos:[168.2,2.7,-488],target:[196.9,2.65,-497.1]},
  south_road: { pos: [-177, 82, 0], target: [-172, 3.5, -96] },
  gemflower: {pos:[315,166,-158],target:[265,7,-315]},
  pond: { pos: [272.7, 4.78, -481.24], target: [291, 2.7, -463.8] },
  overview: { pos: [-125, 1160, 945], target: [-57, 5, 0] },
  gate: { pos: [-148, 15.5, -643], target: [-148, 5.7, -557] },
  east_yard: { pos: [38, 4.9, -178.9], target: [26.5, 2.25, -158.4] },
  teaching13_entry: {pos:[-433,2.48,-265],target:[-449,2.7,-265.2]},
  teaching13_hall: {pos:[-445.7,2.484,-232.15],target:[-454,2.9,-239.8]},
  route13_road: {pos:[-419.5,3.25,-267.8],target:[-413.5,1.74,-229.9]},
  teaching14_gallery: {pos:[-469,3,-312.5],target:[-381.5,12.4,-323.5]},
  teaching13: { pos: [-408, 4.5, -249], target: [-449, 9, -235.5] },
  atrium13: { pos: [-478.6, 2.1, -250.1], target: [-471, 9, -262.4] },
  teaching14: { pos: [-412.5, 18.2, -288], target: [-381, 12, -314] },
  library: { pos: [-157, 6, -386], target: [-181, 5, -386] },
  stadium: { pos: [120, 142, -103], target: [58, 4, -287] },
  sw_stadium: { pos: [-381, 143, 490], target: [-455, 4, 310] },
  future_wall: { pos: [285, 28, -473], target: [210.5, 2, -500] },
  science_access: { pos: [377, 247, -338], target: [302, 3, -259] },
  future_hall_front: { pos: [382.5, 9.6, -269], target: [354, 3.65, -274] },
  humanities: { pos: [-416, 51, 37], target: [-333, 18.7, -155] },
};

function framing(key) {
  const portrait = window.innerWidth / window.innerHeight < 0.82;
  return portrait && PORTRAIT[key] ? { ...LANDMARKS[key], ...PORTRAIT[key] } : LANDMARKS[key];
}

const cameraFov = key => key === 'pond' ? (window.innerWidth < window.innerHeight ? 82 : 59) : key === 'atrium13' ? 79 : THREE.MathUtils.clamp(48 + (0.92 - window.innerWidth / window.innerHeight) * 36, 48, 66);

const TIME_PRESETS = CAMPUS_LOOK.sun;

const WEATHER_PRESETS = {
  // Photo-reference winter daylight: no precipitation or amber cast.
  overcast: {
    photoDaylight: true,
    snowCover: 0,
    flakeOpacity: 0.0,
    bokehRatio: 0.0,
    nearRatio: 0.0,
    farRatio: 0.0,
    fallSpeed: 1.0,
    windX: 0.8,
    windZ: 0.3,
    overcast: 0.94,
    sunMul: 0.20,
    hemiMul: 1.48,
    fillMul: 0.80,
    fogAdd: 0.00010,
    exposureMul: 1.025,
    emissiveMin: 0.0,
    overcastTop: 0xbdc5cb,
    overcastHorizon: 0xe4e8e9,
    snowTint: 0xeef4fb,
    groundTint: 0x9c9d94,
  },
  clear: {
    snowCover: 0,
    flakeOpacity: 0.0,
    bokehRatio: 0.0,
    nearRatio: 0.0,
    farRatio: 0.0,
    fallSpeed: 1.0,
    windX: 0.8,
    windZ: 0.3,
    overcast: 0.0,
    sunMul: 1.0,
    hemiMul: 1.0,
    fillMul: 1.0,
    fogAdd: 0.0,
    exposureMul: 1.0,
    emissiveMin: 0.0,
    overcastTop: 0x6f849c,
    overcastHorizon: 0xd0dbe6,
    snowTint: 0xeef4fb,
    groundTint: 0xffffff,
  },
  light: {
    snowCover: 58,
    flakeOpacity: 0.80,
    bokehRatio: 0.40,
    nearRatio: 0.54,
    farRatio: 0.56,
    fallSpeed: 1.0,
    windX: 2.0,
    windZ: 0.9,
    overcast: 0.42,
    sunMul: 0.64,
    hemiMul: 1.18,
    fillMul: 1.15,
    fogAdd: 0.00020,
    exposureMul: 0.94,
    emissiveMin: 0.85,
    overcastTop: 0x6f849c,
    overcastHorizon: 0xd2dde8,
    snowTint: 0xe8f0f9,
    groundTint: 0xaab7c4,
  },
  heavy: {
    snowCover: 92,
    flakeOpacity: 0.98,
    bokehRatio: 1.0,
    nearRatio: 1.0,
    farRatio: 1.0,
    fallSpeed: 1.95,
    windX: 5.2,
    windZ: 2.4,
    overcast: 0.74,
    sunMul: 0.36,
    hemiMul: 1.32,
    fillMul: 1.28,
    fogAdd: 0.00048,
    exposureMul: 0.88,
    emissiveMin: 1.55,
    overcastTop: 0x5c7084,
    overcastHorizon: 0xc4d0dc,
    snowTint: 0xdfe9f5,
    groundTint: 0xbac6d3,
  },
};

const DEFAULT_TIME = CAMPUS_LOOK.defaultTime;
const DEFAULT_WEATHER = CAMPUS_LOOK.defaultWeather;

const snowUniforms = {
  uSnowCover: { value: WEATHER_PRESETS[DEFAULT_WEATHER].snowCover / 100 },
  uSnowTime: { value: 0 },
  uSnowColor: { value: new THREE.Color(0xe8f0f9) },
  uSnowCamPos: { value: new THREE.Vector3() },
  uSnowSunDir: { value: new THREE.Vector3(...TIME_PRESETS[DEFAULT_TIME].sunPos).normalize() },
  uDuskGlow: { value: 0.0 },
};

const SNOW_NOISE_GLSL = `
  float snowHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float snowNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(snowHash(i), snowHash(i + vec2(1.0, 0.0)), u.x),
      mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
`;

function getSnowConfig(matName) {
  const n = matName || '';
  if (!n) return { strength: 0.75, slopeMin: 0.42, slopeMax: 0.78, mode: 'std' };
  if (
    n.includes('Lamp_Glow') ||
    n.includes('Atrium_Glow') ||
    n.includes('Sign_YangtzeRed') ||
    n.includes('Gate_Gold') ||
    n.includes('blue_sign') ||
    n.includes('statue_face') ||
    n.includes('Goal_Net') ||
    n.includes('Corner_BlueGlass') ||
    n.includes('Glass_GreenStair')
  ) {
    return null;
  }
  if (
    n.includes('Window_Glass') ||
    n.includes('glass_') ||
    n.includes('olive_glass')
  ) {
    return { strength: 0.0, slopeMin: 0.9, slopeMax: 1.0, mode: 'glass' };
  }
  if (n.includes('pond_water')) {
    return { strength: 0.62, slopeMin: 0.4, slopeMax: 0.85, mode: 'water' };
  }
  if (n.includes('skylight')) {
    return { strength: 0.16, slopeMin: 0.35, slopeMax: 0.82, mode: 'skylight' };
  }
  if (n.includes('Sculpture_') || n.includes('Bronze_Statue') || n.includes('statue_')) {
    return { strength: 0.40, slopeMin: 0.60, slopeMax: 0.88, mode: 'std' };
  }
  if (n.includes('Solar_Panel')) {
    return { strength: 0.46, slopeMin: 0.36, slopeMax: 0.74, mode: 'std' };
  }
  if (n.includes('Line_White') || n.includes('Line_Yellow')) {
    return { strength: 0.38, slopeMin: 0.35, slopeMax: 0.72, mode: 'road' };
  }
  if (n.includes('Road_Asphalt')) {
    return { strength: 0.50, slopeMin: 0.35, slopeMax: 0.72, mode: 'road' };
  }
  if (n.includes('Road_Path') || n.includes('rose_paving')) {
    return { strength: 0.68, slopeMin: 0.34, slopeMax: 0.74, mode: 'std' };
  }
  if (n.includes('Track_Red')) {
    return { strength: 0.74, slopeMin: 0.34, slopeMax: 0.72, mode: 'std' };
  }
  if (n.includes('Court_') || n.includes('court_mint')) {
    return { strength: 0.72, slopeMin: 0.34, slopeMax: 0.72, mode: 'std' };
  }
  if (n.includes('Pitch_Turf')) {
    return { strength: 0.84, slopeMin: 0.30, slopeMax: 0.70, mode: 'std' };
  }
  if (n.includes('Foliage_') || n.includes('Shrub_Hedge') || n.includes('hedge_dark') || n.includes('Ivy_Foliage')) {
    return { strength: 0.90, slopeMin: 0.16, slopeMax: 0.72, mode: 'std' };
  }
  if (
    n.includes('Roof_') ||
    n.includes('dorm_roof') ||
    n.includes('roof_rib') ||
    n.includes('Lawn_') ||
    n.includes('lawn_dry') ||
    n.includes('Ground_CampusBase') ||
    n.includes('Agri_Bed') ||
    n.includes('soil_') ||
    n.includes('furrow') ||
    n.includes('field_olive') ||
    n.includes('Wood_Bench') ||
    n.includes('Plaza_') ||
    n.includes('pebble')
  ) {
    return { strength: 0.95, slopeMin: 0.30, slopeMax: 0.72, mode: 'std' };
  }
  if (n.includes('Wall_') || n.includes('redbrick') || n.includes('dorm_brick') || n.includes('brick_shade') || n.includes('rust_plaster')) {
    return { strength: 0.56, slopeMin: 0.60, slopeMax: 0.86, mode: 'std' };
  }
  return { strength: 0.68, slopeMin: 0.46, slopeMax: 0.80, mode: 'std' };
}

function applySnowShader(mat, cfg) {
  if (!mat || !cfg || mat.userData.__snowPatched || !mat.isMeshStandardMaterial) return;
  mat.userData.__snowPatched = true;
  const isWater = cfg.mode === 'water' ? 1.0 : 0.0;
  const isRoad = cfg.mode === 'road' ? 1.0 : 0.0;
  const isGlass = cfg.mode === 'glass' ? 1.0 : (cfg.mode === 'skylight' ? 2.0 : 0.0);
  mat.customProgramCacheKey = () => 'campus-snow-v3';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSnowCover = snowUniforms.uSnowCover;
    shader.uniforms.uSnowTime = snowUniforms.uSnowTime;
    shader.uniforms.uSnowColor = snowUniforms.uSnowColor;
    shader.uniforms.uSnowCamPos = snowUniforms.uSnowCamPos;
    shader.uniforms.uSnowSunDir = snowUniforms.uSnowSunDir;
    shader.uniforms.uDuskGlow = snowUniforms.uDuskGlow;
    shader.uniforms.uSnowStrength = { value: cfg.strength };
    shader.uniforms.uSnowSlopeMin = { value: cfg.slopeMin };
    shader.uniforms.uSnowSlopeMax = { value: cfg.slopeMax };
    shader.uniforms.uSnowIsWater = { value: isWater };
    shader.uniforms.uSnowIsRoad = { value: isRoad };
    shader.uniforms.uSnowIsGlass = { value: isGlass };

    shader.vertexShader =
      'varying vec3 vSnowWorldPos;\nvarying vec3 vSnowWorldNormal;\n' +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `
      #include <worldpos_vertex>
      vec4 snowWp = vec4( transformed, 1.0 );
      #ifdef USE_BATCHING
        snowWp = batchingMatrix * snowWp;
      #endif
      #ifdef USE_INSTANCING
        snowWp = instanceMatrix * snowWp;
      #endif
      vSnowWorldPos = ( modelMatrix * snowWp ).xyz;
      // Use Three's inverse-transpose normal transform (including scaled instances).
      vec3 snowWnWorld = ( vec4( transformedNormal, 0.0 ) * viewMatrix ).xyz;
      vSnowWorldNormal = length( snowWnWorld ) > 0.0001 ? normalize( snowWnWorld ) : vec3( 0.0, 1.0, 0.0 );
      `
    );

    shader.fragmentShader =
      `
      uniform float uSnowCover;
      uniform float uSnowTime;
      uniform vec3 uSnowColor;
      uniform vec3 uSnowCamPos;
      uniform vec3 uSnowSunDir;
      uniform float uDuskGlow;
      uniform float uSnowStrength;
      uniform float uSnowSlopeMin;
      uniform float uSnowSlopeMax;
      uniform float uSnowIsWater;
      uniform float uSnowIsRoad;
      uniform float uSnowIsGlass;
      varying vec3 vSnowWorldPos;
      varying vec3 vSnowWorldNormal;
      ${SNOW_NOISE_GLSL}
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float snowMask = 0.0;
      bool inAtrium13 =
        vSnowWorldPos.x > -481.3 && vSnowWorldPos.x < -462.7 &&
        vSnowWorldPos.z > -267.1 && vSnowWorldPos.z < -248.5 &&
        vSnowWorldPos.y < 19.35;
      if ( uSnowCover > 0.001 && uSnowStrength > 0.001 && !inAtrium13 ) {
        vec2 swp = vSnowWorldPos.xz;
        float nMacro = snowNoise( swp * 0.022 );
        float nMid = snowNoise( swp * 0.11 + vec2( 17.3, -9.1 ) );
        float nFine = snowNoise( swp * 1.45 );
        float snowNoiseVal = nMacro * 0.55 + nMid * 0.30 + nFine * 0.15;
        vec3 swn = length( vSnowWorldNormal ) > 0.0001 ? normalize( vSnowWorldNormal ) : vec3( 0.0, 1.0, 0.0 );
        float slope = smoothstep( uSnowSlopeMin, uSnowSlopeMax, swn.y );
        if ( uSnowIsWater > 0.5 ) {
          vec3 coldPond = diffuseColor.rgb * vec3( 0.62, 0.72, 0.80 );
          diffuseColor.rgb = mix( diffuseColor.rgb, coldPond, clamp( uSnowCover * 0.9, 0.0, 1.0 ) );
          float iceEdge = smoothstep( 0.62 - uSnowCover * 0.28, 0.84 - uSnowCover * 0.18, snowNoiseVal );
          snowMask = iceEdge * smoothstep( 0.25, 0.85, uSnowCover ) * uSnowStrength;
        } else if ( uSnowIsRoad > 0.5 ) {
          float laneTrack = smoothstep( 0.48 - uSnowCover * 0.36, 0.82 - uSnowCover * 0.28, snowNoiseVal );
          float coverAmt = clamp( uSnowCover * uSnowStrength * 1.15, 0.0, 1.0 );
          diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.76, 0.80, 0.86 ), clamp( uSnowCover * 0.45, 0.0, 0.45 ) );
          snowMask = slope * mix( laneTrack, 1.0, smoothstep( 0.75, 1.0, uSnowCover ) * 0.45 ) * coverAmt;
        } else {
          float thresh = mix( 0.78, -0.08, clamp( uSnowCover * uSnowStrength * 1.25, 0.0, 1.0 ) );
          float patchMask = smoothstep( thresh - 0.14, thresh + 0.16, snowNoiseVal );
          snowMask = clamp( slope * patchMask * smoothstep( 0.0, 0.18, uSnowCover ), 0.0, 1.0 );
          snowMask = mix( snowMask, slope * clamp( uSnowStrength * 1.05, 0.0, 0.96 ), smoothstep( 0.82, 1.0, uSnowCover ) * smoothstep( 0.55, 0.95, uSnowStrength ) * 0.55 );
        }
        float distCam = length( vSnowWorldPos - uSnowCamPos );
        float glintCell = snowHash( floor( swp * 7.5 + vSnowWorldPos.y * 4.0 ) );
        float twinkle = smoothstep( 0.985, 1.0, glintCell ) * ( 0.5 + 0.5 * sin( uSnowTime * 2.6 + glintCell * 40.0 ) );
        float glint = twinkle * ( 1.0 - smoothstep( 12.0, 90.0, distCam ) ) * 0.16;
        vec3 snowAlbedo = uSnowColor * ( 0.88 + 0.12 * nMid ) + vec3( glint );
        diffuseColor.rgb = mix( diffuseColor.rgb, snowAlbedo * 0.86, snowMask );
      }
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      if ( uSnowIsGlass > 0.5 && uDuskGlow > 0.01 ) {
        if ( uSnowIsGlass > 1.5 ) {
          totalEmissiveRadiance += vec3( 1.0, 0.78, 0.48 ) * uDuskGlow * 0.42;
        } else {
          vec3 cell = floor( vec3( vSnowWorldPos.x * 0.28, vSnowWorldPos.y * 0.29, vSnowWorldPos.z * 0.28 ) );
          float h1 = snowHash( cell.xz + cell.y * 19.37 );
          float h2 = snowHash( cell.xy * 1.7 + cell.z * 31.13 );
          float lit = smoothstep( 0.69, 0.87, h1 );
          vec3 warmCol = mix( vec3( 1.0, 0.66, 0.31 ), vec3( 1.0, 0.86, 0.59 ), h2 );
          // Soft curtain/interior falloff inside each window bay
          vec2 localY = fract( vec2( vSnowWorldPos.y * 0.29, ( vSnowWorldPos.x + vSnowWorldPos.z ) * 0.28 ) );
          float glowShade = 0.62 + 0.38 * smoothstep( 0.05, 0.48, localY.x );
          totalEmissiveRadiance += warmCol * lit * glowShade * uDuskGlow * ( 0.65 + 0.70 * h2 );
        }
      }
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
      #include <roughnessmap_fragment>
      if ( snowMask > 0.001 ) {
        roughnessFactor = mix( roughnessFactor, 0.86, snowMask );
      }
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      `
      #include <metalnessmap_fragment>
      if ( snowMask > 0.001 ) {
        metalnessFactor = mix( metalnessFactor, 0.0, snowMask );
      }
      `
    );
  };
  mat.needsUpdate = true;
}

// Windows hybrid laptops may report touch hardware even when the active input is a mouse.
const coarsePrimary = window.matchMedia('(pointer: coarse)');
const isTouchCapable = coarsePrimary.matches && navigator.maxTouchPoints > 0;
let touchInputActive = isTouchCapable;
const isMobile = window.matchMedia('(max-width: 768px)').matches || (isTouchCapable && window.innerWidth <= 1024);

const canvas = document.getElementById('scene-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile || window.devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.AgXToneMapping ?? THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = TIME_PRESETS[DEFAULT_TIME].exposure;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const fog = new THREE.FogExp2(TIME_PRESETS[DEFAULT_TIME].fogColor, 0.00052);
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
sunLight.position.set(...TIME_PRESETS[DEFAULT_TIME].sunPos);
sunLight.castShadow = true;
sunLight.shadow.autoUpdate = false;
canvas.addEventListener('webglcontextrestored', () => {
  sunLight.shadow.needsUpdate = true;
});
sunLight.shadow.needsUpdate = true;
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
  uTopColor: { value: new THREE.Color(TIME_PRESETS[DEFAULT_TIME].skyTop) },
  uHorizonColor: { value: new THREE.Color(TIME_PRESETS[DEFAULT_TIME].skyHorizon) },
  uSunDir: { value: new THREE.Vector3(...TIME_PRESETS[DEFAULT_TIME].sunPos).normalize() },
  uSunColor: { value: new THREE.Color(TIME_PRESETS[DEFAULT_TIME].sunColor) },
  uOvercast: { value: WEATHER_PRESETS[DEFAULT_WEATHER].overcast },
  uPhotoClouds: { value: 0.31 },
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
      // Keep this background behind geometry even when the walking camera clips the scene at 4200 m.
      gl_Position.z = gl_Position.w * 0.999999;
    }
  `,
  fragmentShader: `
    uniform vec3 uTopColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform float uOvercast;

    uniform float uPhotoClouds;
    float cloudHash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float cloudNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(cloudHash(i), cloudHash(i+vec2(1.0,0.0)),u.x),
                 mix(cloudHash(i+vec2(0.0,1.0)),cloudHash(i+vec2(1.0,1.0)),u.x),u.y);
    }
    varying vec3 vWorldPos;
    void main() {
      vec3 dir = normalize(vWorldPos);
      float h = clamp(dir.y, 0.0, 1.0);
      vec3 col = mix(uHorizonColor, uTopColor, pow(smoothstep(0.0, 0.59, h), 0.48));
      float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
      float sunVis = 1.0 - smoothstep(0.0, 0.85, uOvercast);
      col += uSunColor * pow(sunAmt, mix(36.0, 10.0, uOvercast)) * mix(0.38, 0.10, uOvercast) * (1.0 - 0.77*uPhotoClouds);
      if (uPhotoClouds > 0.001 && h > 0.001) {
        vec2 p = dir.xz / (0.44 + h);
        float broad = cloudNoise(p * 4.15 + vec2(3.1,8.7));
        float wisps = cloudNoise(p * 10.9 - vec2(4.3,1.2));
        float cloud = smoothstep(0.13,0.84, 0.76*broad + 0.24*wisps);
        col *= 1.0 + uPhotoClouds * smoothstep(0.015,0.27,h) * (0.16*cloud - 0.075);
      }
      col += vec3(1.0, 0.96, 0.88) * smoothstep(0.9985, 0.9996, sunAmt) * 0.9 * sunVis;
      gl_FragColor = vec4(col, 1.0);
      // Match FogExp2 output (sRGB without ACESFilmic darkening) so horizon seam vanishes completely
      #include <colorspace_fragment>
    }
  `,
});
const campusSky = new THREE.Mesh(skyGeo, skyMat);
campusSky.frustumCulled = false;
campusSky.renderOrder = -100;
scene.add(campusSky);

// Dynamic PMREM sky environment rebuilt per time preset so windows/metal reflect dusk/morning accurately!
let currentEnvTarget = null;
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
  if (!preset.softSkyOnly) {
    const envSun = new THREE.Mesh(
      new THREE.SphereGeometry(6, 12, 8),
      new THREE.MeshBasicMaterial({ color: preset.sunColor })
    );
    envSun.position.set(...preset.sunPos).normalize().multiplyScalar(28);
    envScene.add(envSun);
  }
  try {
    const nextTarget = pmrem.fromScene(envScene, 0.04);
    scene.environment = nextTarget.texture;
    currentEnvTarget?.dispose();
    currentEnvTarget = nextTarget;
  } finally {
    envScene.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.geometry.dispose();
      obj.material.dispose();
    });
    pmrem.dispose();
  }
}

// Endless subtle procedural plain surrounding campus satellite tile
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
applySnowShader(horizonPlain.material, { strength: 0.95, slopeMin: 0.30, slopeMax: 0.72, mode: 'std' });
horizonPlain.rotation.x = -Math.PI / 2;
horizonPlain.position.y = -0.22;
horizonPlain.receiveShadow = true;
scene.add(horizonPlain);

// GPU-wrapped two-layer falling snow particles (works seamlessly from walk eye-level to 720m overview)
function makeSnowFlakeTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.45, 'rgba(248,252,255,0.95)');
  g.addColorStop(0.75, 'rgba(225,238,252,0.38)');
  g.addColorStop(1.0, 'rgba(215,232,250,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const snowFlakeTex = makeSnowFlakeTexture();
const snowLayers = [];

function createSnowLayer(kind, maxCount, boxW, boxH, minSize, maxSize, speedBase, opacityScale, altScaleFactor, seedStart) {
  const geo = new THREE.BufferGeometry();
  const offsets = new Float32Array(maxCount * 3);
  const seeds = new Float32Array(maxCount * 3);
  let s = seedStart;
  const rng = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < maxCount; i++) {
    offsets[i * 3] = rng();
    offsets[i * 3 + 1] = rng();
    offsets[i * 3 + 2] = rng();
    seeds[i * 3] = 0.65 + rng() * 0.75; // fall speed variance
    seeds[i * 3 + 1] = rng() * Math.PI * 2; // sway phase
    seeds[i * 3 + 2] = minSize + Math.pow(rng(), 1.35) * (maxSize - minSize); // flake size
  }
  geo.setAttribute('position', new THREE.BufferAttribute(offsets, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

  const uniforms = {
    uTime: snowUniforms.uSnowTime,
    uCamPos: { value: new THREE.Vector3() },
    uCamFwd: { value: new THREE.Vector3(0, 0, -1) },
    uBox: { value: new THREE.Vector3(boxW, boxH, boxW) },
    uWind: { value: new THREE.Vector2(2.0, 0.9) },
    uSpeed: { value: speedBase },
    uOpacity: { value: 0.80 * opacityScale },
    uColor: snowUniforms.uSnowColor,
    uMap: { value: snowFlakeTex },
    uPixelRatio: { value: Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2) },
    uAltScale: { value: 1.0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform vec3 uCamPos;
      uniform vec3 uCamFwd;
      uniform vec3 uBox;
      uniform vec2 uWind;
      uniform float uSpeed;
      uniform float uPixelRatio;
      uniform float uAltScale;
      varying float vAlpha;
      void main() {
        vec3 boxSize = uBox * uAltScale;
        vec3 center = uCamPos + vec3(uCamFwd.x, uCamFwd.y * 0.35, uCamFwd.z) * (boxSize.x * 0.24);
        float t = uTime;
        vec3 p = position * boxSize;
        p.y -= t * uSpeed * aSeed.x * mix(1.0, 1.35, clamp((uAltScale - 1.0) * 0.5, 0.0, 1.0));
        p.x += t * uWind.x * aSeed.x + sin(t * 0.85 * aSeed.x + aSeed.y) * 1.9 * uAltScale;
        p.z += t * uWind.y * aSeed.x + cos(t * 0.72 * aSeed.x + aSeed.y * 1.3) * 1.6 * uAltScale;
        // Wrap smoothly around camera-anchored box
        vec3 rel = mod(p - center + boxSize * 0.5, boxSize) - boxSize * 0.5;
        vec3 wp = center + rel;
        // Avoid snow below ground or inside the glass-covered 13教中庭 atrium
        float groundFade = smoothstep(-0.2, 1.4, wp.y);
        bool inAtrium13 =
          wp.x > -481.3 && wp.x < -462.7 &&
          wp.z > -267.1 && wp.z < -248.5 &&
          wp.y < 19.35;
        bool camInAtrium13 =
          uCamPos.x > -481.3 && uCamPos.x < -462.7 &&
          uCamPos.z > -267.1 && uCamPos.z < -248.5 &&
          uCamPos.y < 19.35;
        float atriumFade = (inAtrium13 || (camInAtrium13 && wp.y < 20.1)) ? 0.0 : 1.0;
        // Smooth edge fade to prevent popping
        vec3 edgeDist = abs(rel) / (boxSize * 0.5);
        float edgeFade = (1.0 - smoothstep(0.72, 1.0, max(edgeDist.x, edgeDist.z))) * (1.0 - smoothstep(0.75, 1.0, edgeDist.y));
        vec4 mvPos = modelViewMatrix * vec4(wp, 1.0);
        float dist = max(1.0, -mvPos.z);
        float nearFade = smoothstep(0.8, 3.2, dist);
        vAlpha = groundFade * atriumFade * edgeFade * nearFade * (0.62 + 0.38 * fract(aSeed.y * 3.17));
        float altBoost = mix(1.0, 1.85, clamp((uAltScale - 1.0) * 0.5, 0.0, 1.0));
        float ptSize = aSeed.z * uPixelRatio * (225.0 / dist) * altBoost;
        gl_PointSize = clamp(ptSize, 2.0, 22.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * vAlpha * uOpacity;
        if (a < 0.02) discard;
        gl_FragColor = vec4(min(uColor * 1.18, vec3(1.0)), a);
      }
    `,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 2;
  pts.name = `SnowLayer_${kind}_${seedStart}`;
  scene.add(pts);
  const layer = { kind, pts, geo, mat, uniforms, maxCount, speedBase, opacityScale, altScaleFactor };
  snowLayers.push(layer);
  return layer;
}

createSnowLayer('bokeh', isMobile ? 200 : 520, 56, 36, 1.15, 2.4, 5.8, 0.52, 0.0085, 733);
createSnowLayer('near', isMobile ? 1100 : 2800, 118, 72, 0.62, 1.55, 4.8, 0.96, 0.008, 1013);
createSnowLayer('far', isMobile ? 1300 : 3400, 380, 165, 1.25, 2.85, 7.4, 0.68, 0.0045, 2029);

// Grass follows the top triangles of the surveyed pasture. The road, dry plot
// and exposed-soil areas are physically outside that mesh in the exported GLB.
function pastureTriangles(root) {
  const field = root.getObjectByName('FIELD_South_Pasture');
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
  mat.customProgramCacheKey = () => 'campus-snow-grass-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassTime;
    shader.uniforms.uSnowCover = snowUniforms.uSnowCover;
    shader.uniforms.uSnowColor = snowUniforms.uSnowColor;
    shader.vertexShader =
      'uniform float uTime;\nvarying float vGrassBladeH;\nvarying vec2 vGrassXZ;\n' +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vGrassBladeH = clamp(position.y / 0.36, 0.0, 1.0);
      #ifdef USE_INSTANCING
        vec3 ipos = instanceMatrix[3].xyz;
        float sway = sin(uTime * 1.65 + ipos.x * 0.06 + ipos.z * 0.05) * 0.12 * (position.y > 0.1 ? 1.0 : 0.0);
        transformed.x += sway;
        transformed.z += sway * 0.55;
        vGrassXZ = ipos.xz;
      #else
        vGrassXZ = transformed.xz;
      #endif
      `
    );
    shader.fragmentShader =
      `
      uniform float uSnowCover;
      uniform vec3 uSnowColor;
      varying float vGrassBladeH;
      varying vec2 vGrassXZ;
      ${SNOW_NOISE_GLSL}
      ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      if (uSnowCover > 0.001) {
        float gn = snowNoise(vGrassXZ * 0.045) * 0.65 + snowNoise(vGrassXZ * 0.22) * 0.35;
        float gMask = smoothstep(mix(0.88, -0.05, uSnowCover * 1.25), mix(1.05, 0.28, uSnowCover * 1.1), gn + vGrassBladeH * 0.32);
        diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor * 0.84, clamp(gMask * smoothstep(0.0, 0.22, uSnowCover), 0.0, 0.94));
      }
      `
    );
  };

  const { triangles, area } = pastureTriangles(root);
  const count = Math.round(area * (isMobile ? 0.15 : 0.40));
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
const glowMats = new Set();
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
    if (!/^(BIKE_|TREE_|LAMP_|SHRUB_|BENCH_|AC_|.*_Solar_|FLOODLIGHT_)/.test(nm)) return;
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

/* V29 BUILDING NUMBERS BEGIN */
const verifiedBuildingNumbers = [["teach9","9教","9号教学楼",["NC_Mid_3","NC_Mid_3_WestHead"]],["teach10","10教","10号教学楼",["NC_West_4","NC_West_4_EastHead"]],["teach11","11教","11号教学楼",["CEN_11Jiao_East"]],["teach12","12教","12号教学楼",["CEN_12Jiao_Main","CEN_12Jiao_Step6","CEN_12Jiao_West4"]],["teach13","13教","13号教学楼",["W_Acad_M","W_Acad_W","W_Acad_N","W_Acad_S","West13_Inner_N","West13_Inner_S"]],["teach14","14教","14号教学楼",["NW_Lab_W_Colonnade","NW_Lab_W","NW_Lab_N","NW_Lab_S","NW_Lab_E"]],["dorm5","清华阁5栋","清华阁学生宿舍5栋",["NE_Top_TanBar"]],["dorm7","清华阁7栋","清华阁学生宿舍7栋",["NC_Top_East2"]]];
const buildingOccluderIDs = ["CEN_11Jiao_East","CEN_12Jiao_Main","CEN_12Jiao_Step6","CEN_12Jiao_West4","CEN_EastYard_East","CEN_EastYard_Neighbor","CEN_EastYard_South","CEN_EastYard_West","CEN_East_Dorm1","CEN_East_Dorm2","CEN_East_Dorm3","CEN_East_Dorm4","CEN_East_Pavilion","CEN_East_Pavilion_N","CEN_Humanities_Red","CTR_Link_M","CTR_Link_N","CTR_SolN_Bot","CTR_SolN_Spine","CTR_SolN_Top","CTR_SolS_Bot","CTR_SolS_Spine","CTR_SolS_Top","CTR_SolW_Bot","CTR_SolW_Link","CTR_SolW_Spine","CTR_SolW_Top","E_18B_West","E_Court1_E","E_Court1_Inner","E_Court1_N","E_Court1_S","E_Court1_W","E_Court2_N","E_Court2_NorthRow","E_Court2_S","E_Gym_Solar","E_Hall_Blue","E_Hall_Blue_EastLeg","E_Lab_Solar","E_Row5_End","E_Row_1","E_Row_2","E_Row_3","E_Row_3_EastWing","E_Row_4","E_Row_5","E_SolSE_Core","E_SolSE_NE","E_SolSE_NW","E_SolSE_SE","E_SolSE_SW","E_TeachH_Core","E_TeachH_N","E_TeachH_S","NC_6_E","NC_8_E","NC_Admin_SE","NC_Gate_WestBar","NC_Gate_WestBar_Podium","NC_Gym_Link","NC_Gym_NW_Link","NC_Gym_SW","NC_Gym_WestAnnex","NC_Gym_WestAnnex_W","NC_Gym_WestBar","NC_Gym_WhiteHall","NC_Mid1_SW","NC_Mid_1","NC_Mid_1_WestHead","NC_Mid_2","NC_Mid_2_EastWing","NC_Mid_2_WestWing","NC_Mid_3","NC_Mid_3_WestHead","NC_North_EastHall","NC_North_EastTop","NC_North_MidHall","NC_Top_East1","NC_Top_East2","NC_Top_TrackN","NC_Top_TrackN_SE","NC_TrackN_Annex","NC_WaterTower_PumpHouse","NC_West_1_East","NC_West_1_N","NC_West_1_S","NC_West_1_SouthBar","NC_West_1_W","NC_West_2","NC_West_3_East","NC_West_3_West","NC_West_4","NC_West_4_EastHead","NC_West_Top","NC_West_Top_S","NC_West_Top_SWAnnex","NE_Angled_MidHall","NE_Angled_Science","NE_Courtyard_E","NE_Courtyard_N","NE_Courtyard_RealNorth","NE_Courtyard_S","NE_Courtyard_W","NE_Dorm3_NorthLong","NE_Dorm3_SouthTwin","NE_Dorm_1","NE_Dorm_2","NE_Dorm_3","NE_EastRes_1","NE_EastRes_2","NE_EastRes_3E","NE_EastRes_4","NE_EastRes_5E","NE_EastRes_5W","NE_EastRes_6","NE_EastRes_7","NE_EastRes_8E","NE_EastRes_8W","NE_EastRes_9N","NE_EastRes_9S","NE_East_Bot","NE_East_Diag","NE_East_L_Bridge","NE_East_L_E","NE_East_L_N","NE_East_L_W","NE_East_Roof_SE","NE_FutureHall_WestSingle","NE_Future_NWAnnex","NE_Future_WestRed","NE_Gate_DiagNorth","NE_Gate_DiagSouth","NE_Hall_SE","NE_Housing_East","NE_Mid_EastBar","NE_Mid_SmallAngled","NE_Mid_WestOfScience1","NE_Mid_WestOfScience2","NE_NorthWall_EastRow","NE_NorthWall_MidS","NE_Pond_NorthPavilion","NE_Science_S","NE_Top_MidBar","NE_Top_NorthBar","NE_Top_TanBar","NE_TrackE_Lower","NE_TrackE_Middle","NE_TrackE_MiddleE","NE_TrackE_NW","NE_TrackN_Connector","NE_TrackN_South_N","NE_TrackN_South_S","NE_TrackN_South_W","NE_Wall_North","NW_Lab_E","NW_Lab_N","NW_Lab_S","NW_Lab_W","NW_Lab_W_Colonnade","SW_Canteen_Hall","SW_Court_Pavilion","SW_Dorm23_E","SW_Dorm23_N","SW_Dorm23_SE","SW_Dorm23_SW","SW_Dorm23_W","SW_Dorm24_E","SW_Dorm24_N","SW_Dorm24_SE","SW_Dorm24_SW","SW_Dorm24_W","SW_FieldSouth_Aux","SW_FieldSouth_Main","SW_Greenhouse_North","SW_SouthAgro_BlueShed","SW_SouthAgro_MainFacility","SW_SouthAgro_MidHall","SW_SouthAgro_NorthYard","W_Acad_M","W_Acad_N","W_Acad_S","W_Acad_W","W_Gate_BlueHouse","West13_Inner_N","West13_Inner_S"];
const numberSwitch = document.getElementById('building-number-toggle');
const numberLayer = document.getElementById('building-number-layer');
const numberWorld = [];
const numberOccluders = [];
const numberHud = [...document.querySelectorAll('.brand-card, #controls-toggle, #controls-card, .landmark-wrap, #walk-hint')];
const numberProjected = new THREE.Vector3();
const numberViewPosition = new THREE.Vector3();
const numberDirection = new THREE.Vector3();
const numberRay = new THREE.Raycaster();
const numberIntersection = new THREE.Vector3();
let showBuildingNumbers = false;
let numberOcclusionCheckedAt = -Infinity;
let numberHudRectangles = [];

function prepareBuildingNumberObjects(root) {
  // Read world-space anchors from the real mesh bounds, not survey serials.
  root.updateMatrixWorld(true);
  const boundsFor = new Map();
  for (const id of buildingOccluderIDs) {
    const obj = root.getObjectByName(id);
    if (!obj || !obj.visible) continue;
    const bounds = new THREE.Box3().setFromObject(obj);
    if (bounds.isEmpty()) continue;
    boundsFor.set(id, {id, obj, bounds});
    numberOccluders.push({id, obj, bounds});
  }
  for (const [key, caption, name, ids] of verifiedBuildingNumbers) {
    // One tag per complex; its nearest wing is picked only in close views.
    const usable = ids.map(id => boundsFor.get(id)).filter(Boolean);
    if (!usable.length) continue;
    const label = document.createElement('span');
    label.className = 'building-number';
    label.textContent = caption;
    label.setAttribute('role', 'listitem');
    label.setAttribute('aria-label', name);
    label.dataset.building = key;
    label.hidden = true;
    numberLayer.append(label);
    const parts = usable.map(({bounds}) => ({bounds, center:bounds.getCenter(new THREE.Vector3())}));
    const main = parts[0];
    numberWorld.push({label, ids:new Set(ids), main, parts, anchor:new THREE.Vector3(), occluded:false,
      part:null, lastVisible:false, width:0, height:0});
  }
  numberSwitch.disabled = !numberWorld.length;
  numberOcclusionCheckedAt = -Infinity;
}

function numberResize() {
  numberOcclusionCheckedAt = -Infinity;
  for (const item of numberWorld) { item.width = 0; item.height = 0; }
}
window.addEventListener('resize', numberResize, {passive:true});
numberSwitch.addEventListener('click', () => {
  showBuildingNumbers = !showBuildingNumbers;
  numberSwitch.setAttribute('aria-pressed', String(showBuildingNumbers));
  numberLayer.hidden = !showBuildingNumbers;
  numberOcclusionCheckedAt = -Infinity;
  if (!showBuildingNumbers) for (const item of numberWorld) item.label.hidden = true;
});

function numberMarkerPosition(item, eye, distance) {
  // In air the label is above the roof. At street level choose the nearer
  // physical wing and put the tag just outside the camera-facing elevation.
  const near = distance < 240 && eye.y < item.main.bounds.max.y - .3;
  let part = item.main;
  if (near) {
    for (const p of item.parts) {
      if (p.bounds.distanceToPoint(eye) + .01 < part.bounds.distanceToPoint(eye)) part = p;
    }
  }
  const {bounds, center} = part;
  item.anchor.copy(center);
  if (!near) {
    item.anchor.y = bounds.max.y + Math.min(3.9, 1.2 + distance * .005);
    return part;
  }
  const dx = eye.x - center.x, dz = eye.z - center.z;
  const hw = Math.max(.01, (bounds.max.x - bounds.min.x) / 2);
  const hd = Math.max(.01, (bounds.max.z - bounds.min.z) / 2);
  const t = 1 / Math.max(Math.abs(dx) / hw, Math.abs(dz) / hd, .0001);
  item.anchor.x = center.x + dx * (t + .018);
  item.anchor.z = center.z + dz * (t + .018);
  item.anchor.y = Math.min(bounds.max.y + .28, Math.max(bounds.min.y + 2.95,
    Math.min(bounds.min.y + 8.3, eye.y + .54 + distance * .019)));
  return part;
}
function buildingLabelOccluded(item, eye) {
  numberDirection.subVectors(item.anchor, eye);
  const distance = numberDirection.length();
  if (distance < .8) return true;
  numberRay.set(eye, numberDirection.multiplyScalar(1 / distance));
  numberRay.near = camera.near;
  numberRay.far = distance - .24;
  for (const q of numberOccluders) {
    if (item.ids.has(q.id) || !q.obj.visible) continue;
    const hit = numberRay.ray.intersectBox(q.bounds, numberIntersection);
    if (hit && hit.distanceToSquared(eye) < numberRay.far * numberRay.far
        && numberRay.intersectObject(q.obj, true).length) return true;
  }
  return false;
}
function numberRectHit(a,b) {
  return a.left < b.right + 5 && a.right > b.left - 5
      && a.top < b.bottom + 5 && a.bottom > b.top - 5;
}
function drawBuildingNumbers() {
  if (!showBuildingNumbers || !numberWorld.length) return;
  const w = window.innerWidth, h = window.innerHeight;
  const compact = w <= 768;
  const now = performance.now();
  const doOcclusion = now - numberOcclusionCheckedAt >= (compact ? 140 : 95);
  const eye = camera.position;
  if (doOcclusion) {
    numberOcclusionCheckedAt = now;
    numberHudRectangles = numberHud
      .filter(el => el.getClientRects().length && getComputedStyle(el).visibility === 'visible'
        && !el.classList.contains('hidden'))
      .map(el => el.getBoundingClientRect());
  }
  const candidates = [];
  for (const item of numberWorld) {
    const distance = item.main.bounds.distanceToPoint(eye);
    if (distance > (compact ? 630 : 850)) {
      item.lastVisible = false;
      item.label.hidden = true;
      continue;
    }
    const part = numberMarkerPosition(item, eye, distance);
    numberViewPosition.copy(item.anchor).applyMatrix4(camera.matrixWorldInverse);
    if (numberViewPosition.z >= -camera.near) {
      item.lastVisible = false;
      item.label.hidden = true;
      continue;
    }
    numberProjected.copy(item.anchor).project(camera);
    const x = (numberProjected.x + 1) * w * .5;
    const y = (1 - numberProjected.y) * h * .5;
    if (x < 14 || x > w - 14 || y < 16 || y > h - 16 || Math.abs(numberProjected.z) > 1) {
      item.lastVisible = false;
      item.label.hidden = true;
      continue;
    }
    if (doOcclusion || part !== item.part || !item.lastVisible) item.occluded = buildingLabelOccluded(item, eye);
    item.part = part;
    item.lastVisible = true;
    if (item.occluded) {
      item.label.hidden = true;
      continue;
    }
    candidates.push({item, x, y, distance});
  }
  const used = [];
  candidates.sort((a,b) => a.distance - b.distance);
  for (const {item, x, y} of candidates) {
    item.label.hidden = false;
    if (!item.width || !item.height) {
      item.width = item.label.offsetWidth;
      item.height = item.label.offsetHeight;
    }
    const rect = { left:x-item.width/2, right:x+item.width/2,
      top:y-item.height-4, bottom:y-4 };
    if (used.length >= (compact ? 5 : 8) || rect.left < 5 || rect.right > w-5
        || rect.top < 5 || rect.bottom > h-5
        || used.some(other => numberRectHit(rect, other))
        || numberHudRectangles.some(other => numberRectHit(rect, other))) {
      item.label.hidden = true;
      continue;
    }
    used.push(rect);
    item.label.style.transform = 'translate3d('+Math.round(rect.left)+'px,'+Math.round(rect.top)+'px,0)';
  }
}
/* V29 BUILDING NUMBERS END */

/* V36 — material-only East Gate pond improvement, scoped to one GLB primitive. */
const pondReflection = (() => {
  const WATER_H = .084;
  const center = new THREE.Vector3(285.5, WATER_H, -463);
  const range = new THREE.Sphere(center, 33);
  const clipPlane = new THREE.Plane(new THREE.Vector3(0,1,0), -WATER_H + .035);
  const frustum = new THREE.Frustum();
  const viewProjection = new THREE.Matrix4();
  const reflectedMatrix = new THREE.Matrix4();
  const viewPlane = new THREE.Plane();
  const mirror = new THREE.PerspectiveCamera();
  const direction = new THREE.Vector3(), mirrorTarget = new THREE.Vector3();
  const reflectedWorld = new THREE.Scene();
  const reflectedSky = campusSky.clone();
  reflectedWorld.add(reflectedSky);
  const surfaceClock = { value: 0 };
  const captureStrength = { value: 0 };
  const reflectionMap = { value: null };
  const stableMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fogAmount = { value: fog.density };
  const lastEye = new THREE.Vector3(Infinity,0,0);
  const lastPose = new THREE.Quaternion();
  const clip = new THREE.Vector4(), q = new THREE.Vector4();
  const bbox = new THREE.Box3();
  const materials = new Map();
  let last = -Infinity, target = null, surface = null, style = '', lastScale = 0;
  let reflectedMeshes = 0, captures = 0;
  const material = new THREE.ShaderMaterial({
    name: 'V36_EastGatePond_Surface',
    depthWrite: true, side: THREE.FrontSide, transparent: false,
    uniforms: {
      tMirror: reflectionMap, uReflectedMatrix: { value: reflectedMatrix },
      uReflect: captureStrength, uTime: surfaceClock,
      uSkyTop: skyUniforms.uTopColor, uSkyHorizon: skyUniforms.uHorizonColor,
      uSunDir: skyUniforms.uSunDir, uSunColor: skyUniforms.uSunColor,
      uCloud: skyUniforms.uOvercast, uSnow: snowUniforms.uSnowCover,
      uFogDensity: fogAmount, uFog: { value: fog.color },
      uTexel: { value: new THREE.Vector2(1,1) }
    },
    vertexShader: `
      uniform mat4 uReflectedMatrix;
      varying vec3 vWorld;
      varying vec2 vPond;
      varying vec4 vMirror;
      varying float vDepth;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.);
        vWorld = wp.xyz;
        vPond = position.xz;
        vMirror = uReflectedMatrix * vec4(wp.x, .084, wp.z, 1.);
        vec4 vp = viewMatrix * wp;
        vDepth = -vp.z;
        gl_Position = projectionMatrix * vp;
      }
    `,
    fragmentShader: `
      uniform sampler2D tMirror;
      uniform float uReflect, uTime, uCloud, uSnow, uFogDensity;
      uniform vec3 uSkyTop, uSkyHorizon, uSunDir, uSunColor, uFog;
      uniform vec2 uTexel;
      varying vec3 vWorld;
      varying vec2 vPond;
      varying vec4 vMirror;
      varying float vDepth;
      // A superposition of traveling capillary/gravity waves, sampled in meters.
      // Only normals move: remain flush with the original shoreline throughout.
      vec2 waveSlope(vec2 p, vec2 d, float k, float speed, float amplitude, float aperture) {
        float fadeWave = 1. - smoothstep(1.05, 2.85, aperture * k);
        return d * (amplitude * cos(k * dot(p,d) - speed * uTime) * fadeWave);
      }
      float hash2(vec2 x) {
        vec3 f=fract(vec3(x.xyx)*.1031);
        f+=dot(f, f.yzx+33.33);
        return fract((f.x+f.y)*f.z);
      }
      float silt(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),
                   mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y);
      }
      void main() {
        vec2 p = vWorld.xz;
        float footprint = max(length(dFdx(p)), length(dFdy(p)));
        vec2 wp = p + .18 * vec2(sin(.32*p.x+.27*p.y-uTime*.18),sin(.24*p.x-.40*p.y+uTime*.14));
        vec2 g = waveSlope(wp, vec2(.83,.558), 2.7, 1.35, .039, footprint)
               + waveSlope(wp, vec2(-.39,.921), 5.7, 2.04, .031, footprint)
               + waveSlope(wp, vec2(.97,-.24), 14.7, 3.06, .033, footprint)
               + waveSlope(wp, vec2(.26,.965), 27.9, 4.54, .019, footprint);
        float disturbance = length(p - vec2(298.31,-472.15));
        float ripple = cos(disturbance*19.0 - uTime*4.0);
        g += normalize(p - vec2(298.31,-472.15) + .0003)
          * (ripple * .041 * exp(-.20*disturbance) * smoothstep(.15,.8,disturbance)
             * (1.-smoothstep(1.,2.8,footprint*19.)));
        g *= mix(1.0,1.18,uCloud);
        vec3 n = normalize(vec3(-g.x,1.,-g.y));
        vec3 v = normalize(cameraPosition-vWorld);
        float facing = clamp(dot(v,n),0.,1.);
        float fresnel = .028 + .972 * pow(1.-facing,5.);
        vec3 r = reflect(-v,n);
        float h = clamp(r.y,0.,1.);
        vec3 sky = mix(uSkyHorizon,uSkyTop,pow(smoothstep(0.,.66,h),.58));
        // Reflect actual banks, trees and pavilion if a nearby mirror pass is available;
        // altitude and far views gracefully fall back to the live sky gradient.
        vec2 uv = vMirror.xy / max(.0001,vMirror.w) * .5 + .5;
        vec2 d = g * mix(.052,.023,facing);
        uv += d;
        float bounds = smoothstep(0.,.036,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        vec3 reflection = sky;
        if (uReflect > .01 && bounds > .001 && vMirror.w > .0) {
          vec2 b = uTexel * (1.45 + 1.5 * uCloud);
          vec3 mirrorColor = texture2D(tMirror,uv).rgb * .60
            + texture2D(tMirror,uv+vec2(b.x,b.y)).rgb * .20
            + texture2D(tMirror,uv-vec2(b.x,b.y)).rgb * .20;
          reflection = mix(sky, mirrorColor, uReflect * bounds);
        }
        // Optically shallow lip, a silt/stone tint under water and increasing
        // extinction toward the center. No invented actual depth measurements.
        float shore = (1.-length(vPond/vec2(27.263,19.663))) * 19.663;
        float materialNoise = silt(vPond*.84 + g*.21);
        float transmission = exp(-max(.01,shore) * .84 / max(.38,facing));
        vec3 deep = vec3(.043,.092,.064) * mix(.75,1.2,materialNoise);
        vec3 bank = vec3(.140,.158,.105) * mix(.62,1.25,materialNoise);
        vec3 body = mix(deep,bank,transmission*.74);
        vec3 skyTint = mix(vec3(.82), clamp(uSkyHorizon,vec3(.1),vec3(1.)), .53);
        body *= skyTint;
        float reflectionWeight = clamp(.13 + .83*fresnel + .097*(1.-facing), .0,.96);
        vec3 col = mix(body, reflection * mix(vec3(.80,.88,.74),vec3(.93,.98,.93),fresnel),reflectionWeight);
        float s = max(dot(normalize(uSunDir),r),0.);
        float horizon = smoothstep(.01,.12,uSunDir.y);
        float clear = 1.-smoothstep(.12,.85,uCloud);
        col += uSunColor * (pow(s,113.)*.43 + pow(s,24.)*.048) * horizon * clear;
        col = mix(col,col*vec3(.88,.95,1.06),uSnow*.22);
        float fogFac = 1.-exp(-uFogDensity*uFogDensity*vDepth*vDepth);
        gl_FragColor = vec4(mix(col,uFog,fogFac),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  function proxyMaterial(source) {
    if (materials.has(source)) return materials.get(source);
    const color = source?.color?.clone() || new THREE.Color(.27,.29,.24);
    const proxy = new THREE.ShaderMaterial({
      side: source?.side ?? THREE.FrontSide,
      uniforms: { uColor: { value: color }, uSky: skyUniforms.uHorizonColor,
        uSunDir: skyUniforms.uSunDir, uCloud: skyUniforms.uOvercast },
      vertexShader: `
        varying vec3 vN;
        void main(){
          vN = normalize(mat3(modelMatrix)*normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor, uSky, uSunDir;
        uniform float uCloud;
        varying vec3 vN;
        void main(){
          vec3 n=normalize(vN);
          float light = .34 + .22 * max(n.y,0.) + .43 * max(dot(n,normalize(uSunDir)),0.) * (1.-.64*uCloud);
          vec3 c=uColor*light*mix(vec3(.82),min(vec3(1.),uSky),.58);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }
      `,
    });
    materials.set(source,proxy);
    return proxy;
  }
  function install(root) {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      if (!Array.isArray(obj.material) && obj.material.name === 'MAT_V15_pond_water') {
        surface = obj; obj.material = material; obj.castShadow = false; obj.receiveShadow = false;
        return;
      }
      if (obj.isInstancedMesh || !obj.visible) return;
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      bbox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
      if (!bbox.isEmpty() && bbox.max.y > WATER_H + .15 &&
          bbox.distanceToPoint(center) < 92. &&
          !/base_ground|roads_|road_|stadium|agri_|lawn|yard_|glass_roof/i.test(obj.name)) {
        const proxy = new THREE.Mesh(obj.geometry, Array.isArray(obj.material) ?
          obj.material.map(proxyMaterial) : proxyMaterial(obj.material));
        proxy.matrixAutoUpdate = false;
        proxy.matrix.copy(obj.matrixWorld);
        reflectedWorld.add(proxy);
        reflectedMeshes++;
      }
    });
  }
  function update(dt, atmosphere) {
    if (!surface) return;
    if (!stableMotion.matches) surfaceClock.value = (surfaceClock.value + dt) % 10000.;
    fogAmount.value = fog.density;
    if (camera.position.y <= WATER_H+.13 || camera.position.distanceToSquared(center)> 290.**2) {
      captureStrength.value=0;
      return;
    }
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProjection);
    if (!frustum.intersectsSphere(range)) {
      captureStrength.value=0;
      return;
    }
    const now = performance.now(), scale=camera.projectionMatrix.elements[0];
    const width = isMobile ? 320 : 544, height = Math.max(144, Math.min(isMobile ? 384 : 428, Math.round(width/camera.aspect)));
    const resize = !target || target.height!==height;
    const dirty = resize || style!==atmosphere || lastEye.distanceToSquared(camera.position)>.0025 ||
      1.-Math.abs(lastPose.dot(camera.quaternion))>.000009 || Math.abs(scale-lastScale)>.001;
    if (!dirty || (!resize && now-last<(isMobile?105:62))) {
      captureStrength.value=target ? 1 : 0;
      return;
    }
    if (resize) {
      target?.dispose();
      target = new THREE.WebGLRenderTarget(width,height,{type:THREE.UnsignedByteType, stencilBuffer:false});
      target.texture.name='V36_pond_planar_reflections';
      reflectionMap.value=target.texture;
      material.uniforms.uTexel.value.set(1/width,1/height);
    }
    // Mirror the main camera across the unchanged horizontal pond surface;
    // use an oblique near clip so no below-water terrain leaks into the result.
    camera.getWorldDirection(direction);
    mirror.position.copy(camera.position);
    mirror.position.y=2*WATER_H-mirror.position.y;
    direction.y*=-1;
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);
    mirror.up.y*=-1;
    mirrorTarget.copy(mirror.position).add(direction);
    mirror.lookAt(mirrorTarget);
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    viewPlane.copy(clipPlane).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(viewPlane.normal.x,viewPlane.normal.y,viewPlane.normal.z,viewPlane.constant);
    const pe=mirror.projectionMatrix.elements;
    q.set((Math.sign(clip.x)+pe[8])/pe[0],(Math.sign(clip.y)+pe[9])/pe[5],-1.,(1.+pe[10])/pe[14]);
    const divisor=clip.dot(q);
    if (Math.abs(divisor)<.0001) { captureStrength.value=0;return; }
    clip.multiplyScalar(2./divisor);
    pe[2]=clip.x; pe[6]=clip.y; pe[10]=clip.z+1.; pe[14]=clip.w;
    reflectedMatrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const prevTarget=renderer.getRenderTarget();
    const prevAuto=renderer.autoClear;
    try{
      renderer.autoClear=true;
      renderer.setRenderTarget(target);
      renderer.render(reflectedWorld,mirror);
      captureStrength.value=1.;
      lastEye.copy(camera.position); lastPose.copy(camera.quaternion);style=atmosphere;lastScale=scale;last=now;captures++;
    }finally{
      renderer.setRenderTarget(prevTarget);
      renderer.autoClear=prevAuto;
    }
  }
  if (new URLSearchParams(location.search).has('pondqa')) {
    window.__v36PondState = () => ({active: !!surface, reflectedMeshes, captures,
      mirror: captureStrength.value, target: target && [target.width,target.height],
      reducedMotion:stableMotion.matches, phase:surfaceClock.value,
      camera:camera.position.toArray()});
  }
  return { install, update };
})();




const loader = new GLTFLoader();

async function loadEmbeddedCampus(nodeId, onLoad, onProgress, onError) {
  try {
    const node = document.getElementById(nodeId);
    if (!node) throw new Error('Campus model is missing');
    const encoded = node.textContent.trim(); node.remove();
    if (onProgress) onProgress({loaded: 1, total: 2});
    const glb = await window.__inflateCampusBytes(encoded);
    if (glb.byteLength !== 82351000) throw new Error('Embedded model length mismatch');
    loader.parse(glb, '', onLoad, onError);
  } catch (err) { onError(err); }
}

loadEmbeddedCampus('campus-inline-model',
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
        obj.castShadow = !isFlatGround && obj.material?.name !== 'MAT_V15_skylight';
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          // West2's individually extruded font caps use GLB's intentional double-sided material.
          // Do not override that setting with FrontSide; it hides the readable outside relief.
          if (m.name && !m.name.includes('Sign_') && !m.name.includes('Goal_Net') &&
              !m.name.includes('west_letter_gold')) {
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
            glowMats.add(m);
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
          finishCampusMaterial(m);
          const snowCfg = getSnowConfig(m.name);
          if (snowCfg) applySnowShader(m, snowCfg);
        }
      }
    });
    scene.add(root);
    pondReflection.install(root);
    buildAnimatedGrass(root);
    batchRepeatedProps(root);
    walkClearance.setRoot(root);
    lastBoomReach = -1;
    prepareBuildingNumberObjects(root);
    sunLight.shadow.needsUpdate = true;
    progressFill.style.width = '100%';
    loadingStatus.textContent = '加载完成';
    setTimeout(() => loadingOverlay.classList.add('done'), 260);
    applyAtmosphere();
  },
  (xhr) => {
    if (xhr.total > 0) {
      const pct = Math.min(96, Math.round((xhr.loaded / xhr.total) * 100));
      progressFill.style.width = `${pct}%`;
      loadingStatus.textContent = `正在加载长江大学东校区… ${pct}%`;
    }
  },
  (err) => {
    console.error('GLB load failed:', err);
    loadingStatus.textContent = '模型加载失败，请检查控制台日志';
  }
);

// Time of day & Weather switcher (independent snow cover slider + winter atmosphere blending)
const _initParams = new URLSearchParams(window.location.search);
let currentTime = TIME_PRESETS[_initParams.get('time')] ? _initParams.get('time') : DEFAULT_TIME;
let currentWeather = WEATHER_PRESETS[_initParams.get('weather')] ? _initParams.get('weather') : DEFAULT_WEATHER;

const fogSlider = document.getElementById('fog-slider');
const snowSlider = document.getElementById('snow-slider');
const _initSnowParam = _initParams.get('snow');
snowSlider.value = _initSnowParam !== null && !Number.isNaN(Number(_initSnowParam))
  ? String(THREE.MathUtils.clamp(Number(_initSnowParam), 0, 100))
  : String(WEATHER_PRESETS[currentWeather].snowCover);
snowUniforms.uSnowCover.value = Number(snowSlider.value) / 100;

function updateFogDensity() {
  const val = Number(fogSlider.value) / 100;
  const w = WEATHER_PRESETS[currentWeather];
  const look = campusLookLighting(currentTime, currentWeather, w.overcast);
  // The zero endpoint still gives the user no intentional distance haze.
  fog.density = val * 0.00112 + Math.min(1, val * 5) * look.fogFloor + w.fogAdd;
}
fogSlider.addEventListener('input', updateFogDensity);

function updateSnowCover(valPct) {
  const pct = THREE.MathUtils.clamp(Number(valPct), 0, 100);
  snowSlider.value = String(Math.round(pct));
  snowUniforms.uSnowCover.value = pct / 100;
}
snowSlider.addEventListener('input', () => {
  snowUniforms.uSnowCover.value = Number(snowSlider.value) / 100;
});

const _tmpC1 = new THREE.Color();
const _tmpC2 = new THREE.Color();

function applyAtmosphere() {
  const p = TIME_PRESETS[currentTime];
  const w = WEATHER_PRESETS[currentWeather];
  const isDusk = currentTime === 'dusk';
  const photoDaylight = w.photoDaylight === true;
  const look = campusLookLighting(currentTime, currentWeather, w.overcast);

  const overcastTop = _tmpC1.setHex(w.overcastTop);
  const overcastHorizon = _tmpC2.setHex(w.overcastHorizon);
  if (isDusk) {
    overcastTop.lerp(new THREE.Color(0x23324a), 0.68);
    overcastHorizon.lerp(new THREE.Color(0x5b6a82), 0.66);
  } else if (currentTime === 'morning') {
    overcastHorizon.lerp(new THREE.Color(0xe6dfd6), 0.25);
  } else if (currentTime === 'golden') {
    overcastHorizon.lerp(new THREE.Color(0xe2d8cc), 0.30);
  }

  const skyTopCol = new THREE.Color(p.skyTop).lerp(overcastTop, w.overcast);
  const skyHorCol = new THREE.Color(p.skyHorizon).lerp(overcastHorizon, w.overcast);
  const sunCol = new THREE.Color(p.sunColor).lerp(new THREE.Color(0xe8eff8), w.overcast * 0.65);
  const hemiSkyCol = new THREE.Color(p.hemiSky).lerp(overcastHorizon, w.overcast * 0.45);
  const hemiGroundCol = new THREE.Color(p.hemiGround).lerp(new THREE.Color(w.groundTint), Math.max(w.overcast * 0.55, snowUniforms.uSnowCover.value * 0.55));
  const fogCol = new THREE.Color(p.fogColor).lerp(overcastHorizon, w.overcast);
  if (photoDaylight) {
    // Soft, mostly neutral hemispheric light. Preserve blue hour and dawn
    // distinction rather than forcing a single color for all time controls.
    hemiSkyCol.lerp(overcastHorizon, isDusk ? 0.25 : 0.76);
    hemiGroundCol.lerp(new THREE.Color(isDusk ? 0x626b74 : 0x969891), isDusk ? 0.35 : 0.61);
    if (!isDusk) sunCol.lerp(new THREE.Color(0xf5f4f0), 0.66);
  }
  const snowCol = new THREE.Color(w.snowTint);
  if (isDusk) snowCol.lerp(new THREE.Color(0x9fb4cf), 0.55);
  else if (currentTime === 'golden') snowCol.lerp(new THREE.Color(0xf6ede2), 0.28);
  else if (currentTime === 'morning') snowCol.lerp(new THREE.Color(0xf5e9da), 0.16);
  snowUniforms.uSnowColor.value.copy(snowCol);

  sunLight.position.set(...p.sunPos);
  sunLight.color.copy(sunCol);
  sunLight.intensity = p.sunInt * w.sunMul;
  hemiLight.color.copy(hemiSkyCol);
  hemiLight.groundColor.copy(hemiGroundCol);
  hemiLight.intensity = p.hemiInt * w.hemiMul;
  fillLight.color.setHex(photoDaylight && !isDusk ? 0xe5e7e8 : look.fill);
  fillLight.intensity = p.fillInt * w.fillMul;
  snowUniforms.uSnowSunDir.value.set(...p.sunPos).normalize();

  skyUniforms.uTopColor.value.copy(skyTopCol);
  skyUniforms.uHorizonColor.value.copy(skyHorCol);
  skyUniforms.uSunDir.value.set(...p.sunPos).normalize();
  skyUniforms.uSunColor.value.copy(sunCol);
  skyUniforms.uOvercast.value = w.overcast;
  skyUniforms.uPhotoClouds.value = look.cloud;
  fog.color.copy(fogCol);
  updateFogDensity();
  renderer.toneMappingExposure = p.exposure * w.exposureMul;
  scene.environmentIntensity = look.environment;
  sunLight.shadow.needsUpdate = true;

  rebuildEnvMap({
    skyTop: skyTopCol.getHex(),
    skyHorizon: skyHorCol.getHex(),
    hemiGround: hemiGroundCol.getHex(),
    sunColor: sunCol.getHex(),
    sunPos: p.sunPos,
    softSkyOnly: photoDaylight,
  });

  const lampEmissive = Math.max(p.emissive, look.lampFloor, w.emissiveMin);
  snowUniforms.uDuskGlow.value = look.windowGlow;
  for (const m of glowMats) {
    if (!m.emissive) continue;
    m.emissive.setHex(0xffd28a);
    m.emissiveIntensity = lampEmissive;
  }

  for (const layer of snowLayers) {
    const ratio = layer.kind === 'bokeh' ? w.bokehRatio : (layer.kind === 'near' ? w.nearRatio : w.farRatio);
    layer.geo.setDrawRange(0, Math.round(layer.maxCount * ratio));
    layer.pts.visible = w.flakeOpacity > 0.01 && ratio > 0;
    layer.uniforms.uOpacity.value = w.flakeOpacity * layer.opacityScale;
    layer.uniforms.uSpeed.value = layer.speedBase * w.fallSpeed;
    layer.uniforms.uWind.value.set(w.windX, w.windZ);
  }

  document.querySelectorAll('#time-switch button').forEach((b) => {
    const active = b.dataset.time === currentTime;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('#weather-switch button').forEach((b) => {
    const active = b.dataset.weather === currentWeather;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
}

function applyTimePreset(key) {
  if (!TIME_PRESETS[key]) return;
  currentTime = key;
  applyAtmosphere();
}

function applyWeatherPreset(key, keepSnowSlider = false) {
  if (!WEATHER_PRESETS[key]) return;
  currentWeather = key;
  if (!keepSnowSlider) {
    updateSnowCover(WEATHER_PRESETS[key].snowCover);
  }
  applyAtmosphere();
}

document.querySelectorAll('#time-switch button').forEach((btn) => {
  btn.addEventListener('click', () => applyTimePreset(btn.dataset.time));
});
document.querySelectorAll('#weather-switch button').forEach((btn) => {
  btn.addEventListener('click', () => applyWeatherPreset(btn.dataset.weather));
});

window.__setWeather = applyWeatherPreset;
window.__setTime = applyTimePreset;
window.__setSnowCover = updateSnowCover;
applyAtmosphere();

// First-person exploration, aerial view and grounded third-person controller.
const DEFAULT_WALK_VIEW = 'teaching13_entry';
const _requestedMode = _initParams.get('mode');
const _startupMode = ['orbit', 'walk', 'third'].includes(_requestedMode) ? _requestedMode : 'third';
let mode = 'orbit';
let currentView = 'overview';
let glide = null;
let walkPoseView = '';
let walkYaw = Math.PI;
let walkPitch = 0.12;
let walkHeading = Math.PI;
let walkVelY = 0;
let walkJump = 0;
let walkBaseY = 0;
let walkSpeed = 0;
const walkFeet = new THREE.Vector3();
const walkVelocity = new THREE.Vector3();
const followPivot = new THREE.Vector3();
const followDir = new THREE.Vector3();
const followTarget = new THREE.Vector3();
const collisionUp = new THREE.Vector3(0,1,0);
const collisionHead = new THREE.Vector3();
const lastBoomPivot = new THREE.Vector3(Infinity, Infinity, Infinity);
const lastBoomDir = new THREE.Vector3();
let lastBoomReach = -1;
let targetBoomReach = 4.35;
let effectiveBoomReach = 4.35;
let requestedBoom = 4.35;
const walkClearance = createFollowClearance(THREE);
const student = createStudent(THREE);
student.object.visible = false;
scene.add(student.object);
const vehicleMotion=createVehicleMotion({canWalk,walkGround});
const campusVehicles=createCampusVehicles(THREE);
scene.add(campusVehicles.bike,campusVehicles.car);
let transport='walk',vehicleState=null,priorWalkBoom=4.35,mobileBrake=false,lookReleasedUntil=0;
const pressUp=()=>keys.has('KeyW')||keys.has('ArrowUp');
const pressDown=()=>keys.has('KeyS')||keys.has('ArrowDown');
const pressLeft=()=>keys.has('KeyA')||keys.has('ArrowLeft');
const pressRight=()=>keys.has('KeyD')||keys.has('ArrowRight');
const clampBoom=(v)=>THREE.MathUtils.clamp(v,transport==='walk'?2.35:transport==='bike'?3.05:4.4,transport==='walk'?7.6:transport==='bike'?8.8:11.6);
let isWalkDragging = false;
let lookPointerId = null;
const lookTouches = new Map();
let lastPinchDist = 0;
let lastMouseX = 0;
let lastMouseY = 0;
let joyPointerId = null;
let joyX = 0;
let joyY = 0;
let mobileSprint = false;
const keys = new Set();
const isWalking = () => mode !== 'orbit';
const uiModeName = { third: '人物漫游', walk: '第一人称', orbit: '航拍' };
const modeButtons = [...document.querySelectorAll('#mode-switch button, [data-v31-mode]')];
const walkLocations = [...document.querySelectorAll('[data-v31-location]')];
const walkStatusNodes = [...document.querySelectorAll('[data-v31-motion], #walk-state')];
const modeNameNodes = [...document.querySelectorAll('[data-v31-mode-name]')];
const landmarkButtons = [...document.querySelectorAll('#landmark-bar button, [data-v31-view]')];
let lastMotionText = '';
function updateRoamStatus(text) {
  if (lastMotionText !== text) {
    for (const node of walkStatusNodes) node.textContent = text;
    lastMotionText = text;
  }
}
function updateRoamLocation(key) {
  const btn = landmarkButtons.find(x => x.dataset.view === key) || landmarkButtons.find(x => x.dataset.v31View === key);
  const title = (btn?.dataset.view ? btn.textContent.trim() : btn?.textContent?.replace(/^\s*\d{2}\s*/, '').trim()) || '校园自由探索';
  for (const node of walkLocations) node.textContent = title;
}

const walkHint = document.getElementById('walk-hint');
const hintLine = document.getElementById('hint-line');
const controlsCard = document.getElementById('controls-card');
const controlsToggle = document.getElementById('controls-toggle');
const mobileWalkPad = document.getElementById('mobile-walk-pad');
const joyBase = document.getElementById('joy-base');
const joyKnob = document.getElementById('joy-knob');
const btnSprint = document.getElementById('btn-sprint');
const btnJump = document.getElementById('btn-jump');

const transportButtons=[...document.querySelectorAll('[data-transport]')];
const transportNote=document.getElementById('transport-note');
const transportKeys=document.getElementById('transport-key-guide');
const transportTouchGuide=document.getElementById('transport-touch-guide');
const walkKeysMarkup=transportKeys.innerHTML;
const transportTitle={bike:'自行车骑行',car:'汽车驾驶'};
const bikeTelemetry=document.getElementById('bike-telemetry');
const bikeSpeedValue=document.getElementById('bike-speed-value');
const bikeSpeedFill=document.getElementById('bike-speed-fill');
const reducedRideMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const mapDialog=document.getElementById('open-map-dialog');
if(mapDialog)new MutationObserver(() => {
  if(mapDialog.open){resetRoamInput(); syncBikeSpeed();}
}).observe(mapDialog,{attributes:true,attributeFilter:['open']});
let prevBikeSpeed=-1;
function syncBikeSpeed() {
  bikeTelemetry.hidden=transport!=='bike'||mode==='orbit';
  if(bikeTelemetry.hidden)return;
  const kmh=Math.round((vehicleState?.groundSpeed||0)*36)/10;
  if(kmh!==prevBikeSpeed){
    bikeSpeedValue.textContent=kmh.toFixed(1);
    bikeSpeedFill.style.transform='scaleX('+Math.min(1,kmh/(BIKE_MAX_MPS*3.6))+')';
    prevBikeSpeed=kmh;
  }
}
let transportNoteTimer=0;
function tellTransport(msg) {
  transportNote.textContent=msg;transportNote.hidden=false;
  window.clearTimeout(transportNoteTimer);
  transportNoteTimer=window.setTimeout(()=>{transportNote.hidden=true;},2800);
}
function syncTransportUI() {
  document.body.dataset.transport=transport;
  const seated=transport!=='walk';
  transportButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.transport===transport)));
  modeNameNodes.forEach(n=>{n.textContent=seated&&mode!=='orbit'?transportTitle[transport]:uiModeName[mode];});
  transportKeys.innerHTML=seated
    ? '<span><kbd>W</kbd><kbd>S</kbd> '+(transport==='car'?'加速 / 倒车':'踩踏 / 减速')+'</span><span><kbd>A</kbd><kbd>D</kbd> 转向</span><span><kbd>空格</kbd> 刹车</span>'
    : walkKeysMarkup;
  transportTouchGuide.textContent=seated?'摇杆上下控制快慢，左右转向':'左侧摇杆移动 · 拖动场景环顾';
  btnSprint.textContent=seated?'刹车':'奔跑'; btnJump.textContent=seated?'下车':'跳跃';
  syncBikeSpeed();
  refreshHints();
}
function dismountTransport(nearSide=true) {
  if(transport==='walk')return;
  if(nearSide && vehicleState) {
    const {x,z,heading}=vehicleState;
    const off=transport==='car'?1.22:.60;
    for(const side of [-1,1]) {
      const dx=Math.cos(heading)*off*side,dz=-Math.sin(heading)*off*side;
      const checks=Math.ceil(off/.095);
      if(Array.from({length:checks},(_,i)=>(i+1)/checks).every(t=>canWalk(x+dx*t,z+dz*t)&&Math.abs(walkGround(x+dx*t,z+dz*t)-walkGround(x,z))<.25)) {
        walkFeet.x=x+dx;walkFeet.z=z+dz;break;
      }
    }
  }
  transport='walk';vehicleState=null;mobileBrake=false;
  campusVehicles.draw(null,null,0);
  walkBaseY=walkGround(walkFeet.x,walkFeet.z);walkFeet.y=walkBaseY;
  walkJump=walkVelY=walkSpeed=0;walkVelocity.set(0,0,0);
  requestedBoom=priorWalkBoom;lastBoomReach=-1;student.reset();
  updateRoamStatus('站立');
}
function setTransport(kind) {
  if(!['walk','bike','car'].includes(kind)||kind===transport)return;
  if(kind==='walk') {
    dismountTransport();resetRoamInput();syncTransportUI();
    if(isWalking()){syncWalkCamera(0,true);syncAvatar(0);}return;
  }
  if(mode==='orbit') setMode('third',{force:true});
  const at=vehicleMotion.locate(kind,walkFeet.x,walkFeet.z,transport==='walk'?walkYaw:vehicleState.heading,4);
  if(!at){tellTransport('附近没有足够的平地，走到开阔处再上车');return;}
  if(transport==='walk')priorWalkBoom=requestedBoom;
  resetRoamInput(); student.reset();
  transport=kind;vehicleState=at;walkHeading=at.heading;walkYaw=at.heading;
  walkPitch=.13;lookReleasedUntil=0;walkJump=walkVelY=walkSpeed=0;
  walkVelocity.set(0,0,0);
  walkBaseY=walkGround(at.x,at.z);walkFeet.set(at.x,walkBaseY,at.z);
  requestedBoom=kind==='bike'?5.36:7.7;lastBoomReach=-1;
  syncTransportUI(); syncWalkCamera(0,true); syncAvatar(0);
  updateRoamStatus(kind==='bike'?'已上车':'已就位');
}
transportButtons.forEach(btn=>btn.addEventListener('click',e=>{
  setTransport(btn.dataset.transport);
  if(e.detail>0)canvas.focus({preventScroll:true});
}));
function vehicleStatus() {
  const v=vehicleState;
  if(v.blocked)return '前方受阻';
  if(Math.abs(v.speed)<.08)return transport==='bike'?'停车':'已停车';
  if(transport==='bike')return v.brake?'刹车':v.pedaling?'踩踏':'滑行';
  return (v.speed<0?'倒车 ':'')+Math.round(Math.abs(v.speed)*3.6)+' km/h';
}


function setControlsOpen(open) {
  controlsCard.classList.toggle('open', open);
  controlsToggle.classList.toggle('open', open);
  controlsToggle.setAttribute('aria-expanded', String(open));
  if (!open && window.innerWidth <= 768 && controlsCard.contains(document.activeElement)) {
    controlsToggle.focus({ preventScroll: true });
  }
}
controlsToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  setControlsOpen(!controlsCard.classList.contains('open'));
});
controlsCard.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && controlsCard.classList.contains('open')) setControlsOpen(false);
});
canvas.addEventListener('pointerdown', () => {
  if (window.innerWidth <= 768 && controlsCard.classList.contains('open')) {
    setControlsOpen(false);
  }
});

function refreshHints() {
  const touchUi = touchInputActive;
  document.body.dataset.touchWalk = String(touchUi && isWalking());
  if (isWalking()) {
    hintLine.textContent = transport!=='walk'
      ? (touchUi?'左摇杆转向加减速 · 右侧刹车和下车':'X 下车 · 拖动环顾'+(mode==='third'?' · 滚轮调整视距':''))
      : touchUi ? '左下摇杆移动 · 拖动环顾 · 右侧奔跑与跳跃'
      : '拖动鼠标环顾' + (mode==='third' ? ' · 滚轮调整跟随距离' : '');
    walkHint.textContent = '第一人称 · ' + hintLine.textContent;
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
window.addEventListener('pointerdown', e => {
  if (!e.isTrusted || (e.pointerType!=='touch' && e.pointerType!=='mouse')) return;
  const next = e.pointerType==='touch';
  if (next !== touchInputActive) {
    touchInputActive = next;
    refreshHints();
  }
}, {capture:true,passive:true});

function baseFov() {
  return mode==='third' ? (camera.aspect<1?69:60)
    : mode==='walk' ? (camera.aspect<1?72:62) : cameraFov(currentView);
}
function setThirdFov() {
  const next=baseFov();
  if (camera.fov !== next) camera.fov = next;
  camera.updateProjectionMatrix();
}
function resetRoamInput() {
  keys.clear();
  isWalkDragging = false;
  lookPointerId = null;
  lookTouches.clear();
  lastPinchDist = 0;
  if (joyPointerId !== null) resetJoystick({pointerId: joyPointerId});
  joyX = 0;
  joyY = 0;
  joyKnob.style.transform = 'translate(0px, 0px)';
  mobileSprint = false;
  mobileBrake=false;
  if(vehicleState){vehicleState.speed=0;vehicleState.groundSpeed=0;vehicleState.steer=0;vehicleState.brake=false;vehicleState.pedaling=false;}
  btnSprint.classList.remove('active');
  btnSprint.setAttribute('aria-pressed', 'false');
}
function syncWalkCamera(dt, snap = false) {
  const ridePace=transport==='bike'&&!reducedRideMotion.matches
    ? THREE.MathUtils.smoothstep(vehicleState?.groundSpeed||0,.55,BIKE_MAX_MPS):0;
  const lens=baseFov()+ridePace*(mode==='third'?4.5:3.5);
  const zoom=snap?lens:THREE.MathUtils.lerp(camera.fov,lens,1-Math.exp(-dt*6));
  if(Math.abs(zoom-camera.fov)>.003){camera.fov=zoom;camera.updateProjectionMatrix();}
  if (mode === 'walk') {
    const h=vehicleState?.heading||0;
    const sx=transport==='car'?-.36:0,sz=transport==='car'?-.11:0;
    camera.position.set(walkFeet.x+Math.cos(h)*sx+Math.sin(h)*sz,
      walkFeet.y+(transport==='car'?1.285:transport==='bike'?1.68:WALK_EYE_HEIGHT),
      walkFeet.z-Math.sin(h)*sx+Math.cos(h)*sz);
    camera.quaternion.setFromEuler(walkLookEuler.set(walkPitch, walkYaw, 0, 'YXZ'));
    return;
  }
  const seated=transport!=='walk';
  const a = Math.max(-.075, Math.min(.92, (seated?.32:.235) - walkPitch));
  const cy = Math.cos(walkYaw), sy = Math.sin(walkYaw);
  followPivot.set(walkFeet.x, walkFeet.y + (transport==='car'?1.48:transport==='bike'?1.58:1.32), walkFeet.z);
  // Right shoulder by 0.16m when there is open space; the boom starts
  // on the capsule's centre, thus it cannot start inside the wall.
  followDir.set(sy * Math.cos(a) + cy * .044, Math.sin(a),
    cy * Math.cos(a) - sy * .044).normalize();
  if (snap || followPivot.distanceToSquared(lastBoomPivot) > .0016 ||
      followDir.distanceToSquared(lastBoomDir) > .000065 || requestedBoom !== lastBoomReach) {
    let reach = walkClearance.distance(followPivot, followDir, requestedBoom);
    // Two near-plane side samples keep both corners clear under a close wall.
    reach = Math.min(reach, walkClearance.distance(followPivot, followDir, reach, cy * .135, .07, -sy * .135));
    reach = Math.min(reach, walkClearance.distance(followPivot, followDir, reach, -cy * .135, .07, sy * .135));
    let obstacle = reach < requestedBoom - .001;
    // Backstop for super-wide walls not in the small-mesh ray grid. Only apply
    // to a long interior blocked interval (not thin kerbs/isolated stone balls).
    if (!obstacle && followDir.y < .33) {
      let run = 0;
      for (let d=.3; d<reach; d+=.24) {
        const x = followPivot.x + followDir.x*d, z = followPivot.z + followDir.z*d;
        if (!canWalk(x,z) && !nearPond(x,z)) run++; else run=0;
        if (run >= 4) { reach = Math.max(.12, d - .72); obstacle=true; break; }
      }
    }
    targetBoomReach = obstacle ? Math.max(.1, reach - .19) : requestedBoom;
    lastBoomPivot.copy(followPivot);
    lastBoomDir.copy(followDir);
    lastBoomReach = requestedBoom;
  }
  // Obstacle entry is immediate; release is eased to avoid popping away.
  if (snap || effectiveBoomReach > targetBoomReach) effectiveBoomReach = targetBoomReach;
  else effectiveBoomReach += (targetBoomReach - effectiveBoomReach) * (1 - Math.exp(-dt * 8));
  camera.position.copy(followPivot).addScaledVector(followDir, effectiveBoomReach);
  camera.position.y = Math.max(camera.position.y, walkGround(camera.position.x,camera.position.z)+.34);
  // Hold the avatar below screen centre and frame what is ahead of them.
  const ahead = seated ? Math.min(3.9,1.0+effectiveBoomReach*.30+ridePace*.40) : Math.min(1.8, .7 + effectiveBoomReach * .24);
  followTarget.set(walkFeet.x - sy*ahead, walkFeet.y + (transport==='car'?1.36:1.53) + walkPitch*.8, walkFeet.z - cy*ahead);
  camera.lookAt(followTarget);
}
const walkLookEuler = new THREE.Euler(0,0,0,'YXZ');
function syncAvatar(dt) {
  // At point-blank camera distances hide the avatar's head/body rather than
  // letting the view enter it. It returns automatically as the boom extends.
  if(vehicleState && transport!=='walk') {
    campusVehicles.draw(transport,vehicleState,walkBaseY);
    const thirdVisible=mode==='third' && effectiveBoomReach>(transport==='car'?2.17:1.22);
    const showVehicle=thirdVisible||(mode==='walk'&&transport==='car');
    campusVehicles[transport].visible=showVehicle;
    student.object.visible=thirdVisible;
    if(thirdVisible)student.updateRide({kind:transport,x:walkFeet.x,y:walkBaseY,z:walkFeet.z,yaw:vehicleState.heading,
      steer:vehicleState.steer,cycle:vehicleState.pedal,lean:THREE.MathUtils.clamp(-vehicleState.steer*vehicleState.speed*.028,-.18,.18)});
    return;
  }
  student.object.visible = mode === 'third' && effectiveBoomReach > .73;
  if (mode !== 'third') return;
  student.update({dt, x:walkFeet.x, y:walkFeet.y, z:walkFeet.z, yaw:walkHeading,
    speed:walkSpeed, grounded:walkJump === 0 && walkVelY === 0,
    verticalVelocity:walkVelY, groundY:walkGround(walkFeet.x,walkFeet.z)});
}
function resetWalkPose(lm) {
  // UI-only introduction framing. Keep the exact v30 first-person spawn and navigation.
  if (mode === 'third' && lm === LANDMARKS[DEFAULT_WALK_VIEW]) {
    lm = {...lm, walk:[-429.22, 2.1, -269.43], walkYaw:2.60, walkPitch:.14};
  }
  glide = null;
  let [x, z] = findWalkSpawn(lm.walk[0], lm.walk[2]);
  if (!canWalk(x,z)) [x,z] = findWalkSpawn(...[LANDMARKS[DEFAULT_WALK_VIEW].walk[0], LANDMARKS[DEFAULT_WALK_VIEW].walk[2]]);
  if (!canWalk(x,z)) throw new Error('No verified walkable spawn');
  walkJump = 0;
  walkVelY = 0;
  walkSpeed = 0;
  walkVelocity.set(0,0,0);
  walkBaseY = walkGround(x,z);
  walkFeet.set(x, walkBaseY, z);
  walkYaw = lm.walkYaw;
  walkPitch = lm.walkPitch;
  walkHeading = walkYaw;
  if(transport!=='walk') {
    const at=vehicleMotion.locate(transport,x,z,walkYaw,4);
    if(at) {
      vehicleState=at;walkYaw=walkHeading=at.heading;
      walkBaseY=walkGround(at.x,at.z);walkFeet.set(at.x,walkBaseY,at.z);
    } else {dismountTransport(false);syncTransportUI();tellTransport('此地空间不足，已切换步行');}
  }
  walkPoseView = currentView;
  lastBoomReach = -1;
  student.reset();
  syncWalkCamera(0,true);
  syncAvatar(0);
  updateRoamStatus(transport==='walk'?'站立':'已停车');
}
function startWalkJump() {
  if (transport==='walk' && isWalking() && walkJump === 0 && walkVelY === 0) walkVelY = 6.2;
}
if (_initParams.has('walkqa')) {
  window.__walkState = () => ({
    mode, view: currentView, x:walkFeet.x, y:walkFeet.y, z:walkFeet.z,
    eyeY: walkFeet.y + WALK_EYE_HEIGHT, ground:walkGround(walkFeet.x,walkFeet.z),
    jump:walkJump, grounded:walkJump===0 && walkVelY===0, heading:walkHeading, speed:walkSpeed,
    camera:{x:camera.position.x, y:camera.position.y, z:camera.position.z, yaw:walkYaw, pitch:walkPitch, fov:camera.fov},
    distance: mode === 'third' ? effectiveBoomReach : 0, desiredDistance:requestedBoom,
    obstructed: mode==='third' && targetBoomReach < requestedBoom-.15,
    visible:student.object.visible, walkable:canWalk(walkFeet.x,walkFeet.z),
    groundY:walkBaseY, joystick:[joyX,joyY], transport,
    vehicle: vehicleState?{...vehicleState,visible:campusVehicles[transport].visible}:null
  });
}
function setMode(newMode, options = {}) {
  if (!['orbit','walk','third'].includes(newMode)) return;
  const previous = mode;
  const changed = newMode !== previous;
  mode = newMode;
  document.body.dataset.mode = newMode;
  for (const b of modeButtons) {
    const active = (b.dataset.mode || b.dataset.v31Mode) === newMode;
    b.classList.toggle('active',active);
    b.setAttribute('aria-pressed',String(active));
  }
  if(newMode==='orbit'&&transport!=='walk') dismountTransport(false);
  syncTransportUI();
  controls.enabled = newMode === 'orbit';
  walkHint.classList.toggle('hidden', newMode !== 'walk');
  if (changed) resetRoamInput();
  refreshHints();
  setThirdFov();
  if (newMode !== 'orbit') {
    glide = null;
    if (walkPoseView !== currentView || options.force) resetWalkPose(LANDMARKS[currentView] || LANDMARKS[DEFAULT_WALK_VIEW]);
    else { syncWalkCamera(0,true); syncAvatar(0); }
    if (changed && window.innerWidth <= 768) setControlsOpen(false);
  } else {
    student.object.visible = false;
    if (changed && !options.preserveCamera) {
      const lm = framing(currentView) || framing('overview');
      const orbital = new THREE.Vector3(...lm.pos);
      if (orbital.y < 18) orbital.y = 24;
      glide = null;
      camera.position.copy(orbital);
      controls.target.set(...lm.target);
      controls.update();
    }
  }
}
for (const btn of modeButtons) btn.addEventListener('click', e => {
  setMode(btn.dataset.mode || btn.dataset.v31Mode);
  if(e.detail > 0) canvas.focus({preventScroll:true});
});
document.querySelectorAll('[data-v31-action]').forEach(btn => btn.addEventListener('click', e => {
  const action=btn.dataset.v31Action;
  if(action==='reset-roam') {
    if(mode==='orbit') setMode('third',{force:true});
    else { resetRoamInput(); resetWalkPose(LANDMARKS[currentView]); }
  } else if(action==='exit-roam') {
    setMode('orbit');
  } else if(action==='fullscreen') {
    if(document.fullscreenElement) document.exitFullscreen?.().catch(()=>{});
    else document.documentElement.requestFullscreen?.().catch(()=>{});
  }
  if(e.detail>0 && action!=='fullscreen') canvas.focus({preventScroll:true});
}));

canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') canvas.focus({ preventScroll: true });
  glide = null;
  if(!isWalking() || (e.pointerType==='mouse' && e.button!==0)) return;
  if(e.pointerType==='touch') {
    lookTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try { canvas.setPointerCapture?.(e.pointerId); } catch (_) { /* Synthetic pointers may lack capture. */ }
  }
  if(lookPointerId===null) {
    lookPointerId=e.pointerId;
    isWalkDragging=true;
    lastMouseX=e.clientX; lastMouseY=e.clientY;
  }
});
window.addEventListener('pointermove', e => {
  if(!isWalking() || !isWalkDragging) return;
  if(lookTouches.has(e.pointerId)) {
    lookTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(mode==='third' && lookTouches.size>=2) {
      const [a,b]=lookTouches.values();
      const d=Math.hypot(a.x-b.x,a.y-b.y);
      if(lastPinchDist>10 && d>10) requestedBoom=clampBoom(requestedBoom*lastPinchDist/d);
      lastPinchDist=d;
      if(e.pointerId===lookPointerId) { lastMouseX=e.clientX; lastMouseY=e.clientY; }
      return;
    }
  }
  if(e.pointerId!==lookPointerId) return;
  const dx=e.clientX-lastMouseX, dy=e.clientY-lastMouseY;
  lastMouseX=e.clientX; lastMouseY=e.clientY;
  const sense=e.pointerType==='touch' ? .0047 : .0039;
  lookReleasedUntil=performance.now()+1200;
  walkYaw=Math.atan2(Math.sin(walkYaw-dx*sense),Math.cos(walkYaw-dx*sense));
  walkPitch=Math.max(mode==='third' ? -.86 : -1.05,Math.min(mode==='third' ? .49 : 1.15,walkPitch-dy*sense*.88));
});
function endLookDrag(e) {
  lookTouches.delete(e.pointerId);
  lastPinchDist=0;
  if(e.pointerId!==lookPointerId) return;
  const next=lookTouches.entries().next();
  if(!next.done) {
    const [id, at]=next.value; lookPointerId=id;
    lastMouseX=at.x; lastMouseY=at.y;
  } else { lookPointerId=null; isWalkDragging=false; }
}
window.addEventListener('pointerup',endLookDrag);
window.addEventListener('pointercancel',endLookDrag);
canvas.addEventListener('lostpointercapture',endLookDrag);
canvas.addEventListener('wheel',e=>{
  if(mode!=='third'||e.ctrlKey||e.metaKey) return;
  e.preventDefault();
  const delta=e.deltaY*(e.deltaMode===1 ? 17 : e.deltaMode===2 ? 240 : 1);
  requestedBoom=clampBoom(requestedBoom*Math.exp(THREE.MathUtils.clamp(delta,-180,180)*.0016));
},{passive:false});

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
  if (!isWalking() || joyPointerId !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
  e.preventDefault();
  e.stopPropagation();
  joyPointerId = e.pointerId;
  try { joyBase.setPointerCapture?.(e.pointerId); } catch (_) { /* Synthetic pointers may lack capture. */ }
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
joyBase.addEventListener('lostpointercapture', resetJoystick);

btnSprint.addEventListener('click', (e) => {
  e.stopPropagation();
  if(transport!=='walk')return;
  mobileSprint = !mobileSprint;
  btnSprint.classList.toggle('active', mobileSprint);
  btnSprint.setAttribute('aria-pressed', String(mobileSprint));
});
btnJump.addEventListener('click', (e) => {
  e.stopPropagation();
  if(transport==='walk') startWalkJump(); else setTransport('walk');
});
btnSprint.addEventListener('pointerdown',e=>{
  if(transport==='walk')return;
  e.preventDefault();mobileBrake=true;btnSprint.setAttribute('aria-pressed','true');
  try {btnSprint.setPointerCapture?.(e.pointerId);} catch (_) {}
});
for(const key of ['pointerup','pointercancel','lostpointercapture'])btnSprint.addEventListener(key,()=>{
  if(transport!=='walk'){mobileBrake=false;btnSprint.setAttribute('aria-pressed','false');}
});

const movementCodes = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight',
]);
function controlsOwnKeyboard(target) {
  return target instanceof Element && !!target.closest('input,textarea,select,button,a,[contenteditable]:not([contenteditable="false"]),[role=slider],[role=menuitem]');
}
window.addEventListener('keydown', e => {
  // Let all text inputs, sliders, buttons and browser shortcuts own their keys.
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||controlsOwnKeyboard(e.target)) return;
  if(movementCodes.has(e.code)) {
    keys.add(e.code);
    if(e.code.startsWith('Arrow')) e.preventDefault();
  }
  if(e.code==='Space' && isWalking()) {
    e.preventDefault();
    if(transport==='walk') {if(!e.repeat) startWalkJump();}
    else keys.add('Space');
  }
  if(!e.repeat&&['KeyB','KeyC','KeyX'].includes(e.code)) {
    e.preventDefault();setTransport(e.code==='KeyB'?'bike':e.code==='KeyC'?'car':'walk');
  }
  if(e.code==='KeyV' && !e.repeat) {
    e.preventDefault();
    setMode(mode==='third'?'walk':mode==='walk'?'orbit':'third');
  }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
document.addEventListener('focusin',e=>{
  if(controlsOwnKeyboard(e.target)) keys.clear();
});
canvas.addEventListener('blur',()=>keys.clear());
window.addEventListener('blur',resetRoamInput);
document.addEventListener('visibilitychange',()=>{ if(document.hidden) resetRoamInput(); });

// Notes describe evidence for exterior 3D representation, never real-time access policy.
const LANDMARK_EVIDENCE = {
  south_road: '主教南侧 · 一条曲江路车行大道和两条步行小道。南侧浅灰步道按用户指正与双底图补齐；尺度为影像估计。',
  gemflower: '宝石花“一站式”学生社区 · 用户确认了这一组的名称；官网有实景，楼翼实际连通方式仍待核，未改模型。',
  tree_tunnel_v30: "用户实拍及定位标注 · 局部尺寸为估计",
  qinghua_louver_v30: "清华阁外墙 · 保留横向格栅与顶部方孔；仅有一道围墙",
  hall_shops_v30: "营业厅与花店、两排窗按实拍；上层进深为估计",
  v30_qinghua_route: "用户实拍定位 · 路幅与走向保持，沿街立面身份未逐栋确认",
  main_zebra_v30: "斑马线按卫星图与用户实拍匹配，黑色车道止于广场外；相邻楼号未核定",
  main_bollards_v30: "石球按实地指正移至远端横向道路的广场侧，纵向错误车道已移除。",
  central_link_v30: "两翼相连按用户标注和已有影像确认；连廊高度和窗格为估计，首层保留通行",
  future_hall_gate: "未来客厅建筑北门，不是校园北大门。依实拍重做白色波浪格栅、退入式门洞与台阶，尺寸为估计。",
  main_podium: "主教北侧入口的石材基座、台阶、圆柱和雨棚按实拍细化，保留原主塔及道路。",
  main_plaza_detail: '主教广场 · 保留圆形铺装，按实拍修正北侧斑马线与西侧石球行列。',
  lecture11: "校方资料确认是石油报告厅。按实拍细化灰色外墙、红檐、圆窗、拱门和外台阶。未重做整栋。",
  qinghua_inner_three: "本轮只补实拍可定位的5号楼内侧斜撑雨棚和台阶。石门柱、7号楼及旧入口保持原样。",
  teaching13_entry: "13教 C区侧入口 · 按实拍补齐门槛、浅台阶和低顶，保留教学楼原体量。",
  teaching13_hall: "13教首层通廊 · 红砖柱、灰石柱脚、暗格顶和条灯按现场照片细化。",
  route13_road: "新民路13教前 · 按照片和可辨认的卫星图校对路面、路沿与铺装，未确定路段不作推断。",
  teaching14_gallery: "14教西侧连廊 · 依据实拍校对高挑首层、白色开放楼廊与红砖楼梯塔。",
  gate: '北大门 · 校方资料核对位置，保留现有门楼轮廓',
  gate_east1: '东一门 · 实拍核对门柱、平顶梁和校名；尺寸为模型估计',
  gate_east2: '东二门（原南门） · 2023 年竣工资料与实拍交叉核对',
  gate_west1: '西一门 · 校图与卫星对照开口和屋盖，正立面形式待实拍',
  gate_west2: '西二门 · 已重对两股道路及铺地位置；低石牌、蓝柱小门房按实拍重建',
  east1_history: '江汉石油学院题字石 · 从校外面朝东一门的左侧；校方公告、用户指位与街景照片相符，离门距离为估计',
  qinghuage: '清华阁宿舍区 · 5 栋、7 栋相邻立面和入口按现场照片细化，建筑尺度沿用模型估计',
  qinghua_entry: '清华阁入口 · 石墙竖题、黑色铁门和 5/7 栋相邻立面按现场照片简化建模',
  qinghua_yard: '清华阁庭院 · 透空横格栅、灰砖铺地和自行车停车带按照片参考，尺寸为估计',
  stadium: '北区田径场 · 南入口与低铁栏参考实景，未能核实的边段采用卫星估计',
  sw_stadium: '滨江田径场 · 沿可辨场界补围栏，未把邻近球场的高网当整个跑道围网',
  future_wall: '清华阁外墙 · 白色方柱与水平镂空；位置按实拍，尺度为估计',
  science_access: '大友未来客厅周边 · 按标注红线校对通行与铺装，不把楼缝误画成道路',
  future_hall_front: '未来客厅 · 保留主体、北门与屋面；邻楼店面及带栏窗按现场照片修正。',
};
const evidenceLine = document.getElementById('evidence-line');
function flyToLandmark(key) {
  const lm = framing(key);
  if (!lm) return;
  const cut = ['south_road','gemflower','tree_tunnel_v30','qinghua_louver_v30','hall_shops_v30','v30_qinghua_route','main_zebra_v30','main_bollards_v30','central_link_v30','future_hall_gate','main_podium','main_plaza_detail','lecture11','qinghua_inner_three','teaching13_entry','teaching13_hall','route13_road','teaching14_gallery','atrium13','teaching13','pond','east_street','east_courts'].some(v => v === key || v === currentView);
  currentView = key;
  evidenceLine.textContent = LANDMARK_EVIDENCE[key] || '';
  evidenceLine.hidden = !LANDMARK_EVIDENCE[key];
  controls.maxPolarAngle = Math.PI * (['tree_tunnel_v30','qinghua_louver_v30','hall_shops_v30','v30_qinghua_route','main_zebra_v30','main_bollards_v30','central_link_v30','future_hall_gate','main_podium','main_plaza_detail','lecture11','qinghua_inner_three','atrium13','teaching13_entry','teaching13_hall','route13_road','teaching14_gallery'].includes(key) ? .86 : ['teaching13','east_street','pond','east_courts'].includes(key) ? .59 : .492);
  setThirdFov();
  updateRoamLocation(key);
  landmarkButtons.forEach((b) => {
    const active = (b.dataset.view || b.dataset.v31View) === key;
    b.classList.toggle('active', active);
    b.setAttribute('aria-current', active ? 'location' : 'false');
    if (active && b.closest('#landmark-bar') && b.getClientRects().length) b.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  });
  if (isWalking()) {
    resetRoamInput();
    resetWalkPose(lm);
    return;
  }
  // Cross the roof with a direct cut instead of flying through opaque floors.
  if (cut) {
    window.__flyTo(lm.pos, lm.target);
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
for (const btn of landmarkButtons) btn.addEventListener('click', e => {
  flyToLandmark(btn.dataset.view || btn.dataset.v31View);
  if (e.detail>0) canvas.focus({preventScroll:true});
});
// Fixed camera helper retained for before/after views and QA.
window.__flyTo = (pos, target) => {
  if (mode !== 'orbit') setMode('orbit',{preserveCamera:true});
  glide = null;
  camera.position.set(pos[0], pos[1], pos[2]);
  controls.target.set(target[0], target[1], target[2]);
  controls.update();
};
const _qView = _initParams.get('view');
const _bootView = _qView && LANDMARKS[_qView] ? _qView : (_startupMode === 'orbit' ? 'overview' : DEFAULT_WALK_VIEW);
currentView = _bootView;
setMode(_startupMode, {preserveCamera:true, force:true});
flyToLandmark(_bootView);
if (_startupMode === 'orbit') {
  const _lm = framing(_bootView);
  window.__flyTo(_lm.pos, _lm.target);
}

// Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  setThirdFov();
  const compact = window.innerWidth <= 768 || (isTouchCapable && window.innerWidth <= 1024);
  const pr = Math.min(window.devicePixelRatio, compact ? 1.5 : 2);
  renderer.setPixelRatio(pr);
  for (const layer of snowLayers) {
    layer.uniforms.uPixelRatio.value = pr;
  }
  renderer.setSize(window.innerWidth, window.innerHeight);
  refreshHints();
});

/* Campus continuous fly-through. Pure presentation: no world, nav or source asset edits. */
const campusTour = (() => {
  // Coordinates are the scene's actual Y-up meters, not screen coordinates.
  // Camera stays elevated; the look-at point travels independently for gentle reveals.
  const stops = [
    ['全校鸟瞰','从南上空出发，先看校园全貌',[-344,720,918],[-65,10,7]],
    [null,null,[-590,345,370],[-230,10,-30]],
    ['西区教学楼','转向 13 教与 14 教',[-503,148,-70],[-437,13,-265]],
    [null,null,[-365,78,-174],[-463,11,-239]],
    [null,null,[-315,82,-291],[-394,13,-329]],
    ['北门与校园主轴','经过北门，沿主轴向内飞',[-358,117,-493],[-171,9,-510]],
    [null,null,[-211,77,-583],[-147,7,-531]],
    ['图书馆与主教广场','从图书馆沿主轴看向广场与主教楼',[-132,76,-466],[-173,10,-387]],
    [null,null,[-103,88,-290],[-151,22,-174]],
    [null,null,[-35,92,-206],[-145,14,-168]],
    ['北区田径场','转过水塔，俯看北区操场',[61,99,-169],[62,5,-281]],
    [null,null,[154,78,-201],[76,5,-279]],
    ['未来客厅','从东侧绕过未来客厅',[264,75,-213],[305,8,-274]],
    [null,null,[363,71,-299],[304,8,-275]],
    ['东门畔池','飞越东侧水面与未来广场',[367,64,-423],[287,2,-466]],
    ['清华阁外围','掠过宿舍区外侧，不进入楼内',[284,78,-520],[207,5,-487]],
    [null,null,[379,116,-443],[270,8,-411]],
    ['东二门与南苑','沿东侧道路南行，转向南苑',[399,125,-162],[297,7,-94]],
    [null,null,[302,95,24],[194,9,41]],
    [null,null,[111,117,177],[14,8,216]],
    [null,null,[-114,115,276],[-225,9,288]],
    ['南区田径场','沿南区绕过跑道与球场',[-329,87,353],[-433,4,311]],
    [null,null,[-525,131,427],[-443,4,324]],
    ['回望校园','拉升回到全校俯瞰',[-591,280,644],[-153,10,83]],
    [null,null,[-344,720,918],[-65,10,7]],
  ];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tourCss = document.createElement('style');
  tourCss.textContent = `
#campus-tour-start{font-weight:750;color:#873d2b}
#campus-tour-start[aria-pressed=true]{background:#a34c38;color:#fff7e9}
#campus-tour-panel{position:fixed;z-index:20;left:var(--page-x);bottom:calc(var(--page-b) + var(--dock-height) + 18px);width:min(338px,calc(100vw - var(--page-x) - var(--page-r)));padding:13px 15px 12px;border-left:3px solid var(--warm);border-radius:3px 12px 12px 3px}
body[data-campus-tour] .walk-card{display:none}
.tour-meta{display:flex;justify-content:space-between;gap:8px;align-items:center;color:var(--dim);font-size:11px;font-variant-numeric:tabular-nums}
.tour-meta .eyebrow{font-size:10px}
#tour-title{font:800 23px/1.25 var(--serif);margin:5px 0 2px}
#tour-detail{color:var(--dim);font-size:12px;line-height:1.45}
#tour-progress{display:block;width:100%;height:4px;border:none;border-radius:4px;overflow:hidden;margin:10px 0 8px;background:var(--paper-wash);accent-color:var(--warm)}
#tour-progress::-webkit-progress-bar{background:var(--paper-wash)}
#tour-progress::-webkit-progress-value{background:var(--warm)}
#tour-progress::-moz-progress-bar{background:var(--warm)}
.tour-actions{display:flex;align-items:center;gap:6px}
.tour-actions button{min-height:34px;padding-inline:10px;font-size:12px}
#tour-skip[hidden]{display:none}
#tour-cut-shade{position:fixed;inset:0;z-index:17;background:#292630;opacity:0;pointer-events:none}
@media(max-width:768px),(pointer:coarse),(max-height:500px){
 #campus-tour-panel{top:calc(var(--page-y) + var(--toolbar-h) + 8px);bottom:auto;width:max-content;max-width:calc(100vw - var(--page-x) - var(--page-r));padding:7px 10px;}
 #tour-title{font-size:17px;margin:3px 0 1px}
 #tour-progress{margin:6px 0}
 #tour-detail{font-size:11px}
 .tour-actions button{min-height:42px}
}
@media(max-width:425px){.quick-dock #campus-tour-start{padding-inline:8px}.quick-dock #campus-tour-start .icon{display:none}}
@media(max-width:350px){.quick-dock button{padding-inline:6px}.quick-dock .icon{display:none}.quick-dock .dock-rule{margin-inline:0}}
@media(max-height:500px){#campus-tour-panel{max-width:min(295px,calc(100vw - var(--page-x) - var(--page-r)))}}
`;
  document.head.append(tourCss);
  const launch=document.createElement('button');
  launch.id='campus-tour-start'; launch.type='button'; launch.className='dock-mode';
  launch.setAttribute('aria-pressed','false'); launch.setAttribute('aria-controls','campus-tour-panel'); launch.disabled=true;
  launch.innerHTML='<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 18h5l4-12h5"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/></svg><span>全校巡游</span>';
  document.querySelector('.quick-dock [data-v31-mode="third"]').before(launch);
  const panel=document.createElement('section');
  panel.id='campus-tour-panel';panel.className='hud-card';panel.hidden=true;
  panel.setAttribute('aria-label','全校巡游控制');
  panel.innerHTML='<div class="tour-meta"><span class="eyebrow">全校巡游 · CAMPUS TOUR</span><span id="tour-counter" aria-hidden="true"></span></div><h2 id="tour-title" aria-live="polite"></h2><p id="tour-detail"></p><progress id="tour-progress" aria-label="巡游进度" max="1" value="0"></progress><div class="tour-actions"><button id="tour-pause" type="button" class="capsule capsule-ink">暂停</button><button id="tour-skip" type="button" class="capsule capsule-paper" hidden>下一站</button><button id="tour-exit" type="button" class="capsule capsule-paper">退出巡游</button></div>';
  document.body.append(panel);
  const shade=document.createElement('div');
  shade.id='tour-cut-shade';shade.setAttribute('aria-hidden','true');document.body.append(shade);
  const title=panel.querySelector('#tour-title'), detail=panel.querySelector('#tour-detail');
  const counter=panel.querySelector('#tour-counter'), progress=panel.querySelector('#tour-progress');
  const pause=panel.querySelector('#tour-pause'), skip=panel.querySelector('#tour-skip'), quit=panel.querySelector('#tour-exit');
  const position=new THREE.Vector3(), target=new THREE.Vector3();
  const duration=102, startFade=.44, intro=.75, outro=1.45;
  let route, active=false, paused=false, stageMode=false, elapsed=0, entering=0;
  let lastChapter=-1, lastProgress=-1, reason='idle', primed=false, startedOrbit=false;
  const clamp=THREE.MathUtils.clamp;
  const fmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
  const smoother=x=>x*x*x*(x*(x*6-15)+10);
  function buildRoute(aspect) {
    const p=stops.map(s=>new THREE.Vector3(...s[2]));
    const t=stops.map(s=>new THREE.Vector3(...s[3]));
    if(aspect<.82) {
      p[0].set(-233,1050,897); p[p.length-1].copy(p[0]);
      t[0].set(-65,4,7);t[t.length-1].copy(t[0]);
    }
    const eye=new THREE.CatmullRomCurve3(p,false,'centripetal');
    const aim=new THREE.CatmullRomCurve3(t,false,'centripetal');
    const n=2048, lengths=eye.getLengths(n), size=lengths[n];
    // Fixed 2k-station lookup, with slack at points of interest. Slow down locally
    // around the low passes and avoid instantaneous speed jumps between chapters.
    const zones=[{t:3.4,w:1.5,k:1.02},{t:7.9,w:1.6,k:1.0},{t:11.5,w:1.1,k:.9},
                 {t:14.5,w:1.15,k:1.16},{t:18.6,w:1.25,k:.8},{t:21.4,w:1.12,k:1.08}];
    const times=[0], v0=new THREE.Vector3(), v1=new THREE.Vector3(), obs=new THREE.Vector3();
    aim.getPoint(0,v0).sub(p[0]).normalize();
    for(let i=1;i<=n;i++) {
      const at=(i-.5)*(stops.length-1)/n;
      const slow=1+zones.reduce((a,v)=>a+v.k*Math.exp(-((at-v.t)**2)/(2*v.w*v.w)),0);
      eye.getPoint(i/n,obs);
      aim.getPoint(i/n,v1).sub(obs).normalize();
      const angularDistance=v1.angleTo(v0)*210;
      times[i]=times[i-1]+Math.hypot((lengths[i]-lengths[i-1])*slow,angularDistance);
      v0.copy(v1);
    }
    const nearest=(arr,v)=>{ let lo=0,hi=n;while(lo+1<hi){const m=(lo+hi)>>1;if(arr[m]<v)lo=m;else hi=m;}return [lo,hi]; };
    const travel=duration-intro-outro;
    const k=.085; // cubic speed-ramp over the first and last 8.5% of motion.
    const rampIntegrate=(x)=>x*x*x*(1-.5*x);
    function easing(x) {
      if(x<=0)return 0;if(x>=1)return 1;
      if(x<k)return k*rampIntegrate(x/k)/(1-k);
      if(x>1-k)return 1-k*rampIntegrate((1-x)/k)/(1-k);
      return (x-k/2)/(1-k);
    }
    function parameter(sec) {
      const targetTime=easing((sec-intro)/travel)*times[n];
      const [l,h]=nearest(times,targetTime), f=clamp((targetTime-times[l])/(times[h]-times[l]||1),0,1);
      return (l+f)/n;
    }
    const chapters=stops.flatMap((v,i)=>v[0]?[{name:v[0],note:v[1],key:i/uMax(),pose:Math.min(1,(i+.22)/uMax())}]:[]);
    function uMax(){return stops.length-1;}
    function at(sec,outP,outT) {
      const u=parameter(sec); eye.getPoint(u,outP); aim.getPoint(u,outT);
      return u;
    }
    function chapterAt(u) {
      let hit=0;
      for(let j=1;j<chapters.length;j++) if(u>=chapters[j].key-.012)hit=j;
      return hit;
    }
    return {at,chapters,chapterAt,eye,aim,distance:size};
  }
  function renderHud(u) {
    const state=stageMode ? Number(elapsed) : route.chapterAt(u);
    if(lastChapter!==state) {
      const c=route.chapters[state]; title.textContent=c.name; detail.textContent=c.note;
      lastChapter=state;
      skip.textContent=state>=route.chapters.length-1?'结束巡游':'下一站';
    }
    const p=stageMode ? (state+1)/route.chapters.length : elapsed/duration;
    const step=Math.floor(p*1000);
    if(lastProgress!==step) {
      progress.value=p;
      counter.textContent=stageMode?(state+1)+' / '+route.chapters.length:fmt(elapsed)+' / '+fmt(duration);
      lastProgress=step;
    }
  }
  function syncCamera(u) {
    camera.position.copy(position);
    controls.target.copy(target);
    camera.lookAt(target);
    // A wider portrait lens without animated zoom; keep it steady in either orientation.
    const lens=camera.aspect<.82?66:51;
    if(Math.abs(camera.fov-lens)>.001) { camera.fov=lens;camera.updateProjectionMatrix(); }
    renderHud(u);
  }
  function shot() {
    if(stageMode) {
      const p=route.chapters[elapsed].pose;
      route.eye.getPoint(p,position); route.aim.getPoint(p,target); syncCamera(p);
    } else {const u=route.at(elapsed,position,target);syncCamera(u);}
  }
  function closePanels() {
    const d=document.getElementById('landmark-drawer'), toggle=document.getElementById('landmark-toggle');
    d.hidden=true; toggle.setAttribute('aria-expanded','false');
    document.getElementById('mode-menu').hidden=true;
    document.getElementById('mode-toggle').setAttribute('aria-expanded','false');
    setControlsOpen(false);
  }
  function open() {
    if(launch.disabled||active)return;
    active=true; paused=false;stageMode=reduced.matches; elapsed=0; entering=0; lastChapter=-1;lastProgress=-1;
    primed=false;startedOrbit=false;reason='started';
    route=buildRoute(camera.aspect);
    glide=null;
    resetRoamInput();
    // Choosing a new aerial sequence from walking transitions under a short dark dissolve.
    if(mode==='orbit') controls.enabled=false;
    panel.hidden=false;launch.setAttribute('aria-pressed','true');
    pause.hidden=stageMode;pause.textContent='暂停';skip.hidden=!stageMode;
    document.body.dataset.campusTour=stageMode?'stops':'flying';
    closePanels();
    renderHud(0);
    if(stageMode){entering=startFade;prime();shot();skip.focus({preventScroll:true});}
    else pause.focus({preventScroll:true});
  }
  function prime() {
    primed=true; startedOrbit=true;
    setMode('orbit',{preserveCamera:true});
    glide=null; controls.enabled=false;
    closePanels();
    currentView='overview'; controls.maxPolarAngle=Math.PI*.492;
    updateRoamLocation('overview');
    for(const b of landmarkButtons) {
      const match=(b.dataset.view||b.dataset.v31View)==='overview';
      b.classList.toggle('active',match);
      b.setAttribute('aria-current',match?'location':'false');
    }
    evidenceLine.hidden=true;
    // Clear any residual OrbitControls damping from the previous manual interaction.
    const damping=controls.enableDamping;
    controls.enableDamping=false; controls.update(); controls.enableDamping=damping;
    shot();
  }
  function stop(why='exit',focus=false) {
    if(!active)return;
    active=false;paused=false;reason=why;
    delete document.body.dataset.campusTour;
    panel.hidden=true;
    launch.setAttribute('aria-pressed','false');
    shade.style.opacity='0';
    controls.enabled=mode==='orbit';
    // Preserve the exact image/FOV on handoff; a future landmark or normal mode switch sets its own lens.
    if(focus) canvas.focus({preventScroll:true});
  }
  function switchPause() {
    if(!active||stageMode)return;
    if(!primed) { entering=startFade;prime();shade.style.opacity='0';}
    paused=!paused;
    pause.textContent=paused?'继续':'暂停';
    document.body.dataset.campusTour=paused?'paused':'flying';
  }
  function tick(dt) {
    if(!active)return false;
    if(document.hidden)return startedOrbit;
    if(!primed || entering<startFade) {
      entering=Math.min(startFade,entering+dt);
      shade.style.opacity=String(entering<startFade/2 ? smoother(entering/(startFade/2)) : 1-smoother((entering-startFade/2)/(startFade/2)));
      if(!primed&&entering>=startFade/2) prime();
      return startedOrbit;
    }
    if(!stageMode&&!paused) {
      elapsed=Math.min(duration,elapsed+dt);
      shot();
      if(elapsed>=duration) stop('finished',true);
    } else if(primed && document.body.dataset.campusTour) shot();
    return startedOrbit;
  }
  launch.addEventListener('click',()=>active?stop('button',true):open());
  pause.addEventListener('click',switchPause);
  quit.addEventListener('click',()=>stop('exit',true));
  skip.addEventListener('click',()=>{
    if(!active||!stageMode)return;
    if(elapsed+1>=route.chapters.length){stop('finished',true);return;}
    ++elapsed;shot();
  });
  for(const type of ['pointerdown','wheel'])canvas.addEventListener(type,()=>stop(type),{capture:true,passive:true});
  document.addEventListener('click',e=>{
    if(!active||!(e.target instanceof Element)||e.target.closest('#campus-tour-panel,#campus-tour-start'))return;
    if(e.target.closest('[data-view],[data-v31-view],[data-mode],[data-v31-mode],[data-v31-action="reset-roam"],[data-v31-action="exit-roam"],[data-open-map]')) stop('manual');
  },true);
  window.addEventListener('keydown',e=>{
    if(!active||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    const target=e.target, control=target instanceof Element;
    if(e.code==='Escape') {stop('escape',true);e.preventDefault();e.stopImmediatePropagation();return;}
    if(control&&target.closest('input,select,textarea,[contenteditable]'))return;
    if(e.code==='Space'&&(!controlsOwnKeyboard(target)||target===pause)) {
      if(!stageMode&&!e.repeat) switchPause();
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if(movementCodes.has(e.code)||['KeyV','KeyB','KeyC','KeyX'].includes(e.code)) {
      const fromTour=control&&!!target.closest('#campus-tour-panel,#campus-tour-start');
      if(controlsOwnKeyboard(target)&&!fromTour)return;
      stop('keyboard',fromTour);
      if(fromTour&&movementCodes.has(e.code)) {keys.add(e.code);e.preventDefault();}
      else if(fromTour&&!e.repeat) {
        if(e.code==='KeyV')setMode('third');
        else if(e.code==='KeyB'||e.code==='KeyC')setTransport(e.code==='KeyB'?'bike':'car');
      }
    }
  },true);
  reduced.addEventListener?.('change',()=>{ if(active&&reduced.matches) stop('motion-preference',true); });
  window.addEventListener('resize',()=>{if(active&&primed)shot();});
  const loading=document.getElementById('loading-overlay');
  const watch=new MutationObserver(()=>{if(loading.classList.contains('done')){launch.disabled=false;watch.disconnect();}});
  if(loading.classList.contains('done'))launch.disabled=false;
  else watch.observe(loading,{attributes:true,attributeFilter:['class']});
  if(_initParams.get('tourqa')==='1')window.__campusTourQA={
    state:()=>({active,paused,stageMode,elapsed,reason,chapter:title.textContent,duration,
      camera:camera.position.toArray(),target:controls.target.toArray(),controls:controls.enabled,mode}),
    sample:(secs,aspect=camera.aspect)=>{
      const r=buildRoute(aspect),p=new THREE.Vector3(),t=new THREE.Vector3();
      return secs.map(s=>{const u=r.at(s,p,t);return [s,p.toArray(),t.toArray(),r.chapters[r.chapterAt(u)].name];});
    },
    landmarks:()=>stops.filter(s=>s[0]).map(s=>s[0]),
    seek:sec=>{if(active&&!stageMode){entering=startFade;if(!primed)prime();elapsed=clamp(sec,0,duration);shade.style.opacity='0';shot();}},
  };
  return {tick};
})();


// Main loop
const hudFps = document.getElementById('hud-fps');
const hudPos = document.getElementById('hud-pos');
const clock = new THREE.Clock();
const fwd = new THREE.Vector3();
const right = new THREE.Vector3();
const moveVec = new THREE.Vector3();
let fpsAcc = 0;
let fpsFrames = 0;
document.addEventListener('visibilitychange', () => {
  fpsAcc = 0;
  fpsFrames = 0;
  clock.getDelta();
});
const shadowDirection = new THREE.Vector3();
const campusShadowState = { x: Infinity, y: Infinity, z: Infinity, time: '', mode: '', span: 0 };

function animate() {
  requestAnimationFrame(animate);
  const rawDt = clock.getDelta();
  const dt = Math.min(0.05, rawDt);
  grassTime.value += dt;
  snowUniforms.uSnowTime.value += dt;
  snowUniforms.uSnowCamPos.value.copy(camera.position);

  const tourDriving = campusTour.tick(dt);
  if (glide && !tourDriving) {
    glide.t += dt;
    const u = Math.min(1, glide.t / glide.dur);
    const e = 1 - Math.pow(1 - u, 3);
    camera.position.lerpVectors(glide.p0, glide.p1, e);
    controls.target.lerpVectors(glide.t0, glide.t1, e);
    if (u >= 1) glide = null;
  }

  // Grounded movement reuses the exact v30 footprint/pond/stair integrator.
  // Navigation coordinates follow PLAYER feet, never the trailing camera.
  const walking = isWalking();
  const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || (walking && mobileSprint);
  const localPond = walking && nearPond(walkFeet.x,walkFeet.z);
  const spd = walking ? (localPond ? (sprint ? 3.65 : 1.9) : (sprint ? 5.9 : 2.65)) : (sprint ? 240 : 95);
  if (walking) fwd.set(-Math.sin(walkYaw),0,-Math.cos(walkYaw));
  else {
    camera.getWorldDirection(fwd);
    fwd.y=0;
    if(fwd.lengthSq()>.0001) fwd.normalize();
  }
  right.crossVectors(fwd,THREE.Object3D.DEFAULT_UP).normalize();
  moveVec.set(0,0,0);
  if(keys.has('KeyW')||keys.has('ArrowUp')) moveVec.add(fwd);
  if(keys.has('KeyS')||keys.has('ArrowDown')) moveVec.sub(fwd);
  if(keys.has('KeyD')||keys.has('ArrowRight')) moveVec.add(right);
  if(keys.has('KeyA')||keys.has('ArrowLeft')) moveVec.sub(right);
  if(walking && Math.hypot(joyX,joyY)>.1) {
    moveVec.addScaledVector(fwd,-joyY);
    moveVec.addScaledVector(right,joyX);
  }
  if(moveVec.lengthSq()>1) moveVec.normalize();
  moveVec.multiplyScalar(spd);

  if(tourDriving) {
    // Aerial sequence owns the camera until manual input takes it back.
  } else if(!walking) {
    if(moveVec.lengthSq()>0) {
      glide=null;
      camera.position.addScaledVector(moveVec,dt);
      controls.target.addScaledVector(moveVec,dt);
    }
    let dy=0;
    if(keys.has('KeyE')) dy+=spd*.75*dt;
    if(keys.has('KeyQ')) dy-=spd*.75*dt;
    if(dy!==0) {
      glide=null;
      camera.position.y=Math.max(2.5,camera.position.y+dy);
      controls.target.y=Math.max(0,controls.target.y+dy);
    }
    controls.update();
  } else if (vehicleState && transport!=='walk') {
    const throttle=THREE.MathUtils.clamp(Number(pressUp())-Number(pressDown())+(Math.abs(joyY)>.09?-joyY:0),-1,1);
    const steer=THREE.MathUtils.clamp(Number(pressRight())-Number(pressLeft())+(Math.abs(joyX)>.09?joyX:0),-1,1);
    const brake=keys.has('Space')||mobileBrake;
    vehicleState.brake=brake;
    vehicleMotion.step(transport,vehicleState,{dt,throttle,steer,brake});
    const {x,z,heading,speed}=vehicleState;
    walkBaseY=walkGround(x,z);walkFeet.set(x,walkBaseY,z);walkHeading=heading;walkSpeed=Math.abs(speed);
    if(Math.abs(speed)>.35 && !isWalkDragging && performance.now()>lookReleasedUntil) {
      const delta=Math.atan2(Math.sin(heading-walkYaw),Math.cos(heading-walkYaw));
      walkYaw+=delta*(1-Math.exp(-dt*4));
    }
    syncWalkCamera(dt);syncAvatar(dt);syncBikeSpeed();updateRoamStatus(vehicleStatus());
  } else {
    const hasIntent=moveVec.lengthSq()>.01;
    walkVelocity.lerp(moveVec,1-Math.exp(-dt*(hasIntent?13:24)));
    if(walkVelocity.lengthSq()<.0009) walkVelocity.set(0,0,0);
    const oldX=walkFeet.x, oldZ=walkFeet.z;
    if(walkVelocity.lengthSq()>0) {
      const [x,z]=moveWalker(oldX,oldZ,walkVelocity.x*dt,walkVelocity.z*dt);
      walkFeet.x=x; walkFeet.z=z;
    }
    const dx=walkFeet.x-oldX, dz=walkFeet.z-oldZ;
    walkSpeed=dt>0 ? Math.hypot(dx,dz)/dt : 0;
    if(walkSpeed>.13) {
      const desired=Math.atan2(-dx,-dz);
      const delta=Math.atan2(Math.sin(desired-walkHeading),Math.cos(desired-walkHeading));
      walkHeading+=delta*(1-Math.exp(-dt*13));
    }
    [walkJump,walkVelY]=advanceWalkerJump(walkJump,walkVelY,dt);
    const exactGround=walkGround(walkFeet.x,walkFeet.z);
    // Feet must not cut into stairs; easing downhill prevents camera jolts.
    walkBaseY=Math.max(exactGround,walkBaseY+(exactGround-walkBaseY)*(1-Math.exp(-dt*20)));
    if(walkJump>0) {
      const eye=mode==='walk'?WALK_EYE_HEIGHT:1.76;
      collisionHead.set(walkFeet.x,walkBaseY+eye,walkFeet.z);
      const headroom=walkClearance.distance(collisionHead,collisionUp,walkJump+.13);
      if(headroom<walkJump+.129) {
        walkJump=Math.max(0,headroom-.13);
        walkVelY=Math.min(0,walkVelY);
      }
    }
    walkFeet.y=walkBaseY+walkJump;
    syncWalkCamera(dt);
    syncAvatar(dt);
    updateRoamStatus(walkJump>0||walkVelY>0?'跳跃':walkSpeed<.16?'站立':sprint?'奔跑':'行走');
  }
  camera.getWorldDirection(fwd);
  for(const layer of snowLayers) {
    layer.uniforms.uCamPos.value.copy(camera.position);
    layer.uniforms.uCamFwd.value.copy(fwd);
    layer.uniforms.uAltScale.value=THREE.MathUtils.clamp(1+Math.max(0,camera.position.y-35)*layer.altScaleFactor,1,3.2);
  }

  // Use a close near-plane only while walking; retain depth precision for aerial.
  const targetNear = mode==='third' ? .115 : mode==='walk' ? (transport==='car'?.15:.24) : ['pond','atrium13'].includes(currentView) ? .16 : camera.position.y>120 ? 2.2 : 1;
  const targetFar = isWalking() ? 4200 : 11000;
  if (Math.abs(camera.near-targetNear)>.04 || camera.far!==targetFar) {
    camera.near=targetNear;
    camera.far=targetFar;
    camera.updateProjectionMatrix();
  }
  // Cache the static campus map, and scope it for sharper eye-level shadow edges.
  const pSun = TIME_PRESETS[currentTime];
  const sDir = shadowDirection.set(...pSun.sunPos).normalize();
  const focus = mode === 'orbit' ? controls.target : walkFeet;
  updateCampusShadows(campusShadowState, sunLight, scene, focus, sDir, mode,
    camera.position.distanceTo(controls.target), isMobile, currentTime);
  pondReflection.update(dt, currentTime + "/" + currentWeather);
  renderer.render(scene, camera);
  drawBuildingNumbers();

  // Measure real elapsed time, not the capped simulation delta.
  if (rawDt > 0 && !document.hidden) {
    fpsFrames++;
    fpsAcc += rawDt;
  }
  if (fpsAcc >= 0.3) {
    const fps = Math.round(fpsFrames / fpsAcc);
    hudFps.textContent = `${fps} FPS`;
    const shownPos = isWalking() ? walkFeet : camera.position;
    hudPos.textContent = `X ${Math.round(shownPos.x)}  Z ${Math.round(shownPos.z)}`;
    fpsFrames = 0;
    fpsAcc = 0;
  }
}
animate();
