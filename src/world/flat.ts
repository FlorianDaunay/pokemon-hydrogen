/** Dessin des personnages et de leurs effets : toujours a plat, cales sur les pixels. */
import * as THREE from 'three';

/** Inclinaison de la camera vers le sol. */
export const PITCH = 0.92;
/** Taille de l'image, en pixels reels, et nombre de pixels reels par pixel de sprite (toujours entier). */
export const view = { size: { value: new THREE.Vector2(1, 1) }, zoom: { value: 1 } };

/**
 * Taille constante, calee sur les pixels : la perspective ne deforme jamais un personnage.
 * Seule sa profondeur reste celle d'un plan vertical, pour passer correctement devant ou derriere le decor.
 */
export function flat(this: THREE.Material, shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.uniforms.viewSize = view.size;
  shader.uniforms.viewZoom = view.zoom;
  shader.vertexShader = 'uniform vec2 viewSize;\nuniform float viewZoom;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    vec4 foot = projectionMatrix * modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec2 size = vec2(modelMatrix[0][0], modelMatrix[1][1] * ${Math.cos(PITCH).toFixed(6)});
    vec2 at = floor((foot.xy / foot.w * 0.5 + 0.5) * viewSize + 0.5) + floor(position.xy * size * viewZoom + 0.5);
    gl_Position = vec4(at / viewSize * 2.0 - 1.0, gl_Position.z / gl_Position.w, 1.0);`);
}

/** Petit plan vertical pose sur ses pieds. `w` et `h` en pixels de sprite. */
export function plate(map: THREE.Texture | null, color: number, w: number, h: number, soft = false): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map, color, alphaTest: soft ? 0 : 0.5, transparent: soft, depthWrite: !soft }));
  m.material.onBeforeCompile = flat;
  m.frustumCulled = false;
  m.scale.set(w, h / Math.cos(PITCH), 1);
  return m;
}
