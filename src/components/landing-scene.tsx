import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export default function LandingScene() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      setUnavailable(true);
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 0, 5.2);
    const group = new THREE.Group();
    const orbGeometry = new THREE.IcosahedronGeometry(1.18, 2);
    const orbMaterial = new THREE.MeshStandardMaterial({ color: '#66d0bb', roughness: 0.28, metalness: 0.28 });
    const orb = new THREE.Mesh(orbGeometry, orbMaterial);
    group.add(orb);

    const ringGeometry = new THREE.TorusGeometry(1.65, 0.018, 12, 100);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: '#9bded2', transparent: true, opacity: 0.68 });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.set(0.8, 0.15, 0.3);
    group.add(ring);

    const orbitGeometry = new THREE.TorusGeometry(1.9, 0.012, 12, 100);
    const orbitMaterial = new THREE.MeshBasicMaterial({ color: '#8cabc2', transparent: true, opacity: 0.45 });
    const orbit = new THREE.Mesh(orbitGeometry, orbitMaterial);
    orbit.rotation.set(1.25, 0.2, -0.5);
    group.add(orbit);

    const markerGeometry = new THREE.SphereGeometry(0.095, 24, 24);
    const markerMaterial = new THREE.MeshStandardMaterial({ color: '#f0bd80', emissive: '#a66c29', emissiveIntensity: 0.35 });
    const marker = new THREE.Mesh(markerGeometry, markerMaterial);
    marker.position.set(1.52, 0.55, 0.2);
    group.add(marker);
    scene.add(group);
    scene.add(new THREE.AmbientLight('#ffffff', 1.7));
    const keyLight = new THREE.DirectionalLight('#ffffff', 2.2);
    keyLight.position.set(3, 4, 5);
    scene.add(keyLight);
    const fillLight = new THREE.PointLight('#68c7b4', 1.4);
    fillLight.position.set(-3, -2, 1);
    scene.add(fillLight);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.4));
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    renderer.setAnimationLoop(time => {
      group.rotation.y = time * 0.00013;
      orb.position.y = Math.sin(time * 0.0007) * 0.08;
      renderer.render(scene, camera);
    });

    return () => {
      observer.disconnect();
      renderer.setAnimationLoop(null);
      renderer.dispose();
      for (const [geometry, material] of [
        [orbGeometry, orbMaterial], [ringGeometry, ringMaterial],
        [orbitGeometry, orbitMaterial], [markerGeometry, markerMaterial]
      ] as const) {
        geometry.dispose();
        material.dispose();
      }
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className={`landing-scene ${unavailable ? 'scene-unavailable' : ''}`} aria-hidden="true" />;
}
