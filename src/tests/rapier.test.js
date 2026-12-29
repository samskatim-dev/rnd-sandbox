import RAPIER from '@dimforge/rapier3d-compat';

export async function run() {
  const t0 = performance.now();
  await RAPIER.init();
  const initMs = performance.now() - t0;

  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.createCollider(RAPIER.ColliderDesc.cuboid(10, 0.1, 10).setTranslation(0, -0.1, 0));

  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 5, 0));
  world.createCollider(RAPIER.ColliderDesc.ball(0.5).setRestitution(0.1), body);

  const s0 = performance.now();
  for (let i = 0; i < 300; i++) world.step();
  const stepMs = (performance.now() - s0) / 300;
  const p = body.translation();

  // Kinematic character controller (same path the starter uses)
  const controller = world.createCharacterController(0.02);
  controller.enableAutostep(0.5, 0.2, true);
  controller.enableSnapToGround(0.5);
  const kBody = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(2, 2, 0));
  const kCol = world.createCollider(RAPIER.ColliderDesc.capsule(0.5, 0.3), kBody);
  let movedY = 0;
  for (let i = 0; i < 120; i++) {
    controller.computeColliderMovement(kCol, { x: 0, y: -0.05, z: 0 });
    const mv = controller.computedMovement();
    const cur = kBody.translation();
    kBody.setNextKinematicTranslation({ x: cur.x + mv.x, y: cur.y + mv.y, z: cur.z + mv.z });
    world.step();
    movedY = mv.y;
  }
  const kp = kBody.translation();

  return {
    ok: Math.abs(p.y - 0.5) < 0.2 && Math.abs(kp.y - 1.3) < 0.25,
    initMs: +initMs.toFixed(1),
    stepMs: +stepMs.toFixed(3),
    ballRestY: +p.y.toFixed(3),
    capsuleRestY: +kp.y.toFixed(3),
    lastControllerMoveY: +movedY.toFixed(4),
    rapierVersion: typeof RAPIER.version === 'function' ? RAPIER.version() : null,
  };
}
