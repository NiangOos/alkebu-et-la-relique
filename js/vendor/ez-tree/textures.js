// Alkebu's stand-in for ez-tree's textures.js: the original imports every texture through a bundler.
// Here only the files Alkebu ships are loaded, from assets/ez-tree/, and only when asked for.
// Alkebu builds its own materials (grey until the relic is freed, its own wind), so the generator's
// materials mostly go unused: a texture it asks for and Alkebu does not ship comes back as null.
import * as THREE from 'three';

const FILES = {
  bark: {
    oak: { color: 'assets/ez-tree/oak_color_1k.jpg', normal: 'assets/ez-tree/oak_normal_1k.jpg' },
    willow: { color: 'assets/ez-tree/willow_color_1k.jpg', normal: 'assets/ez-tree/willow_normal_1k.jpg' },
  },
  leaves: {
    ash: 'assets/ez-tree/ash_color.png',
    aspen: 'assets/ez-tree/aspen_color.png',
  },
};

const loader = new THREE.TextureLoader();
const cache = new Map();
function load(url, srgb) {
  if (!url) return null;
  if (!cache.has(url)) {
    const t = loader.load(url);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    cache.set(url, t);
  }
  return cache.get(url);
}

export function getBarkTexture(barkType, fileType, scale = { x: 1, y: 1 }) {
  const texture = load(FILES.bark[barkType]?.[fileType], fileType === 'color');
  if (!texture) return null;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.x = scale.x;
  texture.repeat.y = 1 / scale.y;
  return texture;
}

export function getLeafTexture(leafType) {
  return load(FILES.leaves[leafType], true);
}
