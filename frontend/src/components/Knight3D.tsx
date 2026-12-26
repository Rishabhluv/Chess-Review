import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import {
  Center,
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
  useGLTF,
} from "@react-three/drei";
 
const MODEL_URL = "/models/ivory-chess-knight.glb";
 
// The model is not Draco-compressed. Turning Draco off stops drei from
// loading a decoder from the internet.
const USE_DRACO = false;
 
const SQUARES = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((z) => ({ x, z })));
const SQUARE_SIZE = 1.15;
 
function Knight() {
  const { scene } = useGLTF(MODEL_URL, USE_DRACO);
 
  return (
    <Center top>
      <primitive object={scene} scale={1.35} rotation={[0, Math.PI / 4, 0]} />
    </Center>
  );
}
 
function Knight3D() {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
 
  return (
    <Canvas camera={{ position: [4.2, 3.3, 7.4], fov: 33 }}>
      <Suspense fallback={null}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[4, 6, 5]} intensity={1.6} />
 
        <group position={[0, -1.1, 0]}>
          <Knight />
 
          {SQUARES.map(({ x, z }) => (
            <mesh
              key={`${x}${z}`}
              position={[x * SQUARE_SIZE, -0.11, z * SQUARE_SIZE]}
            >
              <boxGeometry args={[SQUARE_SIZE, 0.2, SQUARE_SIZE]} />
              <meshStandardMaterial
                color={(x + z) % 2 === 0 ? "#3f6a50" : "#cfc6a8"}
                envMapIntensity={0.35}
                roughness={0.9}
              />
            </mesh>
          ))}
 
          <ContactShadows opacity={0.6} scale={4} blur={2} far={2} />
        </group>
 
        {}
        <Environment resolution={256}>
          <color attach="background" args={["#6f7f7c"]} />
          <Lightformer intensity={3} position={[0, 5, 0]} scale={[8, 8, 1]} />
          <Lightformer intensity={2} position={[5, 1, 3]} scale={[4, 6, 1]} />
          <Lightformer intensity={1} position={[-5, 1, 1]} scale={[4, 6, 1]} />
        </Environment>
 
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate={!reducedMotion}
          autoRotateSpeed={0.7}
          minPolarAngle={0.6}
          maxPolarAngle={1.45}
        />
      </Suspense>
    </Canvas>
  );
}
 
useGLTF.preload(MODEL_URL, USE_DRACO);
 
export default Knight3D;