import { Canvas, useFrame } from "@react-three/fiber";
import { Points, PointMaterial } from "@react-three/drei";
import { useRef, useMemo } from "react";
import * as THREE from "three";

function ParticleSphere() {
  const ref = useRef();

  const particles = useMemo(() => {
    const count = 3000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const colorInside = new THREE.Color("#4f46e5");   // deep indigo
    const colorOutside = new THREE.Color("#a78bfa");  // soft purple

    for (let i = 0; i < count; i++) {
      const radius = 3.2;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);

      const r = radius + (Math.random() - 0.5) * 0.3;

      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.sin(phi) * Math.sin(theta);
      const z = r * Math.cos(phi);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      // 🎨 Gradient color based on distance
      const mixedColor = colorInside.clone();
      mixedColor.lerp(colorOutside, Math.random());

      colors[i * 3] = mixedColor.r;
      colors[i * 3 + 1] = mixedColor.g;
      colors[i * 3 + 2] = mixedColor.b;
    }

    return { positions, colors };
  }, []);

  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y += 0.0018;
      ref.current.rotation.x += 0.0006;

      // smooth breathing
      const scale = 1 + Math.sin(state.clock.elapsedTime) * 0.02;
      ref.current.scale.set(scale, scale, scale);
    }
  });

  return (
    <Points
      ref={ref}
      positions={particles.positions}
      colors={particles.colors}
      stride={3}
    >
      <PointMaterial
        vertexColors
        transparent
        size={0.05}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </Points>
  );
}

export default function SphereParticles() {
  return (
    <div className="w-[650px] h-[650px] flex items-center justify-center">
      <Canvas camera={{ position: [0, 0, 7] }}>
        <ambientLight intensity={0.6} />
        <ParticleSphere />
      </Canvas>
    </div>
  );
}