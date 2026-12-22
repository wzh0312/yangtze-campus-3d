export const model = './assets/yangtze_east_campus_v15.glb';
// Relative framing. The private GLB supplies the horizontal location of each place.
export const anchors = {
  gate: "Gate_North_Main",
  tengfei: "LANDMARK_Sculpture_TengFei",
  main_front: "LANDMARK_MainTeachingTower_16F",
  humanities: "CEN_Humanities_Red",
  teaching14: "NW_Lab_W_Colonnade",
  library: "NC_West_1_East",
  wengwenbo: "LANDMARK_Sculpture_WengWenbo",
  motto: "LANDMARK_Motto_Stone",
  geo_corridor: "LANDMARK_Geology_Corridor",
  south_road: "LANDMARK_MainTeachingTower_16F",
  east_yard: "LANDMARK_Wanpinhui_Court",
  future_plaza: "LANDMARK_Plaza_Future",
  tianyuan: "LANDMARK_Sculpture_TianYuan",
  stadium: "Stadium_NE_Main",
  sw_stadium: "Stadium_SW_South",
};

export const LANDMARKS = {
  gate: {pos: [0, 14, -49.9], target: [0, 7.5, 32.1], walk: [0, 2.1, -21.9], walkYaw: 3.141592653589793, walkPitch: 0.04},
  tengfei: {pos: [-0.5, 6.2, -15.95], target: [0, 4.52, 0], walk: [0, 2.1, -19.2], walkYaw: 3.141592653589793, walkPitch: 0.14},
  future_plaza: {pos: [8.2, 6.6, 18.4], target: [0, 4.15, 0], walk: [5.1, 2.1, 12.8], walkYaw: 0.38, walkPitch: 0.06},
  tianyuan: {pos: [5.8, 4.4, 12.85], target: [0, 3.18, 0], walk: [4.2, 2.1, 8.4], walkYaw: 0.46, walkPitch: 0.1},
  main_front: {pos: [0, 28, -134.665], target: [0, 34, 4.335], walk: [0, 2.1, -93.665], walkYaw: 3.141592653589793, walkPitch: 0.2},
  motto: {pos: [2, 3.1, 8.3], target: [0, 1.8, 0], walk: [0, 2.1, 8], walkYaw: 0, walkPitch: 0.04},
  geo_corridor: {pos: [17.9, 4.75, 1.65], target: [-1.7, 1.62, 0], walk: [8.3, 2.1, 0], walkYaw: 1.5707963267948966, walkPitch: 0.02},
  south_road: {pos: [-81, 18, 137.335], target: [0, 28, 4.335], walk: [-64, 2.1, 65.335], walkYaw: -0.95, walkPitch: 0.14},
  humanities: {pos: [-12.5, 28, 142.057], target: [-1.5, 20, -9.943], walk: [-1.5, 2.1, 63.057], walkYaw: 0, walkPitch: 0.16},
  stadium: {pos: [113.5, 82, 103.85], target: [-4.5, 4, -0.15], walk: [61.5, 2.1, 56.85], walkYaw: 1, walkPitch: -0.02},
  sw_stadium: {pos: [84.75, 57.5, 87], target: [-3.25, 4.1, 1], walk: [29.75, 2.1, 55], walkYaw: 1.15, walkPitch: 0.05},
  east_yard: {pos: [2.239, 4.6, -13.659], target: [-3.261, 2.34, 7.141], walk: [-1.161, 2.1, -12.859], walkYaw: 3.141592653589793, walkPitch: 0.08},
  overview: {pos: [-344, 720, 918], target: [-65, 10, 7], walk: [0, 2.1, 0], walkYaw: 3.141592653589793, walkPitch: 0.2},
  teaching14: {pos: [-38.41, 23, 41.81], target: [4.59, 11.7, 0.51], walk: [-11.41, 2.1, 23.31], walkYaw: -0.72, walkPitch: 0.26},
  library: {pos: [27.232, 5.75, 21.05], target: [3.832, 5.33, 23.15], walk: [21.832, 2.1, 23.15], walkYaw: 1.5707963267948966, walkPitch: 0.12},
  wengwenbo: {pos: [0.38, 2.28, 4.75], target: [0, 1.78, 0], walk: [0, 2, 5.3], walkYaw: 0, walkPitch: 0.05},
};

export const PORTRAIT = {
  overview: {pos: [-125, 1160, 945], target: [-57, 5, 0]},
  gate: {pos: [0, 15.5, -84.9], target: [0, 5.7, 1.1]},
  east_yard: {pos: [-0.161, 4.9, -16.759], target: [-11.661, 2.25, 3.741]},
  teaching14: {pos: [-28.91, 18.2, 37.31], target: [2.59, 12, 11.31]},
  library: {pos: [27.832, 6, 23.15], target: [3.832, 5, 23.15]},
  stadium: {pos: [59.5, 142, 173.85], target: [-2.5, 4, -10.15]},
  sw_stadium: {pos: [70.75, 143, 177], target: [-3.25, 4, -3]},
  humanities: {pos: [-83.5, 51, 191.057], target: [-0.5, 18.7, -0.943]},
};

export const labels = {
  gate: "北大门",
  tengfei: "腾飞雕塑",
  main_front: "主教学楼",
  humanities: "文科大楼",
  teaching14: "14号教学楼",
  library: "图书馆",
  wengwenbo: "翁文波像",
  motto: "刻字石",
  geo_corridor: "标本长廊",
  south_road: "南侧大道",
  east_yard: "万品汇",
  future_plaza: "未来广场",
  tianyuan: "天圆地方",
  stadium: "东北操场",
  sw_stadium: "西南操场",
  overview: "俯瞰全校",
};
