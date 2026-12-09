
import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import {
  ContactShadows,
  Environment,
  OrbitControls,
  Center,
  useGLTF,
} from '@react-three/drei'

function KnightModel() {
  const { scene } = useGLTF('/models/ivory-chess-knight.glb')
  return (
    <Center>
      <primitive
        object={scene}
        scale={1.1}
        rotation={[0, Math.PI / 4, 0]}
      />
    </Center>
  )
}

function Scene() {
  return (
    <>
      <ambientLight intensity={0.7} />

      <directionalLight
        position={[4, 6, 5]}
        intensity={2.5}
        castShadow
      />

      <KnightModel />

      <ContactShadows
        position={[0, -1.1, 0]}
        opacity={0.5}
        scale={5}
        blur={2.5}
      />

      <Environment preset="studio" />

      <OrbitControls
        enableZoom={false}
        enablePan={false}
        enableRotate={true}
        autoRotate
        autoRotateSpeed={0.5}
        rotateSpeed={0.8}
        minPolarAngle={0.1}
        maxPolarAngle={Math.PI - 0.1}
      />
    </>
  )
}


export default function Knight3D() {
  return (
    <div className="knight-canvas">
      <Canvas
        camera={{ position: [3, 2, 5], fov: 40 }}
        fallback={<p>WebGL is not supported by this browser.</p>}
      >
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </Canvas>
    </div>
  )
}
useGLTF.preload('/models/ivory-chess-knight.glb')
