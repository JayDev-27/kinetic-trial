import * as THREE from 'three';

const mint = 0x8ff7cf;
const peach = 0xffb182;

export function mountDiagram(figure, container, motionPreference) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return;

  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.append(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-5, 5, 3.4, -3.4, .1, 100);
  camera.position.set(0, 0, 15);
  const instrument = new THREE.Group();
  scene.add(instrument);
  const plane = new THREE.Group();
  plane.rotation.z = .27;
  instrument.add(plane);

  function line(points, color, opacity, dashed = false) {
    const geometry = new THREE.BufferGeometry().setFromPoints(
      points.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z))
    );
    const options = { color, opacity, transparent: opacity < 1 };
    const material = dashed
      ? new THREE.LineDashedMaterial({ ...options, dashSize: .072, gapSize: .075 })
      : new THREE.LineBasicMaterial(options);
    const segment = new THREE.Line(geometry, material);
    if (dashed) segment.computeLineDistances();
    return segment;
  }

  function ring(rx, ry, z, color, opacity) {
    const points = Array.from({ length: 129 }, (_, i) => {
      const t = i * Math.PI / 64;
      return [Math.cos(t) * rx, Math.sin(t) * ry, z];
    });
    return line(points, color, opacity);
  }

  for (const [rx, ry, z] of [[3.94, 2.11, -.18], [3.32, 1.67, 0], [2.68, 1.21, .18], [2.03, .77, .33]]) {
    plane.add(ring(rx, ry, z, 0x7495ae, .46));
  }
  plane.add(line([[-4.38, 0], [4.38, 0]], 0x91afc7, .36, true));
  plane.add(line([[0, -2.58], [0, 2.58]], 0x91afc7, .36, true));
  plane.add(line([[-3.83, -.52, .41], [3.83, -.52, .41]], mint, .72, true));

  const trace = new THREE.Group();
  trace.position.set(0, -.52, .41);
  plane.add(trace);
  const radius = .33;
  const fill = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 48),
    new THREE.MeshBasicMaterial({ color: mint, transparent: true, opacity: .24, depthWrite: false })
  );
  const target = new THREE.Group();
  const center = new THREE.Mesh(new THREE.CircleGeometry(.067, 24), new THREE.MeshBasicMaterial({ color: mint }));
  center.position.z = .014;
  target.add(fill, ring(radius, radius, .01, mint, 1), center);
  trace.add(target);

  const origin = new THREE.Group();
  origin.add(line([[-.19, 0], [.19, 0]], peach, 1), line([[0, -.19], [0, .19]], peach, 1));
  origin.position.z = .06;
  trace.add(origin);

  const trailMaterial = new THREE.MeshBasicMaterial({
    color: mint, transparent: true, opacity: .18, depthWrite: false
  });
  const capsule = new THREE.Mesh(new THREE.PlaneGeometry(1, radius * 2), trailMaterial);
  const trailOrigin = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), trailMaterial);
  trace.add(capsule, trailOrigin);

  let frame = 0;
  let lost = false;

  function draw() {
    frame = 0;
    if (lost) return;
    const bounds = container.getBoundingClientRect();
    if (bounds.width < 1 || bounds.height < 1 || bounds.bottom < 0 || bounds.top > innerHeight) return;
    const progress = Math.max(0, Math.min(1, (figure.offsetHeight * .22 - bounds.top) / (figure.offsetHeight * .77)));
    const p = motionPreference.matches ? .42 : progress;
    instrument.rotation.set(.44 + p * .64, -.26 + p * .44, -.08 + p * .23);
    target.position.x = .88 + p * 1.32;
    const length = .26 + p * 1.15;
    capsule.position.x = target.position.x - length / 2;
    capsule.scale.x = length;
    trailOrigin.position.x = target.position.x - length;
    origin.position.x = .45 + p * .81;
    renderer.render(scene, camera);
  }

  function queueDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const { width, height } = container.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    renderer.setSize(width, height, false);
    const vertical = Math.max(3.12, 4.85 * height / width);
    camera.top = vertical;
    camera.bottom = -vertical;
    camera.left = -vertical * width / height;
    camera.right = vertical * width / height;
    camera.updateProjectionMatrix();
    queueDraw();
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    figure.classList.remove('webgl');
    canvas.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    canvas.hidden = false;
    figure.classList.add('webgl');
    resize();
  });
  new ResizeObserver(resize).observe(container);
  addEventListener('scroll', queueDraw, { passive: true });
  motionPreference.addEventListener('change', queueDraw);
  figure.classList.add('webgl');
  resize();
}
