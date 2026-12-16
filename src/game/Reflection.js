import * as THREE from "three";

/**
 * A small planar reflection for patches of smooth asphalt. The road is on
 * layer 1 in the main view only. Reuse the previous shadow map when rendering
 * this pass, which is already blurred by the roughness of the road.
 */
export class Reflection {
  constructor() {
    this.active = { value: false };
    this.target = new THREE.WebGLRenderTarget(480, 270, {
      minFilter: THREE.LinearMipmapLinearFilter,
      generateMipmaps: true,
    });
    this.camera = new THREE.PerspectiveCamera();
    this.matrix = new THREE.Matrix4();
    this.eye = new THREE.Vector3();
    this.size = new THREE.Vector2();
    this.plane = new THREE.Plane();
    this.clip = new THREE.Vector4();
    this.corner = new THREE.Vector4();
  }

  render(renderer, scene, view) {
    const { camera, matrix, eye, plane, clip, corner } = this;
    const size = renderer.getDrawingBufferSize(this.size);
    const scale = Math.min(0.38, 640 / size.x);
    this.target.setSize(
      Math.max(1, Math.ceil(size.x * scale)),
      Math.max(1, Math.ceil(size.y * scale)),
    );
    camera.position.copy(view.position);
    camera.position.y *= -1;
    view.getWorldDirection(eye);
    eye.y *= -1;
    camera.lookAt(eye.add(camera.position));
    camera.updateMatrixWorld();
    camera.projectionMatrix.copy(view.projectionMatrix);
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

    // Use the ground plane as an oblique near clipping plane. Buildings and
    // kerbs extend below grade and would otherwise reflect their undersides.
    plane.setComponents(0, 1, 0, -0.01).applyMatrix4(camera.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    corner
      .set(Math.sign(clip.x), Math.sign(clip.y), 1, 1)
      .applyMatrix4(view.projectionMatrixInverse);
    clip.multiplyScalar(2 / clip.dot(corner));
    const proj = camera.projectionMatrix.elements;
    proj[2] = clip.x;
    proj[6] = clip.y;
    proj[10] = clip.z + 1;
    proj[14] = clip.w;

    const shadows = renderer.shadowMap.autoUpdate;
    const target = renderer.getRenderTarget();
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(this.target);
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(target);
      renderer.shadowMap.autoUpdate = shadows;
    }
  }

  dispose() {
    this.target.dispose();
  }
}
