import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface Scene3DBackgroundProps {
  accentHex: string;
  reducedMotion?: boolean;
  intensity?: number;
}

/**
 * Lightweight, cinema-grade real-time WebGL atmospheric backdrop powered by Three.js.
 * Renders Z-depth volumetric light dust, delicate tilted orbital glass rings,
 * and subtle parallax camera drift reacting smoothly to the active hub accent color.
 */
export const Scene3DBackground: React.FC<Scene3DBackgroundProps> = ({
  accentHex,
  reducedMotion = false,
  intensity = 1,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetColorRef = useRef(new THREE.Color(accentHex));

  useEffect(() => {
    targetColorRef.current.set(accentHex);
  }, [accentHex]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || reducedMotion) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power',
      });
    } catch {
      // Gracefully fall back if WebGL is unavailable
      return;
    }

    const isMobile = window.innerWidth < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      48,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80
    );
    camera.position.z = 11;

    // 1. Soft radial bokeh particle sprite texture (no square pixels!)
    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 64;
    spriteCanvas.height = 64;
    const sctx = spriteCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.3, 'rgba(255,255,255,0.65)');
      grad.addColorStop(0.7, 'rgba(255,255,255,0.12)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 64, 64);
    }
    const spriteTex = new THREE.CanvasTexture(spriteCanvas);

    // 2. Volumetric 3D particle dust field (lighter count on mobile GPUs)
    const count = isMobile ? 48 : 180;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 26;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 16 - 2;
      speeds[i] = 0.002 + Math.random() * 0.005;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const currentColor = new THREE.Color(accentHex);
    const pMat = new THREE.PointsMaterial({
      size: 0.22,
      map: spriteTex,
      color: currentColor.clone(),
      transparent: true,
      opacity: 0.42 * intensity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(pGeo, pMat);
    scene.add(points);

    // 3. Architectural translucent tilted orbital rings in deep background
    const ringGroup = new THREE.Group();
    ringGroup.position.set(0.4, 0.2, -5.5);

    const ringMat1 = new THREE.MeshBasicMaterial({
      color: currentColor.clone(),
      transparent: true,
      opacity: 0.075 * intensity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringGeo1 = new THREE.RingGeometry(5.6, 5.64, 96);
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI * 0.38;
    ring1.rotation.y = 0.22;
    ringGroup.add(ring1);

    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.045 * intensity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringGeo2 = new THREE.RingGeometry(7.35, 7.38, 96);
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = Math.PI * 0.46;
    ring2.rotation.y = -0.3;
    ringGroup.add(ring2);

    // Subtle floating crystal polyhedra in deep Z space for subtle depth parallax
    const shardGeo = new THREE.OctahedronGeometry(0.18, 0);
    const shardMat = new THREE.MeshBasicMaterial({
      color: currentColor.clone(),
      wireframe: true,
      transparent: true,
      opacity: 0.2 * intensity,
    });
    const shards: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(shardGeo, shardMat);
      const angle = (i / 6) * Math.PI * 2;
      m.position.set(Math.cos(angle) * 6.8, Math.sin(angle) * 3.8, -4 - (i % 3) * 1.8);
      m.scale.setScalar(0.8 + (i % 3) * 0.45);
      scene.add(m);
      shards.push(m);
    }

    scene.add(ringGroup);

    // Mouse parallax target (strictly desktop mouse only)
    let mouseX = 0;
    let mouseY = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container || !renderer) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let paused = typeof document !== 'undefined' && document.hidden;
    const clock = new THREE.Clock();

    const animate = () => {
      if (paused) return;
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Smoothly morph particle/ring color to match active hub
      currentColor.lerp(targetColorRef.current, 0.04);
      pMat.color.copy(currentColor);
      ringMat1.color.copy(currentColor);
      shardMat.color.copy(currentColor);

      // Gentle upward volumetric drift
      const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < count; i++) {
        let y = posAttr.getY(i) + speeds[i];
        if (y > 8) y = -8;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;

      // Subtle camera parallax
      camera.position.x += (mouseX * 0.65 - camera.position.x) * 0.035;
      camera.position.y += (-mouseY * 0.42 - camera.position.y) * 0.035;
      camera.lookAt(0, 0, -2);

      // Slow cinematic orbital ring drift
      ring1.rotation.z = elapsed * 0.05;
      ring2.rotation.z = -elapsed * 0.035;
      shards.forEach((s, i) => {
        s.rotation.x = elapsed * (0.2 + i * 0.04);
        s.rotation.y = elapsed * (0.25 + i * 0.03);
        s.position.y += Math.sin(elapsed * 0.6 + i) * 0.0025;
      });

      renderer?.render(scene, camera);
    };

    const onVisibility = () => {
      if (document.hidden) {
        paused = true;
        cancelAnimationFrame(rafId);
      } else {
        paused = false;
        clock.getDelta();
        animate();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    animate();

    return () => {
      paused = true;
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      pGeo.dispose();
      pMat.dispose();
      spriteTex.dispose();
      ringGeo1.dispose();
      ringGeo2.dispose();
      ringMat1.dispose();
      ringMat2.dispose();
      shardGeo.dispose();
      shardMat.dispose();
      renderer?.dispose();
      if (renderer?.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, intensity]);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    />
  );
};
