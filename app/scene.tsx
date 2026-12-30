"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, MeshDistortMaterial } from "@react-three/drei";
import { useRef } from "react";
import type { Group } from "three";
function Form({ orbit, color }: { orbit: boolean; color: string }) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (group.current)
      group.current.rotation.y =
        clock.elapsedTime * 0.24 + window.scrollY / 350;
  });
  return (
    <Float>
      <group ref={group}>
        <mesh>
          {orbit ? (
            <torusKnotGeometry args={[1, 0.28, 120, 14]} />
          ) : (
            <icosahedronGeometry args={[1.35, 3]} />
          )}
          <MeshDistortMaterial
            color={color}
            metalness={0.35}
            roughness={0.28}
            distort={orbit ? 0.08 : 0.38}
          />
        </mesh>
      </group>
    </Float>
  );
}
export default function Scene(props: { orbit: boolean; color: string }) {
  return (
    <Canvas dpr={1} gl={{ alpha: true }}>
      <ambientLight intensity={1.2} />
      <directionalLight position={[3, 4, 5]} intensity={4} />
      <Form {...props} />
    </Canvas>
  );
}
