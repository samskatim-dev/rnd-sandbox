import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export async function run() {
  await MeshoptSimplifier.ready;
  const decoderReady = await Promise.race([
    MeshoptDecoder.ready.then(() => true),
    new Promise((r) => setTimeout(() => r(false), 5000)),
  ]);

  const indexed = new THREE.SphereGeometry(1, 96, 64);
  const srcIndices = new Uint32Array(indexed.index.array);
  const positions = new Float32Array(indexed.attributes.position.array);

  const t0 = performance.now();
  const [simplified, error] = MeshoptSimplifier.simplify(srcIndices, positions, 3, Math.floor(srcIndices.length * 0.2), 0.01);
  const simplifyMs = performance.now() - t0;

  // encode/decode roundtrip of a vertex buffer
  let roundtripOk = false;
  let encodedBytes = 0;
  try {
    await MeshoptEncoder.ready;
    const src = new Float32Array(positions.buffer.slice(0));
    const encoded = MeshoptEncoder.encodeVertexBuffer(src, src.length / 3, 12);
    encodedBytes = encoded.length;
    const decoded = new Float32Array(src.length);
    MeshoptDecoder.decodeVertexBuffer(new Uint8Array(decoded.buffer), src.length / 3, 12, encoded);
    roundtripOk = Math.abs(decoded[0] - src[0]) < 1e-5 && Math.abs(decoded[decoded.length - 1] - src[src.length - 1]) < 1e-5;
  } catch (e) {
    roundtripOk = false;
  }

  return {
    ok: simplified.length < srcIndices.length * 0.35 && decoderReady && roundtripOk,
    simplifierSupported: MeshoptSimplifier.supported,
    originalIndices: srcIndices.length,
    simplifiedIndices: simplified.length,
    ratio: +(simplified.length / srcIndices.length).toFixed(3),
    error: +error.toFixed(5),
    simplifyMs: +simplifyMs.toFixed(1),
    decoderReady,
    encoderRoundtrip: roundtripOk,
    encodedBytes,
  };
}
