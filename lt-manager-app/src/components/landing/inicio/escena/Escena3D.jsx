'use client';
/* eslint-disable react-hooks/immutability --
   Three.js se anima fuera de React: cada cuadro se escriben matrices y buffers
   (el patrón de useFrame en React Three Fiber). Re-renderizar 60 veces por
   segundo sería mucho más lento. */

// La escena 3D de la portada: Milo hecho de cubitos (el mismo pixel art del
// panel), la tarjeta para aprobar y el celular con la pantalla Hoy.
// Se carga aparte (next/dynamic) y solo en aparatos que pueden con ella.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { voxelesMilo } from '@/lib/landing/voxelesMilo';
import tarjetaMilo from '../../capturas/milo.webp';
import pantallaMovil from '../../capturas/panel-movil.webp';

const MAX = 640; // más que la forma más grande (poste: 530 cubitos)
const LADO = 0.1; // tamaño de un cubito en la escena
const FONDO = 1.7; // profundidad de cada cubito, en cubitos

const salida = (t) => 1 - Math.pow(1 - t, 4); // ease-out fuerte
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Azar con semilla: las chispas quedan siempre en el mismo lugar (y el render es puro).
function azar(semilla) {
  let t = semilla >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Orden estable (de arriba a abajo, de izquierda a derecha) para que cada
// cubito viaje poco al cambiar de forma.
const ordenar = (lista) => [...lista].sort((a, b) => a.y - b.y || a.x - b.x);

function Milo({ forma, puntero }) {
  const malla = useRef(null);
  const grupo = useRef(null);
  const geometria = useMemo(() => new RoundedBoxGeometry(0.9, 0.9, FONDO, 2, 0.14), []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.02 }), []);

  // Estado por cubito: desde, hasta, cuándo arranca. 8 valores: x, y, z, escala, r, g, b, demora.
  const estado = useMemo(
    () => ({
      desde: new Float32Array(MAX * 7),
      hasta: new Float32Array(MAX * 7),
      ahora: new Float32Array(MAX * 7),
      demora: new Float32Array(MAX),
      inicio: -1,
      duracion: 0.9,
      primera: true,
    }),
    [],
  );
  const reloj = useRef(0);

  useEffect(() => {
    const lista = ordenar(voxelesMilo(forma));
    const color = new THREE.Color();
    const { desde, hasta, ahora, demora } = estado;
    desde.set(ahora);
    for (let i = 0; i < MAX; i++) {
      const o = i * 7;
      const v = lista[i];
      if (v) {
        color.set(v.color);
        hasta[o] = v.x - 15.5;
        hasta[o + 1] = 15.5 - v.y;
        hasta[o + 2] = 0;
        hasta[o + 3] = 1;
        hasta[o + 4] = color.r;
        hasta[o + 5] = color.g;
        hasta[o + 6] = color.b;
        // La ola baja de la cabeza a los pies.
        demora[i] = (v.y / 32) * 0.32 + Math.random() * 0.06;
      } else {
        hasta[o + 3] = 0;
        demora[i] = Math.random() * 0.2;
      }
      if (estado.primera) {
        // La primera vez los cubitos llegan desde una nube alrededor: se arma.
        const ang = Math.random() * Math.PI * 2;
        const r = 14 + Math.random() * 16;
        desde[o] = Math.cos(ang) * r;
        desde[o + 1] = (Math.random() - 0.5) * 30;
        desde[o + 2] = Math.sin(ang) * r * 0.6 + 6;
        desde[o + 3] = 0;
        desde[o + 4] = hasta[o + 4];
        desde[o + 5] = hasta[o + 5];
        desde[o + 6] = hasta[o + 6];
        demora[i] = Math.random() * 0.45;
      }
    }
    estado.duracion = estado.primera ? 1.3 : 0.85;
    estado.primera = false;
    estado.inicio = reloj.current;
  }, [forma, estado]);

  const auxiliar = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useFrame((st, delta) => {
    reloj.current += Math.min(delta, 0.05);
    const t = reloj.current;
    const m = malla.current;
    if (!m) return;

    if (estado.inicio >= 0) {
      const { desde, hasta, ahora, demora, duracion } = estado;
      let quedan = false;
      for (let i = 0; i < MAX; i++) {
        const o = i * 7;
        const p = limitar((t - estado.inicio - demora[i]) / duracion);
        if (p < 1) quedan = true;
        const e = salida(p);
        for (let k = 0; k < 7; k++) ahora[o + k] = desde[o + k] + (hasta[o + k] - desde[o + k]) * e;
        // En el viaje cada cubito salta hacia adelante y gira un poco.
        const arco = Math.sin(Math.PI * p);
        auxiliar.position.set(ahora[o], ahora[o + 1], ahora[o + 2] + arco * 4);
        auxiliar.rotation.set(arco * 1.2, arco * 0.8, 0);
        auxiliar.scale.setScalar(ahora[o + 3]);
        auxiliar.updateMatrix();
        m.setMatrixAt(i, auxiliar.matrix);
        color.setRGB(ahora[o + 4], ahora[o + 5], ahora[o + 6]);
        m.setColorAt(i, color);
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      if (!quedan) estado.inicio = -1;
    }

    // Respira apenas y mira hacia el puntero.
    const g = grupo.current;
    g.position.y = Math.sin(t * 1.3) * 0.06;
    g.rotation.y += (puntero.current.x * 0.45 - g.rotation.y) * 0.06;
    g.rotation.x += (-puntero.current.y * 0.18 - g.rotation.x) * 0.06;
  });

  return (
    <group ref={grupo}>
      <instancedMesh ref={malla} args={[geometria, material, MAX]} scale={LADO} frustumCulled={false} />
    </group>
  );
}

// Una captura con las puntas redondeadas, dibujada en un canvas.
function useCaptura(src, ancho, alto, radio) {
  const [textura, setTextura] = useState(null);
  useEffect(() => {
    let vivo = true;
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    img.onload = () => {
      if (!vivo) return;
      const lienzo = document.createElement('canvas');
      lienzo.width = ancho;
      lienzo.height = alto;
      const ctx = lienzo.getContext('2d');
      ctx.beginPath();
      ctx.roundRect(0, 0, ancho, alto, radio);
      ctx.clip();
      ctx.drawImage(img, 0, 0, ancho, alto);
      const t = new THREE.CanvasTexture(lienzo);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      setTextura(t);
    };
    return () => {
      vivo = false;
    };
  }, [src, ancho, alto, radio]);
  useEffect(() => () => textura?.dispose(), [textura]);
  return textura;
}

// Aparece con un fundido cuando su imagen está lista.
function Placa({ textura, ancho, alto }) {
  const mat = useRef(null);
  useFrame((_, delta) => {
    if (mat.current && textura && mat.current.opacity < 1) {
      mat.current.opacity = Math.min(1, mat.current.opacity + delta * 2.5);
    }
  });
  return (
    <mesh>
      <planeGeometry args={[ancho, alto]} />
      <meshBasicMaterial ref={mat} map={textura} transparent opacity={0} toneMapped={false} visible={Boolean(textura)} />
    </mesh>
  );
}

function Tarjeta({ puntero, avance }) {
  const g = useRef(null);
  const textura = useCaptura(tarjetaMilo.src, 968, 824, 44);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const a = avance.current;
    g.current.position.set(1.9 - a * 0.6, -0.45 + Math.sin(t * 1.1 + 1) * 0.08 + a * 0.4, 1.1 + a * 0.6);
    g.current.rotation.y = -0.32 + puntero.current.x * 0.2;
    g.current.rotation.x = -0.05 - puntero.current.y * 0.1;
  });
  return (
    <group ref={g}>
      <mesh position={[0.05, -0.08, -0.04]}>
        <planeGeometry args={[2.05, 1.78]} />
        <meshBasicMaterial color="#04140f" transparent opacity={0.28} />
      </mesh>
      <Placa textura={textura} ancho={2} alto={1.703} />
    </group>
  );
}

function Celular({ puntero, avance }) {
  const g = useRef(null);
  const cuerpo = useMemo(() => new RoundedBoxGeometry(1.46, 3.06, 0.14, 4, 0.2), []);
  const textura = useCaptura(pantallaMovil.src, 585, 1266, 70);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const a = avance.current;
    g.current.position.set(-2.2 + a * 0.5, 0.35 + Math.sin(t * 0.9) * 0.07 + a * 0.3, -0.9);
    g.current.rotation.y = 0.38 + puntero.current.x * 0.15 + a * 0.3;
    g.current.rotation.z = 0.06;
  });
  return (
    <group ref={g}>
      <mesh geometry={cuerpo}>
        <meshStandardMaterial color="#0c1a16" roughness={0.35} metalness={0.4} />
      </mesh>
      <group position={[0, 0, 0.075]}>
        <Placa textura={textura} ancho={1.34} alto={2.9} />
      </group>
    </group>
  );
}

// Cubitos sueltos que flotan alrededor y dan profundidad.
function Chispas({ cantidad }) {
  const malla = useRef(null);
  const datos = useMemo(() => {
    const r = azar(7);
    const paleta = ['#ffd45e', '#b9d6ca', '#2f8a6d', '#ffffff'];
    return Array.from({ length: cantidad }, (_, i) => ({
      x: (r() - 0.5) * 9,
      y: (r() - 0.5) * 5,
      z: -2.5 + r() * 3.5,
      s: 0.05 + r() * 0.08,
      v: 0.2 + r() * 0.5,
      f: r() * Math.PI * 2,
      c: paleta[i % paleta.length],
    }));
  }, [cantidad]);
  const geo = useMemo(() => new RoundedBoxGeometry(1, 1, 1, 2, 0.16), []);
  const aux = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    const c = new THREE.Color();
    datos.forEach((d, i) => malla.current.setColorAt(i, c.set(d.c)));
    malla.current.instanceColor.needsUpdate = true;
  }, [datos]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    datos.forEach((d, i) => {
      aux.position.set(d.x + Math.sin(t * d.v + d.f) * 0.15, d.y + Math.sin(t * d.v * 0.8 + d.f) * 0.25, d.z);
      aux.rotation.set(t * d.v, t * d.v * 0.7, 0);
      aux.scale.setScalar(d.s);
      aux.updateMatrix();
      malla.current.setMatrixAt(i, aux.matrix);
    });
    malla.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={malla} args={[geo, null, cantidad]} frustumCulled={false}>
      <meshStandardMaterial roughness={0.6} />
    </instancedMesh>
  );
}

// Sombra suave en el piso, sin mapas de sombra (más barato).
function SombraPiso() {
  const textura = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(2,14,10,0.55)');
    g.addColorStop(1, 'rgba(2,14,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  return (
    <mesh position={[0, -1.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[3.6, 1.6]} />
      <meshBasicMaterial map={textura} transparent depthWrite={false} />
    </mesh>
  );
}

// Encaja la escena en el ancho disponible, sigue el scroll y vigila los cuadros por segundo.
function Director({ children, avance, alLista, alLenta }) {
  const grupo = useRef(null);
  const { viewport } = useThree();
  const medida = useRef({ cuadros: 0, tiempo: 0, avisada: false, lista: false });
  // El cuadro tiene siempre la misma proporción: la escala solo cambia si el lienzo cambia de forma.
  const escala = limitar(viewport.width / 7.0, 0.55, 1.1);

  useFrame((_, delta) => {
    const m = medida.current;
    if (!m.lista) {
      m.lista = true;
      alLista?.();
    }
    // Mide entre los segundos 1 y 4. Si va por debajo de ~28 cuadros, pasa a la liviana.
    // Menos de 8 no es el aparato: es una pestaña en segundo plano (el navegador
    // frena los cuadros), así que se vuelve a medir.
    if (!m.avisada) {
      if (document.visibilityState !== 'visible' || delta > 0.25) {
        m.tiempo = 0;
        m.cuadros = 0;
      } else {
        m.tiempo += delta;
        if (m.tiempo > 1) m.cuadros++;
        if (m.tiempo > 4) {
          const fps = m.cuadros / 3;
          if (fps >= 8) {
            m.avisada = true;
            if (fps < 28) alLenta?.();
          } else {
            m.tiempo = 0;
            m.cuadros = 0;
          }
        }
      }
    }
    const y = typeof window === 'undefined' ? 0 : window.scrollY;
    avance.current = limitar(y / (window.innerHeight * 0.9));
    const g = grupo.current;
    g.rotation.y = avance.current * 0.5;
    g.position.y = avance.current * 0.8;
  });

  return (
    <group ref={grupo} scale={escala}>
      {children}
    </group>
  );
}

export default function Escena3D({ forma, activa, calidad = 'alta', alLista, alLenta }) {
  const puntero = useRef({ x: 0, y: 0 });
  const avance = useRef(0);

  useEffect(() => {
    const mover = (e) => {
      puntero.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      puntero.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', mover, { passive: true });
    return () => window.removeEventListener('pointermove', mover);
  }, []);

  return (
    <Canvas
      frameloop={activa ? 'always' : 'never'}
      dpr={[1, calidad === 'alta' ? 2 : 1.5]}
      camera={{ position: [0, 0.1, 9], fov: 32 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.setClearColor(0x000000, 0);
      }}
      aria-hidden="true"
    >
      <hemisphereLight args={['#fff6dc', '#0f3a30', 1.35]} />
      <directionalLight position={[4, 6, 6]} intensity={2.4} color="#fff3d6" />
      <directionalLight position={[-6, 2, -4]} intensity={1.6} color="#9fe0c4" />
      <Director avance={avance} alLista={alLista} alLenta={alLenta}>
        <Milo forma={forma} puntero={puntero} />
        <SombraPiso />
        <Tarjeta puntero={puntero} avance={avance} />
        <Celular puntero={puntero} avance={avance} />
        <Chispas cantidad={calidad === 'alta' ? 26 : 14} />
      </Director>
    </Canvas>
  );
}
