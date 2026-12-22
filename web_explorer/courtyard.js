export const model = './assets/courtyard.glb';
// Three.js Y is height. The horizontal plane is (Blender X, -Blender Y).
export const labels = {
  gate: '南门', pool: '环形水景', main_front: '主楼', gallery: '教学长廊',
  residences: '红砖宿舍', courtyard: '生活广场', avenue: '林荫道', overview: '全景'
};

function camera(pos, target, x, z, walkYaw = 0, walkPitch = 0.12) {
  return { pos, target, walk: [x, 2.1, z], walkYaw, walkPitch };
}

export const LANDMARKS = {
  gate: camera([12, 7, 137], [0, 4.7, 100], 0, 122),
  pool: camera([11, 5, 6], [0, 4.3, -15], 2, 3, 0.11),
  main_front: camera([21, 12.5, -8], [-3, 7.8, -62], 0, -35),
  gallery: camera([-6, 13, 14], [-50, 9, -21], -34, -6, 1.0),
  residences: camera([-49, 41, 31], [-99, 9, -22], -90, -21, 0.1),
  courtyard: camera([83, 6, -33], [96, 4, -6], 93, -24, Math.PI),
  avenue: camera([0, 5.6, 89], [0, 4.2, 0], 0, 85),
  overview: camera([118, 165, 236], [0, 2, 12], 0, 83)
};

export const PORTRAIT = {
  overview: {pos: [110, 385, 390], target: [0, 0, 0]},
  gate: {pos: [8, 9, 157], target: [0, 4, 101]},
  pool: {pos: [10, 6, 9], target: [0, 4.7, -15]},
  main_front: {pos: [-12, 20, 32], target: [-10, 7, -66]},
  residences: {pos: [-48, 43, 46], target: [-97, 9, -23]},
};
