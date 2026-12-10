"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight, CheckCircle2, MousePointerClick } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

export interface StageSpecimenItem {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  detail: string;
  badge: string;
  href: string;
}

interface ApothecaryScrollStageProps {
  eyebrowLocation?: string;
  headline: string;
  subheadline: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  primaryColor?: string;
  accentColor?: string;
  surfaceColor?: string;
  inkColor?: string;
  specimens: StageSpecimenItem[];
  headerBadges?: React.ReactNode;
  telemetryStrip?: React.ReactNode;
}

function createLabelTexture(
  brandTitle: string,
  subtitle: string,
  badgeText: string,
  bgHex: string,
  accentHex: string,
  inkHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 512, 34);

    ctx.strokeStyle = "rgba(7, 29, 26, 0.16)";
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 48, 484, 194);

    ctx.fillStyle = inkHex;
    ctx.font = "600 32px sans-serif";
    ctx.fillText(brandTitle.slice(0, 18), 32, 114);

    ctx.fillStyle = "rgba(7, 29, 26, 0.72)";
    ctx.font = "500 21px sans-serif";
    ctx.fillText(subtitle.slice(0, 26), 32, 156);

    ctx.fillStyle = accentHex;
    ctx.fillRect(32, 184, 170, 34);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 17px sans-serif";
    ctx.fillText(badgeText.slice(0, 16), 44, 207);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildAmberBottleGroup(
  primaryColor: string,
  specimen?: StageSpecimenItem
): THREE.Group {
  const group = new THREE.Group();
  group.name = "specimen-0";

  const points = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.56, 0.0),
    new THREE.Vector2(0.60, 0.08),
    new THREE.Vector2(0.60, 1.32),
    new THREE.Vector2(0.54, 1.52),
    new THREE.Vector2(0.24, 1.72),
    new THREE.Vector2(0.24, 2.02),
    new THREE.Vector2(0.27, 2.06),
    new THREE.Vector2(0.22, 2.10),
    new THREE.Vector2(0.0, 2.10),
  ];
  const bodyGeo = new THREE.LatheGeometry(points, 48);
  const amberGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#6B3410"),
    roughness: 0.2,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    reflectivity: 0.65,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, amberGlassMat);
  bodyMesh.position.y = -1.05;
  group.add(bodyMesh);

  const capGeo = new THREE.CylinderGeometry(0.285, 0.29, 0.34, 40);
  const capMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#071D1A"),
    roughness: 0.45,
    metalness: 0.4,
  });
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.position.y = 1.08;
  group.add(capMesh);

  const labelGeo = new THREE.CylinderGeometry(0.606, 0.606, 0.88, 48, 1, true, -1.1, 2.2);
  const labelTex = createLabelTexture(
    specimen?.title ?? "Apothecary Syrup",
    specimen?.subtitle ?? "Batch Verified · FEFO",
    specimen?.badge ?? "Rx VERIFIED",
    "#F6FAF8",
    primaryColor,
    "#071D1A"
  );
  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTex,
    roughness: 0.78,
    metalness: 0.0,
  });
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.y = -0.34;
  group.add(labelMesh);

  return group;
}

function buildEmeraldVialGroup(
  primaryColor: string,
  specimen?: StageSpecimenItem
): THREE.Group {
  const group = new THREE.Group();
  group.name = "specimen-1";

  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.44, 0.07),
    new THREE.Vector2(0.44, 0.94),
    new THREE.Vector2(0.36, 1.14),
    new THREE.Vector2(0.18, 1.24),
    new THREE.Vector2(0.18, 1.44),
    new THREE.Vector2(0.0, 1.44),
  ];
  const vialGeo = new THREE.LatheGeometry(pts, 44);
  const emeraldMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(primaryColor || "#0E7967"),
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const vialMesh = new THREE.Mesh(vialGeo, emeraldMat);
  vialMesh.position.y = -0.78;
  group.add(vialMesh);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.22, 32),
    new THREE.MeshStandardMaterial({ color: "#D4DFDA", roughness: 0.35, metalness: 0.7 })
  );
  collar.position.y = 0.66;
  group.add(collar);

  const bulb = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.13, 0.24, 12, 24),
    new THREE.MeshStandardMaterial({ color: "#071D1A", roughness: 0.65, metalness: 0.05 })
  );
  bulb.position.y = 0.94;
  group.add(bulb);

  const labelTex = createLabelTexture(
    specimen?.title ?? "Sterile Drops",
    specimen?.subtitle ?? "Cold-Chain 2°–8°C",
    specimen?.badge ?? "ACTIVE STOCK",
    "#FFFFFF",
    primaryColor || "#0E7967",
    "#071D1A"
  );
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.445, 0.445, 0.64, 44, 1, true, -1.1, 2.2),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.76 })
  );
  label.position.y = -0.28;
  group.add(label);

  return group;
}

function buildCeramicJarGroup(
  accentColor: string,
  primaryColor: string,
  specimen?: StageSpecimenItem
): THREE.Group {
  const group = new THREE.Group();
  group.name = "specimen-2";

  const jar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.56, 0.88, 44),
    new THREE.MeshStandardMaterial({ color: "#EDF4F0", roughness: 0.5, metalness: 0.04 })
  );
  jar.position.y = -0.18;
  group.add(jar);

  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.60, 0.60, 0.24, 44),
    new THREE.MeshStandardMaterial({ color: "#071D1A", roughness: 0.48, metalness: 0.25 })
  );
  lid.position.y = 0.36;
  group.add(lid);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.604, 0.604, 0.06, 44),
    new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.42 })
  );
  band.position.y = 0.25;
  group.add(band);

  const labelTex = createLabelTexture(
    specimen?.title ?? "Compound Jar",
    specimen?.subtitle ?? "Sealed Dispensing",
    specimen?.badge ?? "VERIFIED",
    "#FFFFFF",
    primaryColor,
    "#071D1A"
  );
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.584, 0.574, 0.46, 44, 1, true, -1.05, 2.1),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.75 })
  );
  label.position.y = -0.2;
  group.add(label);

  return group;
}

function buildBlisterAndCapsulesGroup(primaryColor: string): THREE.Group {
  const group = new THREE.Group();
  group.name = "specimen-3";

  const card = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 1.56, 0.06),
    new THREE.MeshStandardMaterial({ color: "#D5DFDA", roughness: 0.38, metalness: 0.65 })
  );
  group.add(card);

  const pillGeo = new THREE.CapsuleGeometry(0.12, 0.16, 8, 16);
  const topMat = new THREE.MeshStandardMaterial({ color: primaryColor || "#0E7967", roughness: 0.28 });
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: "#FFFFFF",
    roughness: 0.15,
    transmission: 0.35,
    transparent: true,
    opacity: 0.72,
  });

  const offsets = [
    [-0.28, 0.42],
    [0.28, 0.42],
    [-0.28, 0.0],
    [0.28, 0.0],
    [-0.28, -0.42],
    [0.28, -0.42],
  ];

  for (const [ox, oy] of offsets) {
    const tablet = new THREE.Mesh(pillGeo, topMat);
    tablet.position.set(ox!, oy!, 0.07);
    tablet.rotation.z = Math.PI / 5;
    group.add(tablet);

    const blisterBubble = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 12), domeMat);
    blisterBubble.scale.set(1, 1.2, 0.65);
    blisterBubble.position.set(ox!, oy!, 0.06);
    group.add(blisterBubble);
  }

  return group;
}

function buildLooseCapsulesGroup(primaryColor: string, accentColor: string): THREE.Group {
  const group = new THREE.Group();
  const makeCapsule = (colorTop: string, colorBottom: string) => {
    const cap = new THREE.Group();
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.24, 24),
      new THREE.MeshStandardMaterial({ color: colorTop, roughness: 0.28 })
    );
    top.position.y = 0.12;
    const capDomeTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 24, 16),
      new THREE.MeshStandardMaterial({ color: colorTop, roughness: 0.28 })
    );
    capDomeTop.position.y = 0.24;

    const bot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.106, 0.106, 0.24, 24),
      new THREE.MeshStandardMaterial({ color: colorBottom, roughness: 0.32 })
    );
    bot.position.y = -0.12;
    const capDomeBot = new THREE.Mesh(
      new THREE.SphereGeometry(0.106, 24, 16),
      new THREE.MeshStandardMaterial({ color: colorBottom, roughness: 0.32 })
    );
    capDomeBot.position.y = -0.24;

    cap.add(top, capDomeTop, bot, capDomeBot);
    return cap;
  };

  const c1 = makeCapsule("#071D1A", "#EFF8F4");
  c1.position.set(-0.32, 0.25, 0.18);
  c1.rotation.set(0.4, 0.2, 0.8);

  const c2 = makeCapsule(primaryColor || "#0E7967", accentColor || "#C7F36B");
  c2.position.set(0.28, -0.2, -0.1);
  c2.rotation.set(-0.3, 0.5, -0.6);

  group.add(c1, c2);
  return group;
}

export function ApothecaryScrollStage({
  eyebrowLocation,
  headline,
  subheadline,
  primaryCta,
  secondaryCta,
  primaryColor = "#0E7967",
  accentColor = "#C7F36B",
  surfaceColor,
  inkColor,
  specimens,
  headerBadges,
  telemetryStrip,
}: ApothecaryScrollStageProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const selectedIdxRef = useRef(0);

  const [beat, setBeat] = useState<0 | 1 | 2 | 3>(0);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [hoverInteractive, setHoverInteractive] = useState(false);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    selectedIdxRef.current = selectedIdx;
  }, [selectedIdx]);

  const beatCopies = [
    {
      side: "left" as const,
      title: headline,
      body: subheadline,
      tag: eyebrowLocation ?? "Dispensing Architecture",
    },
    {
      side: "left" as const,
      title: "One by one, every bottle verified at batch level.",
      body: "Syrups, sterile cold-chain vials, and capsules rise into view as live batch expiry horizons are checked before reaching the counter.",
      tag: "Step 01 · Bottles & Cold-Chain Vials",
    },
    {
      side: "right" as const,
      title: "Tablets, jars, and blisters align with FEFO precision.",
      body: "Earliest valid batches surface first while expired stock is stripped from public view automatically—never auto-dispensed.",
      tag: "Step 02 · Blister Packs & Formulations",
    },
    {
      side: "right" as const,
      title: "Sealed, opaque, and packed for pharmacist inspection.",
      body: "Click any bottle or blister specimen in the 3D tray to inspect pack pricing, prescription rules, and live availability.",
      tag: "Step 03 · Sealed Dispensary Showcase",
    },
  ];

  useEffect(() => {
    const container = canvasHostRef.current;
    const section = sectionRef.current;
    if (!container || !section) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, Math.max(container.clientHeight, 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const isMobile = window.innerWidth < 768;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      isMobile ? 40 : 35,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      50
    );
    camera.position.set(0, 0.18, isMobile ? 6.2 : 8.4);

    // Architectural daylight studio lighting without fake glows or bloom
    const ambient = new THREE.AmbientLight("#FFFFFF", 1.15);
    const keyLight = new THREE.DirectionalLight("#FFFDF8", 2.0);
    keyLight.position.set(4.5, 6.5, 5.0);
    const fillLight = new THREE.DirectionalLight("#DCECE6", 0.95);
    fillLight.position.set(-5.0, 2.0, 3.0);
    const rimLight = new THREE.DirectionalLight("#FFFFFF", 0.75);
    rimLight.position.set(0, 4.0, -5.0);
    scene.add(ambient, keyLight, fillLight, rimLight);

    const rig = new THREE.Group();
    scene.add(rig);

    const bottle1 = buildAmberBottleGroup(primaryColor, specimens[0]);
    const vial2 = buildEmeraldVialGroup(primaryColor, specimens[1]);
    const jar3 = buildCeramicJarGroup(accentColor, primaryColor, specimens[2]);
    const blister4 = buildBlisterAndCapsulesGroup(primaryColor);
    const capsules5 = buildLooseCapsulesGroup(primaryColor, accentColor);

    const isDarkSurface =
      surfaceColor?.toLowerCase() === "#071d1a" ||
      (!surfaceColor && document.documentElement.classList.contains("dark"));

    // Solid opaque architectural shelf plinth & backplate that seal together in Beat 3
    const trayMat = new THREE.MeshStandardMaterial({
      color: isDarkSurface ? "#10322B" : "#DCE8E2",
      roughness: 0.78,
      metalness: 0.06,
      transparent: true,
      opacity: 0,
    });
    const trayPlinth = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 1.9), trayMat);
    trayPlinth.position.set(isMobile ? 0 : -1.85, -1.24, 0);

    const backWallMat = new THREE.MeshStandardMaterial({
      color: isDarkSurface ? "#0B241F" : "#FFFFFF",
      roughness: 0.88,
      metalness: 0.02,
      transparent: true,
      opacity: 0,
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.9, 2.95, 0.14), backWallMat);
    backWall.position.set(isMobile ? 0 : -1.85, 0.14, -1.06);

    const trimMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.45,
      metalness: 0.1,
      transparent: true,
      opacity: 0,
    });
    const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(4.62, 0.05, 0.06), trimMat);
    frontTrim.position.set(isMobile ? 0 : -1.85, -1.12, 0.96);

    rig.add(bottle1, vial2, jar3, blister4, capsules5, trayPlinth, backWall, frontTrim);

    const setInitialRest = () => {
      bottle1.position.set(isMobile ? 0 : 1.75, isMobile ? 0.05 : -0.05, 0.2);
      bottle1.rotation.set(0.06, -0.35, -0.04);
      bottle1.scale.setScalar(isMobile ? 1.15 : 1);

      vial2.position.set(isMobile ? 1.05 : 2.9, -4.6, -0.5);
      vial2.scale.setScalar(0.85);

      jar3.position.set(isMobile ? -1.0 : -2.6, -5.1, -0.3);
      jar3.scale.setScalar(0.82);

      blister4.position.set(isMobile ? 1.3 : 2.5, -5.2, 0.4);
      blister4.rotation.set(0.25, -0.35, 0.2);
      blister4.scale.setScalar(0.85);

      capsules5.position.set(isMobile ? 0.5 : 1.9, -4.4, 1.1);
      capsules5.scale.setScalar(0.8);
    };
    setInitialRest();

    if (reduceMotion) {
      bottle1.position.set(isMobile ? -1.1 : -2.95, -0.08, 0.05);
      vial2.position.set(isMobile ? -0.35 : -2.05, -0.35, 0.25);
      jar3.position.set(isMobile ? 0.45 : -1.15, -0.62, 0.18);
      blister4.position.set(isMobile ? 1.15 : -0.3, -0.28, 0.35);
      capsules5.position.set(isMobile ? 0.05 : -1.55, -0.9, 0.72);
      trayPlinth.position.x = isMobile ? 0 : -1.85;
      backWall.position.x = isMobile ? 0 : -1.85;
      frontTrim.position.x = isMobile ? 0 : -1.85;
      trayMat.opacity = 1;
      backWallMat.opacity = 1;
      trimMat.opacity = 1;
      setBeat(3);
    }

    let ctx: gsap.Context | null = null;
    if (!reduceMotion) {
      ctx = gsap.context(() => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: "75% bottom",
            scrub: 0.45,
            onUpdate: (self) => {
              const p = self.progress;
              if (p < 0.22) setBeat(0);
              else if (p < 0.48) setBeat(1);
              else if (p < 0.74) setBeat(2);
              else setBeat(3);
            },
          },
        });

        // Beat 0 -> Beat 1: Bottle 1 pivots, Vial 2 + Capsules rise into view
        tl.to(
          bottle1.position,
          { x: isMobile ? -0.58 : 1.05, y: 0.05, z: -0.2, duration: 0.32 },
          0
        )
          .to(bottle1.rotation, { y: Math.PI * 0.62, z: 0.03, duration: 0.32 }, 0)
          .to(
            vial2.position,
            { x: isMobile ? 0.58 : 2.35, y: -0.25, z: 0.45, duration: 0.32 },
            0.05
          )
          .to(vial2.rotation, { y: -0.5, z: -0.06, duration: 0.32 }, 0.05)
          .to(
            capsules5.position,
            { x: isMobile ? 0 : 1.65, y: -0.7, z: 1.15, duration: 0.32 },
            0.09
          )
          .to(capsules5.rotation, { y: 1.4, x: 0.3, duration: 0.32 }, 0.09)

          // Beat 1 -> Beat 2: Specimens cross cleanly Left so Text alternates Right; Jar & Blister enter
          .to(
            bottle1.position,
            { x: isMobile ? -1.05 : -2.8, y: 0.15, z: -0.1, duration: 0.34 },
            0.32
          )
          .to(bottle1.rotation, { y: Math.PI * 1.32, z: 0, duration: 0.34 }, 0.32)
          .to(
            vial2.position,
            { x: isMobile ? -0.3 : -1.8, y: -0.18, z: 0.4, duration: 0.34 },
            0.32
          )
          .to(
            jar3.position,
            { x: isMobile ? 0.48 : -0.95, y: -0.45, z: 0.25, duration: 0.34 },
            0.35
          )
          .to(jar3.rotation, { y: 0.9, duration: 0.34 }, 0.35)
          .to(
            blister4.position,
            { x: isMobile ? 1.1 : -2.2, y: -0.2, z: 0.95, duration: 0.34 },
            0.37
          )
          .to(blister4.rotation, { x: -0.12, y: 0.32, z: -0.08, duration: 0.34 }, 0.37)
          .to(
            capsules5.position,
            { x: isMobile ? 0.1 : -1.4, y: 0.65, z: 1.1, duration: 0.34 },
            0.37
          )

          // Beat 2 -> Beat 3: Converge strictly within Left 6 columns on Desktop and lock opaque
          .to(
            bottle1.position,
            { x: isMobile ? -1.1 : -2.95, y: -0.08, z: 0.0, duration: 0.34 },
            0.66
          )
          .to(bottle1.rotation, { x: 0, y: 0.1, z: 0, duration: 0.34 }, 0.66)
          .to(
            vial2.position,
            { x: isMobile ? -0.35 : -2.05, y: -0.35, z: 0.22, duration: 0.34 },
            0.66
          )
          .to(vial2.rotation, { x: 0, y: -0.14, z: 0, duration: 0.34 }, 0.66)
          .to(
            jar3.position,
            { x: isMobile ? 0.42 : -1.15, y: -0.62, z: 0.15, duration: 0.34 },
            0.66
          )
          .to(jar3.rotation, { x: 0, y: 0, z: 0, duration: 0.34 }, 0.66)
          .to(
            blister4.position,
            { x: isMobile ? 1.12 : -0.3, y: -0.28, z: 0.32, duration: 0.34 },
            0.66
          )
          .to(blister4.rotation, { x: 0, y: -0.16, z: 0, duration: 0.34 }, 0.66)
          .to(
            capsules5.position,
            { x: isMobile ? 0 : -1.55, y: -0.9, z: 0.72, duration: 0.34 },
            0.66
          )
          .to(capsules5.rotation, { x: 0.1, y: 0.3, z: 0.05, duration: 0.34 }, 0.66)
          .to(trayPlinth.position, { x: isMobile ? 0 : -1.85, duration: 0.34 }, 0.66)
          .to(backWall.position, { x: isMobile ? 0 : -1.85, duration: 0.34 }, 0.66)
          .to(frontTrim.position, { x: isMobile ? 0 : -1.85, duration: 0.34 }, 0.66)
          .to(trayMat, { opacity: 1, duration: 0.26 }, 0.72)
          .to(backWallMat, { opacity: 1, duration: 0.26 }, 0.72)
          .to(trimMat, { opacity: 1, duration: 0.26 }, 0.72);
      }, section);
    }

    const targetRot = { x: 0, y: 0 };
    const raycaster = new THREE.Raycaster();
    const interactiveGroups = [bottle1, vial2, jar3, blister4];

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      targetRot.y = nx * 0.16;
      targetRot.x = -ny * 0.09;

      raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
      const hits = raycaster.intersectObjects(interactiveGroups, true);
      setHoverInteractive(hits.length > 0);
    };

    const onClick = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
      const hits = raycaster.intersectObjects(interactiveGroups, true);
      if (hits[0]) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.name.startsWith("specimen-")) {
          obj = obj.parent;
        }
        if (obj) {
          const idx = Number(obj.name.replace("specimen-", ""));
          if (!Number.isNaN(idx)) setSelectedIdx(idx % Math.max(1, specimens.length));
        }
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    container.addEventListener("click", onClick);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, Math.max(container.clientHeight, 1));
    };
    window.addEventListener("resize", onResize);

    let rafId = 0;
    const renderLoop = () => {
      rig.rotation.y += (targetRot.y - rig.rotation.y) * 0.06;
      rig.rotation.x += (targetRot.x - rig.rotation.x) * 0.06;

      // Subtle tactile emphasis on active specimen without glowing effects
      const activeIdx = selectedIdxRef.current;
      interactiveGroups.forEach((grp, idx) => {
        const baseScale = idx === 0 ? 1 : idx === 1 ? 0.85 : idx === 2 ? 0.82 : 0.85;
        const targetScale = idx === activeIdx ? baseScale * 1.07 : baseScale;
        const nextScale = grp.scale.x + (targetScale - grp.scale.x) * 0.09;
        grp.scale.setScalar(nextScale);
      });

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderLoop);
    };
    renderLoop();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("click", onClick);
      window.removeEventListener("resize", onResize);
      ctx?.revert();
      renderer.dispose();
    };
  }, [primaryColor, accentColor, surfaceColor, specimens]);

  const activeCopy = beatCopies[beat] ?? beatCopies[0]!;
  const activeSpecimen = specimens[selectedIdx] ?? specimens[0];
  const isRightBeat = activeCopy.side === "right";
  const isPackedOpaqueBeat = beat === 3;
  const hasExplicitDark = surfaceColor?.toLowerCase() === "#071d1a";

  const cardSurfaceClass = surfaceColor
    ? hasExplicitDark
      ? isPackedOpaqueBeat
        ? "bg-[#0B1F1B] border-2 border-[#C7F36B] text-[#EFF8F4]"
        : "bg-[#0B1F1B] border border-[#1E3F38] text-[#EFF8F4]"
      : isPackedOpaqueBeat
      ? "bg-white border-2 border-[#071D1A] text-[#071D1A]"
      : "bg-white border border-[#D4E4DC] text-[#071D1A]"
    : isPackedOpaqueBeat
    ? "bg-[var(--bg-sheet)] border-2 border-[#071D1A] dark:border-[#C7F36B] text-[var(--ink-primary)]"
    : "bg-[var(--bg-sheet)] border border-[var(--border-hairline)] text-[var(--ink-primary)]";

  return (
    <section
      ref={sectionRef}
      data-testid="apothecary-3d-stage"
      data-beat={beat}
      aria-label="Interactive 3D Medicine Showcase"
      style={{
        backgroundColor: surfaceColor ?? "var(--bg-frame)",
        color: inkColor ?? "var(--ink-primary)",
      }}
      className="relative w-full h-[310vh] md:h-[360vh] border-b border-black/10 dark:border-white/10"
    >
      <div className="sticky top-16 h-[calc(100svh-4rem)] w-full overflow-hidden flex flex-col justify-center">
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-8 h-full relative flex flex-col md:grid md:grid-cols-12 items-center justify-start md:justify-center gap-3 md:gap-6 py-2 md:py-0">
          {/* Interactive Three.js 3D Canvas Layer (Fixed minimum mobile height so specimens never crush) */}
          <div
            ref={canvasHostRef}
            className={`shrink-0 relative md:absolute md:inset-0 h-[210px] sm:h-[250px] md:h-full w-full z-10 ${
              hoverInteractive ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"
            }`}
            aria-label="3D pharmacy bottles and medicine blister stage — move cursor to tilt, click a bottle to inspect"
          />

          {!webglReady && (
            <div className="md:col-span-6 md:col-start-7 rounded-2xl border border-black/15 bg-white p-6 text-center text-[14px] text-[#071D1A]">
              3D Specimen Stage fallback active
            </div>
          )}

          {/* Narrative & Interactive Text Panel (Alternates Left <-> Right cleanly on Scroll) */}
          <div
            data-testid="apothecary-stage-copy"
            data-side={activeCopy.side}
            className={`relative z-20 w-full pointer-events-auto transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] md:col-span-6 ${
              isRightBeat ? "md:col-start-7" : "md:col-start-1"
            }`}
          >
            <div
              className={`rounded-[20px] sm:rounded-[24px] p-4 sm:p-7 space-y-2.5 sm:space-y-4 transition-colors duration-300 ${cardSurfaceClass}`}
            >
              {beat === 0 && headerBadges && (
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">{headerBadges}</div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] sm:text-[12px] font-medium opacity-75">
                <span>{activeCopy.tag}</span>
                <span className="hidden sm:inline-flex items-center gap-1">
                  <MousePointerClick className="h-3.5 w-3.5" />
                  Click 3D bottles to inspect
                </span>
              </div>

              {beat === 0 ? (
                <h1 className="text-[22px] sm:text-[42px] font-semibold tracking-[-0.03em] leading-[1.08]">
                  {activeCopy.title}
                </h1>
              ) : (
                <h2 className="text-[20px] sm:text-[34px] font-semibold tracking-[-0.025em] leading-[1.08]">
                  {activeCopy.title}
                </h2>
              )}

              <p className="text-[13px] sm:text-[15.5px] leading-[1.45] sm:leading-[1.55] opacity-80 max-w-[46ch]">
                {activeCopy.body}
              </p>

              {/* Specimen Switcher & Live Details */}
              {activeSpecimen && (
                <div
                  className={`rounded-xl sm:rounded-2xl border p-2.5 sm:p-4 space-y-2 ${
                    surfaceColor
                      ? hasExplicitDark
                        ? "border-[#1E3F38] bg-[#071814] text-[#EFF8F4]"
                        : "border-[#DCE8E2] bg-[#F5FAF7] text-[#071D1A]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                  }`}
                >
                  <div className="flex flex-wrap gap-1.5">
                    {specimens.map((sp, i) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => setSelectedIdx(i)}
                        className={`px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-lg text-[11px] sm:text-[12px] font-medium cursor-pointer transition-colors ${
                          selectedIdx === i
                            ? surfaceColor
                              ? hasExplicitDark
                                ? "bg-[#C7F36B] text-[#071D1A]"
                                : "bg-[#071D1A] text-[#EFF8F4]"
                              : "bg-[#071D1A] text-[#EFF8F4] dark:bg-[#C7F36B] dark:text-[#071D1A]"
                            : surfaceColor
                            ? hasExplicitDark
                              ? "bg-[#0F2822] text-[#98B8B0] border border-[#1E3F38]"
                              : "bg-white text-[#4A655E] border border-[#D8E7DF]"
                            : "bg-[var(--bg-sheet)] text-[var(--ink-muted)] border border-[var(--border-hairline)]"
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-[13.5px] sm:text-[14.5px] truncate">{activeSpecimen.title}</div>
                      <div className="text-[11.5px] sm:text-[12.5px] opacity-75 truncate">{activeSpecimen.subtitle}</div>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#E3F5EF] px-2 py-0.5 text-[11px] font-medium text-[#0A5D4F]">
                      <CheckCircle2 className="h-3 w-3" />
                      {activeSpecimen.badge}
                    </span>
                  </div>
                  <p className="hidden sm:block text-[12.5px] opacity-80">{activeSpecimen.detail}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-0.5">
                <Link
                  href={primaryCta.href}
                  className="inline-flex h-9 sm:h-11 items-center gap-1.5 px-4 sm:px-6 rounded-full text-[13px] sm:text-[14px] font-medium text-white transition-transform active:scale-[0.98]"
                  style={{ backgroundColor: primaryColor }}
                >
                  {primaryCta.label}
                  <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </Link>
                <Link
                  href={secondaryCta.href}
                  className="inline-flex h-9 sm:h-11 items-center px-4 sm:px-5 rounded-full text-[12.5px] sm:text-[13.5px] font-medium border border-current/20 hover:bg-black/5"
                >
                  {secondaryCta.label}
                </Link>
              </div>

              {beat === 0 && telemetryStrip}
            </div>
          </div>

          {/* Crisp Stage-Scoped Scroll Step Indicator (no fixed overlay, no glows) */}
          <div className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-30 flex-col gap-2 pointer-events-none">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`w-1.5 rounded-full transition-all duration-300 ${
                  beat === idx ? "h-8 bg-[#0E7967]" : "h-2 bg-black/20 dark:bg-white/25"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
