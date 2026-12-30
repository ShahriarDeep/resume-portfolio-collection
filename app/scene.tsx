"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, MeshDistortMaterial } from "@react-three/drei";
import { useRef } from "react";
import type { Group, PointLight } from "three";
function Form({ orbit, color }: { orbit: boolean; color: string }) {
  const group = useRef<Group>(null);
  const lamp = useRef<PointLight>(null);
  useFrame(({ clock, pointer }, delta) => {
    if (!group.current) return;
    const turn = group.current.rotation;
    const ease = 1 - Math.exp(-5 * delta);
    turn.x += (pointer.y * 0.65 - turn.x) * ease;
    if (lamp.current) lamp.current.position.set(pointer.x * 3, pointer.y * 3, 3);
    turn.y += (clock.elapsedTime * 0.24 + window.scrollY / 350 + pointer.x * 0.8 - turn.y) * ease;
  });
  return (
    <Float>
      <pointLight ref={lamp} color="#e5fcff" intensity={12} />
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
      <pointLight position={[-3, -2, 1]} color="#927aff" intensity={42} />
      <directionalLight position={[0, 2, -3]} color="#c1eaff" intensity={3} />
      <Form {...props} />
    </Canvas>
  );
}
