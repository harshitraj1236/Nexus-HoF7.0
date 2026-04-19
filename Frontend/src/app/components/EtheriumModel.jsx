import React, { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import ethImg from "./assets/eth.png";

function EthMesh() {
  const meshRef = useRef();
  const texture = useTexture(ethImg);

  useFrame(() => {
    if (meshRef.current) {
      const axis = new THREE.Vector3(1, 1, 0).normalize(); // 🔥 diagonal axis
      meshRef.current.rotateOnWorldAxis(axis, 0.01);
    }
  });

  return (
    <mesh ref={meshRef} scale={2.5}>
      <octahedronGeometry args={[1.2, 0]} />
      <meshStandardMaterial
        map={texture}
        metalness={0.7}
        roughness={0.2}
      />
    </mesh>
  );
}

export default function EthereumModel() {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <Canvas camera={{ position: [0, 0, 4] }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[3, 3, 3]} intensity={1.5} />
        <EthMesh />
      </Canvas>
    </div>
  );
}