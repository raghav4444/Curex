"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowUpRight,
  CheckCircle2,
  MousePointerClick,
  PackageCheck,
  PackageOpen,
} from "lucide-react";
import {
  createApothecaryEnvironment,
  buildRealAmberBottle,
  buildRealEmeraldDropper,
  buildRealCompoundJar,
  buildRealBlisterPack,
  buildBrassDispensaryDish,
  buildMarbleWorkbench,
  buildRealPackingBox,
} from "./apothecaryAssets";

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
  const storeBackdropRef = useRef<HTMLDivElement | null>(null);
  const storeImgRef = useRef<HTMLImageElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);

  const selectedIdxRef = useRef<number>(0);
  const isBoxSealedRef = useRef<boolean>(false);
  const beatRef = useRef<number>(0);
  const lidPivotRef = useRef<THREE.Group | null>(null);
  const specimenGroupsRef = useRef<THREE.Group[]>([]);
  const wakeRendererRef = useRef<((ms?: number) => void) | null>(null);

  const [beat, setBeat] = useState<0 | 1 | 2 | 3>(0);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [isBoxSealed, setIsBoxSealed] = useState(false);
  const [hoverInteractive, setHoverInteractive] = useState(false);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    selectedIdxRef.current = selectedIdx;
    wakeRendererRef.current?.(950);
  }, [selectedIdx]);

  useEffect(() => {
    beatRef.current = beat;
    if (beat < 3 && isBoxSealedRef.current) {
      isBoxSealedRef.current = false;
      setIsBoxSealed(false);
    }
    wakeRendererRef.current?.(650);
  }, [beat]);

  useEffect(() => {
    isBoxSealedRef.current = isBoxSealed;
    const lid = lidPivotRef.current;
    if (!lid) return;
    wakeRendererRef.current?.(900);
    gsap.to(lid.rotation, {
      x: isBoxSealed ? 0 : -1.28,
      duration: 0.72,
      ease: "power3.inOut",
      onUpdate: () => wakeRendererRef.current?.(250),
    });
  }, [isBoxSealed]);

  const beatCopies = [
    {
      side: "left" as const,
      title: headline,
      body: subheadline,
      tag: eyebrowLocation ?? "Dispensing Architecture",
    },
    {
      side: "left" as const,
      title: "Picked directly from our verified apothecary shelves.",
      body: "Scroll as amber formulations and cold-chain vials leave the rack, tracking exact batch identity and shelf-life horizons before counter inspection.",
      tag: "Step 01 · Picked From Shelf Rack",
    },
    {
      side: "right" as const,
      title: "Verified on marble alongside capsules & blister strips.",
      body: "Every dosage unit, sterile dropper, and ointment preparation sits together for pharmacist confirmation—expired lots automatically excluded.",
      tag: "Step 02 · Dispensary Marble Workbench",
    },
    {
      side: "right" as const,
      title: "Inside the interactive medicine packing scene.",
      body: "Each verified bottle and blister card nests into our partitioned emerald pharmacy box. Toggle the sealed flap or click any medicine to inspect.",
      tag: "Step 03 · Interactive Medicine Packing Scene",
    },
  ];

  useEffect(() => {
    const container = canvasHostRef.current;
    const section = sectionRef.current;
    const storeBackdrop = storeBackdropRef.current;
    const storeImg = storeImgRef.current;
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

    const isMobile = window.innerWidth < 768;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
    renderer.setSize(container.clientWidth, Math.max(container.clientHeight, 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    scene.environment = createApothecaryEnvironment();

    const camera = new THREE.PerspectiveCamera(
      isMobile ? 42 : 35,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      60
    );
    const lookTarget = new THREE.Vector3(0, 0, 0);
    camera.position.set(0, 0.25, isMobile ? 7.4 : 8.2);
    camera.lookAt(lookTarget);

    // Sunlit window + overhead apothecary gallery shadows matching store-racks.jpg
    const ambient = new THREE.HemisphereLight("#FFFDF8", "#183B31", 0.55);
    const sunKeyLight = new THREE.DirectionalLight("#FFF8EE", 2.35);
    sunKeyLight.position.set(-5.2, 7.5, 4.8);
    sunKeyLight.castShadow = true;
    sunKeyLight.shadow.mapSize.set(512, 512);
    sunKeyLight.shadow.camera.near = 1;
    sunKeyLight.shadow.camera.far = 22;
    sunKeyLight.shadow.camera.left = -5.5;
    sunKeyLight.shadow.camera.right = 5.5;
    sunKeyLight.shadow.camera.top = 5;
    sunKeyLight.shadow.camera.bottom = -5;
    sunKeyLight.shadow.bias = -0.0005;

    const rimFill = new THREE.DirectionalLight("#DCECE6", 0.85);
    rimFill.position.set(5.5, 3.2, -3.5);
    scene.add(ambient, sunKeyLight, rimFill);

    const rig = new THREE.Group();
    scene.add(rig);

    const bottle1 = buildRealAmberBottle(primaryColor, anisotropy, specimens[0]);
    const vial2 = buildRealEmeraldDropper(primaryColor, anisotropy, specimens[1]);
    const jar3 = buildRealCompoundJar(accentColor, primaryColor, anisotropy, specimens[2]);
    const blister4 = buildRealBlisterPack(primaryColor);
    const brassDish = buildBrassDispensaryDish(primaryColor, accentColor);
    const marbleBench = buildMarbleWorkbench(anisotropy);
    const packingBox = buildRealPackingBox(anisotropy, accentColor);

    lidPivotRef.current = packingBox.lidPivot;
    specimenGroupsRef.current = [bottle1, vial2, jar3, blister4];

    const benchX = isMobile ? 0 : -1.34;
    marbleBench.group.position.set(benchX, 0, 0);
    packingBox.group.position.set(benchX, 0, 0);
    brassDish.position.set(isMobile ? 1.05 : -0.18, -1.24, 1.48);
    brassDish.scale.setScalar(isMobile ? 0.72 : 0.82);

    rig.add(
      marbleBench.group,
      packingBox.group,
      brassDish,
      bottle1,
      vial2,
      jar3,
      blister4
    );

    // Beat 0: Canvas starts hidden behind clean medical store photo until scroll draws bottles from rack
    const setInitialStoreState = () => {
      container.style.opacity = "0";
      if (storeBackdrop) storeBackdrop.style.opacity = "1";
      if (storeImg) {
        storeImg.style.transform = "scale(1) translate(0%, 0%)";
      }

      // Recessed up on the green wall rack behind camera foreground ready to sweep out
      bottle1.position.set(isMobile ? -0.35 : 0.85, 0.9, -4.8);
      bottle1.rotation.set(0.05, -0.35, 0);
      bottle1.scale.setScalar(0.32);

      vial2.position.set(isMobile ? 0.45 : 2.15, 0.75, -5.2);
      vial2.rotation.set(0.05, 0.3, 0);
      vial2.scale.setScalar(0.3);

      jar3.position.set(isMobile ? 0.5 : -0.6, -4.8, 0.2);
      jar3.scale.setScalar(0.76);

      blister4.position.set(isMobile ? 1.15 : 0.1, -5.0, 0.45);
      blister4.rotation.set(-0.25, 0.28, 0.12);
      blister4.scale.setScalar(0.8);

      brassDish.position.y = -4.2;
      packingBox.lidPivot.rotation.x = -1.62;
    };
    setInitialStoreState();

    // Pre-settled packed state for reduced-motion accessibility
    if (reduceMotion) {
      setBeat(3);
      container.style.opacity = "1";
      if (storeBackdrop) storeBackdrop.style.opacity = "0";
      camera.position.set(0, isMobile ? 1.45 : 1.78, isMobile ? 7.0 : 7.4);
      lookTarget.set(0, -0.58, 0);
      camera.lookAt(lookTarget);

      for (const m of marbleBench.materials) (m as THREE.MeshStandardMaterial).opacity = 1;
      for (const m of packingBox.materials) (m as THREE.MeshStandardMaterial).opacity = 1;

      packingBox.lidPivot.rotation.x = -1.28;
      brassDish.position.set(isMobile ? 0.95 : -0.18, -1.24, 1.48);

      bottle1.position.set(benchX - 1.5, -0.78, -0.18);
      bottle1.rotation.set(0.18, 0.35, -Math.PI / 2);
      bottle1.scale.setScalar(0.62);

      vial2.position.set(benchX - 1.05, -0.82, 0.56);
      vial2.rotation.set(0.16, 0.2, -Math.PI / 2);
      vial2.scale.setScalar(0.62);

      jar3.position.set(benchX + 0.04, -0.76, -0.04);
      jar3.rotation.set(0, 0.22, 0);
      jar3.scale.setScalar(0.76);

      blister4.position.set(benchX + 1.34, -0.72, 0.06);
      blister4.rotation.set(-0.62, -0.16, 0.08);
      blister4.scale.setScalar(0.76);
    }

    let ctx: gsap.Context | null = null;
    if (!reduceMotion) {
      ctx = gsap.context(() => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: "76% bottom",
            scrub: 0.45,
            onUpdate: (self) => {
              wakeRenderer(450);
              const p = self.progress;
              if (p < 0.16) setBeat(0);
              else if (p < 0.44) setBeat(1);
              else if (p < 0.72) setBeat(2);
              else setBeat(3);
            },
          },
        });

        // Beat 0 -> Beat 1 (0.00 -> 0.38): Zoom into the green shelf rack & lift bottle #1 + vial #2 forward
        if (storeImg && storeBackdrop) {
          tl.to(
            storeImg,
            {
              scale: 2.05,
              xPercent: -6,
              yPercent: 12,
              duration: 0.36,
              ease: "power2.inOut",
            },
            0.04
          )
            .to(storeBackdrop, { opacity: 0.22, duration: 0.28 }, 0.14)
            .to(storeBackdrop, { opacity: 0, duration: 0.18 }, 0.42);
        }

        tl.fromTo(
          container,
          { opacity: 0 },
          { opacity: 1, duration: 0.16 },
          0.1
        )
          .to(
            bottle1.position,
            { x: isMobile ? -0.45 : 1.05, y: -0.05, z: 0.65, duration: 0.32 },
            0.1
          )
          .to(bottle1.scale, { x: 1, y: 1, z: 1, duration: 0.32 }, 0.1)
          .to(bottle1.rotation, { x: 0.08, y: 0.48, z: -0.03, duration: 0.32 }, 0.1)
          .to(
            vial2.position,
            { x: isMobile ? 0.55 : 2.42, y: -0.35, z: 0.95, duration: 0.32 },
            0.14
          )
          .to(vial2.scale, { x: 0.92, y: 0.92, z: 0.92, duration: 0.32 }, 0.14)
          .to(vial2.rotation, { x: 0.06, y: -0.42, z: 0.04, duration: 0.32 }, 0.14)

          // Beat 1 -> Beat 2 (0.38 -> 0.68): Rise camera onto sunlit marble counter, stand left, introduce Jar + Blister + Brass Dish
          .to(
            camera.position,
            { y: isMobile ? 1.45 : 1.78, z: isMobile ? 7.0 : 7.45, duration: 0.3 },
            0.38
          )
          .to(lookTarget, { y: -0.58, duration: 0.3 }, 0.38)
          .to(marbleBench.materials, { opacity: 1, duration: 0.24 }, 0.4)
          .to(brassDish.position, { y: -1.24, duration: 0.28 }, 0.44)
          .to(
            bottle1.position,
            { x: benchX - 1.55, y: -0.2, z: -0.15, duration: 0.3 },
            0.4
          )
          .to(bottle1.scale, { x: 0.92, y: 0.92, z: 0.92, duration: 0.3 }, 0.4)
          .to(bottle1.rotation, { x: 0, y: 0.24, z: 0, duration: 0.3 }, 0.4)
          .to(
            vial2.position,
            { x: benchX - 0.55, y: -0.48, z: 0.38, duration: 0.3 },
            0.4
          )
          .to(vial2.rotation, { x: 0, y: -0.28, z: 0, duration: 0.3 }, 0.4)
          .to(
            jar3.position,
            { x: benchX + 0.45, y: -0.78, z: -0.08, duration: 0.28 },
            0.46
          )
          .to(jar3.rotation, { x: 0, y: 0.15, z: 0, duration: 0.28 }, 0.46)
          .to(
            blister4.position,
            { x: benchX + 1.45, y: -0.45, z: 0.25, duration: 0.28 },
            0.48
          )
          .to(blister4.rotation, { x: -0.28, y: -0.22, z: 0.05, duration: 0.28 }, 0.48)

          // Beat 2 -> Beat 3 (0.68 -> 1.00): Interactive Medicine Packing Scene! Rigid partitioned box arrives & medicines nest cleanly inside!
          .to(packingBox.materials, { opacity: 1, duration: 0.26 }, 0.68)
          .to(
            bottle1.position,
            { x: benchX - 1.5, y: -0.78, z: -0.18, duration: 0.3 },
            0.7
          )
          .to(bottle1.scale, { x: 0.62, y: 0.62, z: 0.62, duration: 0.3 }, 0.7)
          .to(bottle1.rotation, { x: 0.18, y: 0.35, z: -Math.PI / 2, duration: 0.3 }, 0.7)
          .to(
            vial2.position,
            { x: benchX - 1.05, y: -0.82, z: 0.56, duration: 0.3 },
            0.7
          )
          .to(vial2.scale, { x: 0.62, y: 0.62, z: 0.62, duration: 0.3 }, 0.7)
          .to(vial2.rotation, { x: 0.16, y: 0.2, z: -Math.PI / 2, duration: 0.3 }, 0.7)
          .to(
            jar3.position,
            { x: benchX + 0.04, y: -0.76, z: -0.04, duration: 0.3 },
            0.7
          )
          .to(jar3.scale, { x: 0.76, y: 0.76, z: 0.76, duration: 0.3 }, 0.7)
          .to(jar3.rotation, { x: 0, y: 0.22, z: 0, duration: 0.3 }, 0.7)
          .to(
            blister4.position,
            { x: benchX + 1.34, y: -0.72, z: 0.06, duration: 0.3 },
            0.7
          )
          .to(blister4.scale, { x: 0.76, y: 0.76, z: 0.76, duration: 0.3 }, 0.7)
          .to(blister4.rotation, { x: -0.62, y: -0.16, z: 0.08, duration: 0.3 }, 0.7)
          .to(packingBox.lidPivot.rotation, { x: -1.28, duration: 0.26 }, 0.74);
      }, section);
    }

    const targetTilt = { x: 0, y: 0 };
    const raycaster = new THREE.Raycaster();
    const interactiveGroups = [bottle1, vial2, jar3, blister4];

    let dirtyUntil = performance.now() + 250;
    let rafId = 0;
    const wakeRenderer = (durationMs = 750) => {
      dirtyUntil = Math.max(dirtyUntil, performance.now() + durationMs);
      if (!rafId) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };
    wakeRendererRef.current = wakeRenderer;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      targetTilt.y = nx * 0.14;
      targetTilt.x = -ny * 0.08;

      if (beatRef.current >= 1) {
        wakeRenderer(750);
        raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
        const hits = raycaster.intersectObjects(interactiveGroups, true);
        setHoverInteractive(hits.length > 0);
      } else {
        setHoverInteractive(false);
      }
    };

    const onClick = (e: MouseEvent) => {
      if (beatRef.current < 1) return;
      wakeRenderer(900);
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
          if (!Number.isNaN(idx)) {
            if (isBoxSealedRef.current) setIsBoxSealed(false);
            setSelectedIdx(idx % Math.max(1, specimens.length));
          }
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
      wakeRenderer(300);
    };
    window.addEventListener("resize", onResize);

    let warmed = false;
    function renderLoop() {
      rafId = 0;
      const now = performance.now();
      const containerVisible = parseFloat(container?.style.opacity || "0") > 0.01;
      if (!warmed || (containerVisible && now < dirtyUntil)) {
        warmed = true;
        camera.lookAt(lookTarget);
        rig.rotation.y += (targetTilt.y - rig.rotation.y) * 0.08;
        rig.rotation.x += (targetTilt.x - rig.rotation.x) * 0.08;

        // Tactile interactive inspection lift when a medicine specimen is selected inside the packing tray
        if (beatRef.current === 3 && !isBoxSealedRef.current) {
          const activeIdx = selectedIdxRef.current;
          interactiveGroups.forEach((grp, idx) => {
            const restY = idx === 0 ? -0.78 : idx === 1 ? -0.82 : idx === 2 ? -0.76 : -0.72;
            const targetLift = idx === activeIdx ? -0.34 : restY;
            grp.position.y += (targetLift - grp.position.y) * 0.14;
          });
        }

        renderer.render(scene, camera);
      }
      if (now < dirtyUntil && containerVisible) {
        rafId = requestAnimationFrame(renderLoop);
      }
    }
    // Schedule first static frame asynchronously so initial React mount & reducedMotion commit immediately
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      wakeRendererRef.current = null;
      window.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("click", onClick);
      window.removeEventListener("resize", onResize);
      ctx?.revert();
      renderer.dispose();
    };
  }, [primaryColor, accentColor, specimens]);

  const handleSelectSpecimen = (idx: number) => {
    setSelectedIdx(idx);
    if (beat === 3 && isBoxSealed) {
      setIsBoxSealed(false);
    }
  };

  const activeCopy = beatCopies[beat] ?? beatCopies[0]!;
  const activeSpecimen = specimens[selectedIdx] ?? specimens[0];
  const isRightBeat = activeCopy.side === "right";
  const isPackingBeat = beat === 3;
  const hasExplicitDark = surfaceColor?.toLowerCase() === "#071d1a";

  const cardSurfaceClass = surfaceColor
    ? hasExplicitDark
      ? isPackingBeat
        ? "bg-[#0B1F1B] border-2 border-[#C7F36B] text-[#EFF8F4]"
        : "bg-[#0B1F1B] border border-[#1E3F38] text-[#EFF8F4]"
      : isPackingBeat
      ? "bg-white border-2 border-[#071D1A] text-[#071D1A]"
      : "bg-white border border-[#D4E4DC] text-[#071D1A]"
    : isPackingBeat
    ? "bg-[var(--bg-sheet)] border-2 border-[#071D1A] dark:border-[#C7F36B] text-[var(--ink-primary)]"
    : "bg-[var(--bg-sheet)] border border-[var(--border-hairline)] text-[var(--ink-primary)]";

  return (
    <section
      ref={sectionRef}
      data-testid="apothecary-3d-stage"
      data-beat={beat}
      aria-label="Medical store shelf extraction to interactive 3D medicine packing showcase"
      style={{
        backgroundColor: surfaceColor ?? "var(--bg-frame)",
        color: inkColor ?? "var(--ink-primary)",
      }}
      className="relative w-full h-[320vh] md:h-[380vh] border-b border-black/10 dark:border-white/10"
    >
      <div className="sticky top-16 h-[calc(100svh-4rem)] w-full overflow-hidden flex flex-col justify-center">
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-8 h-full relative flex flex-col md:grid md:grid-cols-12 items-center justify-start md:justify-center gap-3 md:gap-6 py-2 md:py-0">
          {/* Unified Visual Stage Container (Layered identically on mobile; independent spatial frames on desktop) */}
          <div className="shrink-0 relative h-[215px] sm:h-[250px] w-full md:contents">
            {/* Layer 1: Beat 0 Medical Store Interior Photography + Zoom Into Rack */}
            <div
              ref={storeBackdropRef}
              className="absolute inset-0 md:right-8 md:left-auto md:top-1/2 md:-translate-y-1/2 md:h-[78%] md:w-[56%] rounded-[20px] sm:rounded-[28px] overflow-hidden border border-[#C6D8CE] dark:border-[#1E3F38] bg-[#DCE8E2] z-10 pointer-events-none"
            >
              <Image
                ref={storeImgRef}
                src="/images/store-racks.jpg"
                alt="Sunlit medical store interior featuring floor-to-ceiling emerald racks filled with amber apothecary bottles and Calacatta marble dispensary island"
                fill
                priority
                sizes="(max-width: 768px) 100vw, 56vw"
                className="object-cover object-center origin-[48%_32%]"
              />

              {/* Crisp architectural shelf coordinate labels over the store rack (Beat 0 only) */}
              {beat === 0 && (
                <div className="hidden sm:flex absolute bottom-3 left-3 right-3 items-center justify-between gap-2 pointer-events-auto">
                  <div className="rounded-xl bg-[#071D1A] text-[#EFF8F4] px-3 py-1.5 text-[12px] font-medium">
                    Rack Bay A–D · Batch Verified Inventory
                  </div>
                  <div className="rounded-xl bg-white text-[#071D1A] border border-[#D4E4DC] px-3 py-1.5 text-[12px] font-medium">
                    Scroll to pull from shelf ↓
                  </div>
                </div>
              )}
            </div>

            {/* Layer 2: Photorealistic PBR Three.js 3D Rack Extraction & Packing Workbench Canvas */}
            <div
              ref={canvasHostRef}
              className={`absolute inset-0 w-full h-full z-15 transition-opacity duration-200 ${
                beat === 0 ? "pointer-events-none" : "pointer-events-auto"
              } ${hoverInteractive ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"}`}
              aria-label="Interactive 3D pharmacy packing scene — move cursor to tilt, click a medicine to inspect"
            />
          </div>

          {!webglReady && (
            <div className="md:col-span-6 md:col-start-7 rounded-2xl border border-black/15 bg-white p-6 text-center text-[14px] text-[#071D1A]">
              Interactive Storefront Preview Active
            </div>
          )}

          {/* Layer 3: Editorial Narrative Card (Left on Beats 0-1 -> Right on Beats 2-3) */}
          <div
            data-testid="apothecary-stage-copy"
            data-side={activeCopy.side}
            className={`relative z-20 w-full pointer-events-auto transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] md:col-span-5 ${
              isRightBeat ? "md:col-start-8" : "md:col-start-1"
            }`}
          >
            <div
              className={`rounded-[20px] sm:rounded-[24px] p-4 sm:p-6 space-y-2.5 sm:space-y-3.5 transition-colors duration-300 ${cardSurfaceClass}`}
            >
              {beat === 0 && headerBadges && (
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">{headerBadges}</div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] sm:text-[12px] font-medium opacity-75">
                <span>{activeCopy.tag}</span>
                {beat >= 1 && (
                  <span className="hidden sm:inline-flex items-center gap-1">
                    <MousePointerClick className="h-3.5 w-3.5" />
                    Click bottles on workbench
                  </span>
                )}
              </div>

              {beat === 0 ? (
                <h1 className="text-[22px] sm:text-[38px] font-semibold tracking-[-0.03em] leading-[1.07]">
                  {activeCopy.title}
                </h1>
              ) : (
                <h2 className="text-[20px] sm:text-[31px] font-semibold tracking-[-0.025em] leading-[1.09]">
                  {activeCopy.title}
                </h2>
              )}

              <p className="text-[13px] sm:text-[15px] leading-[1.45] sm:leading-[1.55] opacity-80 max-w-[44ch]">
                {activeCopy.body}
              </p>

              {/* Specimen Queue & Live Packing Controls */}
              {activeSpecimen && (
                <div
                  className={`rounded-xl sm:rounded-2xl border p-2.5 sm:p-3.5 space-y-2 ${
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
                        onClick={() => handleSelectSpecimen(i)}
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
                      <div className="font-semibold text-[13.5px] sm:text-[14.5px] truncate">
                        {activeSpecimen.title}
                      </div>
                      <div className="text-[11.5px] sm:text-[12.5px] opacity-75 truncate">
                        {activeSpecimen.subtitle}
                      </div>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#E3F5EF] px-2 py-0.5 text-[11px] font-medium text-[#0A5D4F]">
                      <CheckCircle2 className="h-3 w-3" />
                      {activeSpecimen.badge}
                    </span>
                  </div>

                  <p className="hidden sm:block text-[12px] opacity-80">{activeSpecimen.detail}</p>

                  {isPackingBeat && (
                    <div className="pt-1 flex flex-wrap items-center gap-2 border-t border-black/10 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => setIsBoxSealed((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#071D1A] text-[#EFF8F4] dark:bg-[#C7F36B] dark:text-[#071D1A] px-3 py-1.5 text-[12px] font-medium cursor-pointer hover:opacity-90 transition-opacity"
                      >
                        {isBoxSealed ? (
                          <>
                            <PackageOpen className="h-3.5 w-3.5" />
                            Unpack &amp; Inspect Medicines
                          </>
                        ) : (
                          <>
                            <PackageCheck className="h-3.5 w-3.5" />
                            Seal Dispensary Packing Box
                          </>
                        )}
                      </button>
                      <span className="text-[11.5px] opacity-70">
                        {isBoxSealed
                          ? "Lid sealed · Click to inspect inside"
                          : "Click medicines in tray to lift & inspect"}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-0.5">
                <Link
                  href={primaryCta.href}
                  className="inline-flex h-9 sm:h-10 items-center gap-1.5 px-4 sm:px-5 rounded-full text-[13px] sm:text-[14px] font-medium text-white transition-transform active:scale-[0.98]"
                  style={{ backgroundColor: primaryColor }}
                >
                  {primaryCta.label}
                  <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </Link>
                <Link
                  href={secondaryCta.href}
                  className="inline-flex h-9 sm:h-10 items-center px-4 sm:px-5 rounded-full text-[12.5px] sm:text-[13.5px] font-medium border border-current/20 hover:bg-black/5"
                >
                  {secondaryCta.label}
                </Link>
              </div>

              {beat === 0 && telemetryStrip}
            </div>
          </div>

          {/* Crisp Stage-Scoped Scroll Step Indicator */}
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
