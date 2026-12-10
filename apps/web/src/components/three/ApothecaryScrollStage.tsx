"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowDown,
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

type ViewportTier = "mobile" | "tablet" | "desktop";

const RACK_SLOTS = [
  { left: "29%", top: "28%", panX: 3.5, panY: 4.0, rackLabel: "Bay A · Upper Amber Rack" },
  { left: "44%", top: "33%", panX: 0.5, panY: 3.5, rackLabel: "Bay B · Cold-Chain Shelf" },
  { left: "57%", top: "38%", panX: -2.5, panY: 2.0, rackLabel: "Bay C · Ceramic Formulations" },
  { left: "68%", top: "48%", panX: -3.5, panY: -1.5, rackLabel: "Marble Island · Counter Tray" },
] as const;

interface SpecimenSelectorDockProps {
  specimens: StageSpecimenItem[];
  selectedIdx: number;
  onSelect: (idx: number) => void;
  colorScheme: "explicit-light" | "explicit-dark" | "auto";
}

function SpecimenSelectorDock({
  specimens,
  selectedIdx,
  onSelect,
  colorScheme,
}: SpecimenSelectorDockProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [indicator, setIndicator] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    ready: boolean;
  }>({ left: 0, top: 0, width: 0, height: 0, ready: false });

  useLayoutEffect(() => {
    const updatePill = () => {
      const btn = btnRefs.current[selectedIdx];
      if (!btn) return;
      setIndicator({
        left: btn.offsetLeft,
        top: btn.offsetTop,
        width: btn.offsetWidth,
        height: btn.offsetHeight,
        ready: true,
      });
    };
    updatePill();

    const listEl = listRef.current;
    if (!listEl || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updatePill);
    ro.observe(listEl);
    return () => ro.disconnect();
  }, [selectedIdx, specimens]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      onSelect((selectedIdx + 1) % specimens.length);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      onSelect((selectedIdx - 1 + specimens.length) % specimens.length);
    }
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label="Select medicine specimen"
      onKeyDown={handleKeyDown}
      className="relative flex flex-wrap gap-1.5"
    >
      {indicator.ready && (
        <span
          aria-hidden="true"
          style={{
            transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
            width: `${indicator.width}px`,
            height: `${indicator.height}px`,
            transition:
              "transform 360ms cubic-bezier(0.22, 1, 0.36, 1), width 360ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className={`pointer-events-none absolute left-0 top-0 rounded-lg ${
            colorScheme === "explicit-dark"
              ? "bg-[#C7F36B]"
              : colorScheme === "explicit-light"
              ? "bg-[#071D1A]"
              : "bg-[#071D1A] dark:bg-[#C7F36B]"
          }`}
        />
      )}

      {specimens.map((sp, i) => {
        const active = selectedIdx === i;
        return (
          <button
            key={sp.id}
            ref={(el) => {
              btnRefs.current[i] = el;
            }}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(i)}
            className={`relative z-10 px-2.5 py-1 sm:px-3 sm:py-1 rounded-lg text-[11px] sm:text-[12px] font-medium cursor-pointer transition-colors duration-200 ${
              active
                ? colorScheme === "explicit-dark"
                  ? "text-[#071D1A]"
                  : colorScheme === "explicit-light"
                  ? "text-[#EFF8F4]"
                  : "text-[#EFF8F4] dark:text-[#071D1A]"
                : colorScheme === "explicit-dark"
                ? "text-[#B6D4CC] border border-[#1E3F38] bg-[#0C251F]/60 hover:text-white"
                : colorScheme === "explicit-light"
                ? "text-[#4A655E] border border-[#D8E7DF] bg-white hover:text-[#071D1A]"
                : "text-[var(--ink-muted)] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] hover:text-[var(--ink-primary)]"
            }`}
          >
            {sp.label}
          </button>
        );
      })}
    </div>
  );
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
  const storeFocusRef = useRef<HTMLDivElement | null>(null);
  const storeImgRef = useRef<HTMLImageElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);

  const selectedIdxRef = useRef<number>(0);
  const isBoxSealedRef = useRef<boolean>(false);
  const beatRef = useRef<number>(0);
  const lidPivotRef = useRef<THREE.Group | null>(null);
  const inspectGroupsRef = useRef<THREE.Group[]>([]);
  const wakeRendererRef = useRef<((ms?: number) => void) | null>(null);

  const [viewportTier, setViewportTier] = useState<ViewportTier>(() => {
    if (typeof window === "undefined") return "desktop";
    if (window.innerWidth < 768) return "mobile";
    if (window.innerWidth < 1024) return "tablet";
    return "desktop";
  });
  const [beat, setBeat] = useState<0 | 1 | 2 | 3>(0);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [isBoxSealed, setIsBoxSealed] = useState(false);
  const [hoverInteractive, setHoverInteractive] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    const mqMobile = window.matchMedia("(max-width: 767px)");
    const mqTablet = window.matchMedia("(max-width: 1023px)");
    const syncTier = () => {
      const next: ViewportTier = mqMobile.matches
        ? "mobile"
        : mqTablet.matches
        ? "tablet"
        : "desktop";
      setViewportTier((prev) => (prev === next ? prev : next));
    };
    syncTier();
    mqMobile.addEventListener("change", syncTier);
    mqTablet.addEventListener("change", syncTier);
    return () => {
      mqMobile.removeEventListener("change", syncTier);
      mqTablet.removeEventListener("change", syncTier);
    };
  }, []);

  // Synchronize smooth rack pan (Beat 0) + 3D specimen inspection transforms (Beats 1-3)
  useEffect(() => {
    selectedIdxRef.current = selectedIdx;
    beatRef.current = beat;

    const focusEl = storeFocusRef.current;
    if (focusEl) {
      if (beat === 0) {
        const slot = RACK_SLOTS[selectedIdx % RACK_SLOTS.length]!;
        gsap.to(focusEl, {
          scale: 1.05,
          xPercent: slot.panX,
          yPercent: slot.panY,
          duration: 0.72,
          ease: "power3.out",
        });
      } else {
        gsap.to(focusEl, {
          scale: 1,
          xPercent: 0,
          yPercent: 0,
          duration: 0.45,
          ease: "power2.out",
        });
      }
    }

    if (beat < 3 && isBoxSealedRef.current) {
      isBoxSealedRef.current = false;
      setIsBoxSealed(false);
    }

    const inspectGroups = inspectGroupsRef.current;
    if (inspectGroups.length > 0 && beat >= 1) {
      const sealed = beat === 3 && isBoxSealedRef.current;
      wakeRendererRef.current?.(950);

      inspectGroups.forEach((grp, idx) => {
        const active = idx === selectedIdx;
        let tx = 0;
        let ty = 0;
        let tz = 0;
        let rx = 0;
        let ry = 0;
        let rz = 0;
        let sc = 1;

        if (beat === 1) {
          if (active) {
            tz = 0.42;
            ty = 0.08;
            ry = 0.16;
            sc = 1.08;
          } else {
            tz = -0.2;
            sc = 0.94;
          }
        } else if (beat === 2) {
          if (active) {
            ty = 0.16;
            tz = 0.34;
            ry = 0.12;
            sc = 1.06;
          }
        } else if (beat === 3 && !sealed) {
          if (active) {
            ty = 0.46;
            tz = 0.28;
            rx = -0.14;
            rz = idx <= 1 ? 0.38 : 0;
            sc = 1.12;
          }
        }

        gsap.to(grp.position, {
          x: tx,
          y: ty,
          z: tz,
          duration: 0.72,
          ease: "power3.out",
          onUpdate: () => wakeRendererRef.current?.(180),
        });
        gsap.to(grp.rotation, {
          x: rx,
          y: ry,
          z: rz,
          duration: 0.72,
          ease: "power3.out",
        });
        gsap.to(grp.scale, {
          x: sc,
          y: sc,
          z: sc,
          duration: 0.72,
          ease: "power3.out",
        });
      });
    }
  }, [selectedIdx, beat]);

  // Sequence sealed/unpacked packing box lid cleanly around nested inspection lifts
  useEffect(() => {
    isBoxSealedRef.current = isBoxSealed;
    const lid = lidPivotRef.current;
    const inspectGroups = inspectGroupsRef.current;
    if (!lid) return;

    wakeRendererRef.current?.(1050);

    if (isBoxSealed) {
      inspectGroups.forEach((grp) => {
        gsap.to(grp.position, {
          x: 0,
          y: 0,
          z: 0,
          duration: 0.32,
          ease: "power2.inOut",
          onUpdate: () => wakeRendererRef.current?.(180),
        });
        gsap.to(grp.rotation, { x: 0, y: 0, z: 0, duration: 0.32, ease: "power2.inOut" });
        gsap.to(grp.scale, { x: 1, y: 1, z: 1, duration: 0.32, ease: "power2.inOut" });
      });
      gsap.to(lid.rotation, {
        x: 0,
        delay: 0.16,
        duration: 0.65,
        ease: "power3.inOut",
        onUpdate: () => wakeRendererRef.current?.(200),
      });
    } else {
      gsap.to(lid.rotation, {
        x: -1.28,
        duration: 0.68,
        ease: "power3.out",
        onUpdate: () => wakeRendererRef.current?.(200),
      });
      if (beatRef.current === 3) {
        inspectGroups.forEach((grp, idx) => {
          const active = idx === selectedIdxRef.current;
          gsap.to(grp.position, {
            x: 0,
            y: active ? 0.46 : 0,
            z: active ? 0.28 : 0,
            delay: 0.12,
            duration: 0.68,
            ease: "power3.out",
            onUpdate: () => wakeRendererRef.current?.(180),
          });
          gsap.to(grp.rotation, {
            x: active ? -0.14 : 0,
            y: 0,
            z: active && idx <= 1 ? 0.38 : 0,
            delay: 0.12,
            duration: 0.68,
            ease: "power3.out",
          });
          gsap.to(grp.scale, {
            x: active ? 1.12 : 1,
            y: active ? 1.12 : 1,
            z: active ? 1.12 : 1,
            delay: 0.12,
            duration: 0.68,
            ease: "power3.out",
          });
        });
      }
    }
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
      body: "Each verified bottle and blister card nests into our partitioned emerald pharmacy box. Drag to orbit, or click any medicine to lift and inspect.",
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

    const isMobile = viewportTier === "mobile";
    const isTablet = viewportTier === "tablet";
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
      isMobile ? 44 : isTablet ? 38 : 35,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      60
    );
    const lookTarget = new THREE.Vector3(0, 0, 0);
    camera.position.set(0, 0.25, isMobile ? 7.6 : isTablet ? 7.9 : 8.2);
    camera.lookAt(lookTarget);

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

    const rawAssets = [
      buildRealAmberBottle(primaryColor, anisotropy, specimens[0]),
      buildRealEmeraldDropper(primaryColor, anisotropy, specimens[1]),
      buildRealCompoundJar(accentColor, primaryColor, anisotropy, specimens[2]),
      buildRealBlisterPack(primaryColor),
    ] as const;

    const slotGroups = rawAssets.map((_, idx) => {
      const slot = new THREE.Group();
      slot.name = `slot-${idx}`;
      return slot;
    });
    const inspectGroups = rawAssets.map((meshGroup, idx) => {
      const inspect = new THREE.Group();
      inspect.name = `specimen-${idx}`;
      meshGroup.traverse((child) => {
        child.userData.specimenIdx = idx;
      });
      inspect.add(meshGroup);
      slotGroups[idx]!.add(inspect);
      return inspect;
    });

    const [bottle1, vial2, jar3, blister4] = slotGroups as [
      THREE.Group,
      THREE.Group,
      THREE.Group,
      THREE.Group,
    ];

    const brassDish = buildBrassDispensaryDish(primaryColor, accentColor);
    const marbleBench = buildMarbleWorkbench(anisotropy);
    const packingBox = buildRealPackingBox(anisotropy, accentColor);

    lidPivotRef.current = packingBox.lidPivot;
    inspectGroupsRef.current = inspectGroups;

    const benchX = isMobile ? 0 : isTablet ? -1.05 : -1.34;
    marbleBench.group.position.set(benchX, 0, 0);
    packingBox.group.position.set(benchX, 0, 0);
    brassDish.position.set(isMobile ? 1.05 : isTablet ? 0.05 : -0.18, -1.24, 1.48);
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

    const setInitialStoreState = () => {
      container.style.opacity = "0";
      if (storeBackdrop) storeBackdrop.style.opacity = "1";
      if (storeImg) {
        storeImg.style.transform = "scale(1) translate(0%, 0%)";
      }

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
      brassDish.position.set(isMobile ? 0.95 : isTablet ? 0.05 : -0.18, -1.24, 1.48);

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
            { x: isMobile ? -0.45 : isTablet ? 0.95 : 1.1, y: -0.05, z: 0.65, duration: 0.32 },
            0.1
          )
          .to(bottle1.scale, { x: 1, y: 1, z: 1, duration: 0.32 }, 0.1)
          .to(bottle1.rotation, { x: 0.08, y: 0.48, z: -0.03, duration: 0.32 }, 0.1)
          .to(
            vial2.position,
            { x: isMobile ? 0.55 : isTablet ? 2.05 : 2.42, y: -0.35, z: 0.95, duration: 0.32 },
            0.14
          )
          .to(vial2.scale, { x: 0.92, y: 0.92, z: 0.92, duration: 0.32 }, 0.14)
          .to(vial2.rotation, { x: 0.06, y: -0.42, z: 0.04, duration: 0.32 }, 0.14)

          .to(
            camera.position,
            { y: isMobile ? 1.45 : 1.78, z: isMobile ? 7.0 : isTablet ? 7.7 : 7.45, duration: 0.3 },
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

    const hoverTilt = { x: 0, y: 0 };
    const dragRot = { x: 0, y: 0 };
    const dragState = {
      active: false,
      startX: 0,
      startY: 0,
      baseRotX: 0,
      baseRotY: 0,
      movedDist: 0,
    };

    const raycaster = new THREE.Raycaster();
    const interactiveGroups = inspectGroups;

    let dirtyUntil = performance.now() + 250;
    let rafId = 0;
    const wakeRenderer = (durationMs = 750) => {
      dirtyUntil = Math.max(dirtyUntil, performance.now() + durationMs);
      if (!rafId) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };
    wakeRendererRef.current = wakeRenderer;

    const onPointerDown = (e: PointerEvent) => {
      if (beatRef.current < 1) return;
      dragState.active = true;
      dragState.startX = e.clientX;
      dragState.startY = e.clientY;
      dragState.baseRotX = dragRot.x;
      dragState.baseRotY = dragRot.y;
      dragState.movedDist = 0;
      setIsDragging(true);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      if (dragState.active) {
        const dx = e.clientX - dragState.startX;
        const dy = e.clientY - dragState.startY;
        dragState.movedDist = Math.max(dragState.movedDist, Math.hypot(dx, dy));
        dragRot.y = Math.max(-0.42, Math.min(0.42, dragState.baseRotY + dx * 0.0045));
        dragRot.x = Math.max(-0.2, Math.min(0.2, dragState.baseRotX + dy * 0.003));
        wakeRenderer(750);
        return;
      }

      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      hoverTilt.y = nx * 0.12;
      hoverTilt.x = -ny * 0.07;

      if (beatRef.current >= 1) {
        wakeRenderer(750);
        raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
        const hits = raycaster.intersectObjects(interactiveGroups, true);
        setHoverInteractive(hits.length > 0);
      } else {
        setHoverInteractive(false);
      }
    };

    const onPointerUp = () => {
      if (dragState.active) {
        dragState.active = false;
        setIsDragging(false);
      }
    };

    const onClick = (e: MouseEvent) => {
      if (beatRef.current < 1 || dragState.movedDist >= 6) return;
      wakeRenderer(900);
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
      const hits = raycaster.intersectObjects(interactiveGroups, true);
      if (hits[0]) {
        const udIdx = hits[0].object.userData?.specimenIdx;
        let idx = typeof udIdx === "number" ? udIdx : Number.NaN;
        if (Number.isNaN(idx)) {
          let obj: THREE.Object3D | null = hits[0].object;
          while (obj && !obj.name.startsWith("specimen-")) {
            obj = obj.parent;
          }
          if (obj) idx = Number(obj.name.replace("specimen-", ""));
        }
        if (!Number.isNaN(idx)) {
          if (isBoxSealedRef.current) setIsBoxSealed(false);
          setSelectedIdx(idx % Math.max(1, specimens.length));
        }
      }
    };

    container.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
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
      const stillDirty = now < dirtyUntil;

      if (!warmed || (containerVisible && stillDirty)) {
        warmed = true;
        camera.lookAt(lookTarget);
        const goalY = hoverTilt.y + dragRot.y;
        const goalX = hoverTilt.x + dragRot.x;
        rig.rotation.y += (goalY - rig.rotation.y) * 0.1;
        rig.rotation.x += (goalX - rig.rotation.x) * 0.1;
        renderer.render(scene, camera);
      }
      if (stillDirty && containerVisible) {
        rafId = requestAnimationFrame(renderLoop);
      }
    }
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      wakeRendererRef.current = null;
      lidPivotRef.current = null;
      inspectGroupsRef.current = [];
      container.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      container.removeEventListener("click", onClick);
      window.removeEventListener("resize", onResize);
      ctx?.revert();
      renderer.dispose();
    };
  }, [primaryColor, accentColor, specimens, viewportTier]);

  const handleSelectSpecimen = (idx: number) => {
    setSelectedIdx(idx);
    if (beat === 3 && isBoxSealed) {
      setIsBoxSealed(false);
    }
  };

  const handleScrollToRack = () => {
    const sec = sectionRef.current;
    if (!sec) return;
    const rect = sec.getBoundingClientRect();
    const sectionTop = rect.top + window.scrollY;
    window.scrollTo({
      top: Math.round(sectionTop + rect.height * 0.17),
      behavior: "smooth",
    });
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
      aria-label="Full-screen medical store shelf extraction to interactive 3D medicine packing showcase"
      style={{
        backgroundColor: surfaceColor ?? "var(--bg-frame)",
        color: inkColor ?? "var(--ink-primary)",
      }}
      className="relative w-full h-[320vh] md:h-[380vh] border-b border-black/10 dark:border-white/10"
    >
      <div className="sticky top-16 h-[calc(100svh-4rem)] w-full overflow-hidden">
        {/* Layer 1: True Full-Screen Edge-to-Edge Store Interior Backdrop (Beat 0 Hero -> Zoom Into Rack) */}
        <div
          ref={storeBackdropRef}
          className="absolute inset-0 w-full h-full z-10 overflow-hidden bg-[#0E241E]"
        >
          <div ref={storeFocusRef} className="absolute inset-0 will-change-transform">
            <Image
              ref={storeImgRef}
              src="/images/store-racks.jpg"
              alt="Sunlit medical store interior featuring floor-to-ceiling emerald racks filled with amber apothecary bottles and Calacatta marble dispensary island"
              fill
              priority
              sizes="100vw"
              className="object-cover object-center origin-[48%_32%]"
            />
          </div>

          {/* Crisp directional vignette scrim only on Beat 0 for bottom copy legibility without blur/glow */}
          {beat === 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(to top, rgba(7,29,26,0.88) 0%, rgba(7,29,26,0.48) 38%, rgba(7,29,26,0.06) 68%, rgba(7,29,26,0) 100%)",
              }}
            />
          )}

          {/* Beat 0 Interactive Shelf & Counter Hotspots */}
          {beat === 0 && (
            <div className="absolute inset-0 z-20 pointer-events-none">
              {specimens.slice(0, RACK_SLOTS.length).map((sp, i) => {
                const slot = RACK_SLOTS[i]!;
                const active = selectedIdx === i;
                const mobileTopClass =
                  i === 0
                    ? "top-[16%] sm:top-[28%]"
                    : i === 1
                    ? "top-[24%] sm:top-[33%]"
                    : i === 2
                    ? "top-[28%] sm:top-[38%]"
                    : "top-[32%] sm:top-[48%]";
                return (
                  <button
                    key={sp.id}
                    type="button"
                    data-testid={`rack-hotspot-${i}`}
                    onClick={() => handleSelectSpecimen(i)}
                    style={{ left: slot.left }}
                    aria-label={`Inspect ${sp.label} on ${slot.rackLabel}`}
                    className={`pointer-events-auto -translate-x-1/2 -translate-y-1/2 absolute inline-flex items-center gap-2 rounded-full border transition-all duration-300 cursor-pointer ${mobileTopClass} ${
                      i >= 2 ? "hidden sm:inline-flex" : ""
                    } ${
                      active
                        ? "bg-[#071D1A] border-[#C7F36B] text-[#EFF8F4] px-2.5 py-1 sm:px-3 sm:py-1.5 scale-105 z-30"
                        : "bg-[#071D1A]/85 border-white/75 text-white p-1.5 sm:px-2.5 sm:py-1 hover:scale-105 z-20"
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                        active ? "bg-[#C7F36B]" : "bg-white"
                      }`}
                    />
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        active ? "inline" : "hidden lg:inline"
                      }`}
                    >
                      {sp.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Layer 2: Full-Screen 3D Canvas on md+, Dedicated Upper 46svh Viewport on Mobile */}
        <div
          ref={canvasHostRef}
          className={`absolute inset-x-0 top-0 h-[46svh] md:h-full md:inset-0 w-full z-15 transition-opacity duration-200 ${
            beat === 0 ? "pointer-events-none" : "pointer-events-auto"
          } ${
            isDragging
              ? "cursor-grabbing"
              : hoverInteractive
              ? "cursor-pointer"
              : "cursor-grab"
          }`}
          aria-label="Interactive 3D pharmacy packing scene — drag to orbit, click any bottle to inspect"
        />

        {!webglReady && (
          <div className="absolute right-6 bottom-6 z-25 rounded-xl border border-black/15 bg-white px-4 py-2 text-[13px] text-[#071D1A]">
            Interactive Storefront Preview Active
          </div>
        )}

        {/* Layer 3: Editorial Content Overlay (Beat 0 Bottom Edge-to-Edge Anchor vs Beats 1-3 Responsive Side Card) */}
        <div className="relative z-20 mx-auto w-full max-w-[1360px] px-4 sm:px-8 h-full pointer-events-none">
          {beat === 0 ? (
            <div
              data-testid="apothecary-stage-copy"
              data-side="left"
              className="h-full flex flex-col justify-end pb-6 sm:pb-12 pt-2 pointer-events-none"
            >
              <div className="grid lg:grid-cols-12 items-end gap-3 sm:gap-5">
                {/* Beat 0 Bottom-Left Headline, Badges, CTAs & Optional Telemetry */}
                <div className="lg:col-span-6 space-y-2 sm:space-y-3 pointer-events-auto text-white">
                  {headerBadges && (
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">{headerBadges}</div>
                  )}

                  <div className="text-[11.5px] sm:text-[12px] font-medium text-white/80">
                    {activeCopy.tag}
                  </div>

                  <h1 className="text-[24px] sm:text-[40px] lg:text-[46px] font-semibold tracking-[-0.03em] leading-[1.06] text-white">
                    {activeCopy.title}
                  </h1>

                  <p className="text-[13px] sm:text-[15.5px] leading-[1.45] sm:leading-[1.55] text-white/85 max-w-[48ch]">
                    {activeCopy.body}
                  </p>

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
                      className="inline-flex h-9 sm:h-10 items-center px-4 sm:px-5 rounded-full text-[12.5px] sm:text-[13.5px] font-medium border border-white/35 bg-[#071D1A]/80 text-white hover:bg-[#071D1A]"
                    >
                      {secondaryCta.label}
                    </Link>
                  </div>

                  {telemetryStrip && (
                    <div className="hidden sm:block text-white [&_div]:text-white">
                      {telemetryStrip}
                    </div>
                  )}
                </div>

                {/* Beat 0 Bottom-Right Sleek Matte Dark-Forest Specimen Selector Dock */}
                {activeSpecimen && (
                  <div className="lg:col-span-5 lg:col-start-8 pointer-events-auto">
                    <div className="rounded-[20px] sm:rounded-[24px] border border-[#1E3F38] bg-[#071D1A] text-[#EFF8F4] p-3.5 sm:p-5 space-y-2.5 sm:space-y-3">
                      <div className="flex items-center justify-between gap-2 text-[11.5px] font-medium text-[#9AC0B6]">
                        <span>{RACK_SLOTS[selectedIdx % RACK_SLOTS.length]!.rackLabel}</span>
                        <button
                          type="button"
                          onClick={handleScrollToRack}
                          className="inline-flex items-center gap-1 text-[#C7F36B] hover:underline cursor-pointer"
                        >
                          Take from rack
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <SpecimenSelectorDock
                        specimens={specimens}
                        selectedIdx={selectedIdx}
                        onSelect={handleSelectSpecimen}
                        colorScheme="explicit-dark"
                      />

                      <div key={activeSpecimen.id} className="animate-specimen-enter space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-[13.5px] sm:text-[14.5px] truncate text-white">
                              {activeSpecimen.title}
                            </div>
                            <div className="text-[11.5px] sm:text-[12.5px] text-[#9AC0B6] truncate">
                              {activeSpecimen.subtitle}
                            </div>
                          </div>
                          <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#10382F] px-2 py-0.5 text-[11px] font-medium text-[#6EE7C8]">
                            <CheckCircle2 className="h-3 w-3" />
                            {activeSpecimen.badge}
                          </span>
                        </div>
                        <p className="hidden sm:block text-[12px] text-[#B7D5CD]">
                          {activeSpecimen.detail}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col justify-end md:grid md:grid-cols-12 items-center pb-3 md:pb-0">
              <div
                data-testid="apothecary-stage-copy"
                data-side={activeCopy.side}
                className={`w-full pointer-events-auto transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] md:col-span-6 lg:col-span-5 ${
                  isRightBeat ? "md:col-start-7 lg:col-start-8" : "md:col-start-1"
                }`}
              >
                <div
                  className={`rounded-[20px] sm:rounded-[24px] p-4 sm:p-6 space-y-2.5 sm:space-y-3.5 transition-colors duration-300 ${cardSurfaceClass}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] sm:text-[12px] font-medium opacity-75">
                    <span>{activeCopy.tag}</span>
                    <span className="hidden sm:inline-flex items-center gap-1">
                      <MousePointerClick className="h-3.5 w-3.5" />
                      Drag to orbit · Click bottle
                    </span>
                  </div>

                  <h2 className="text-[20px] sm:text-[31px] font-semibold tracking-[-0.025em] leading-[1.09]">
                    {activeCopy.title}
                  </h2>

                  <p className="text-[13px] sm:text-[15px] leading-[1.45] sm:leading-[1.55] opacity-80 max-w-[44ch]">
                    {activeCopy.body}
                  </p>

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
                      <SpecimenSelectorDock
                        specimens={specimens}
                        selectedIdx={selectedIdx}
                        onSelect={handleSelectSpecimen}
                        colorScheme={
                          surfaceColor
                            ? hasExplicitDark
                              ? "explicit-dark"
                              : "explicit-light"
                            : "auto"
                        }
                      />

                      <div key={activeSpecimen.id} className="animate-specimen-enter space-y-1">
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

                        <p className="hidden sm:block text-[12px] opacity-80">
                          {activeSpecimen.detail}
                        </p>
                      </div>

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
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Crisp Stage-Scoped Scroll Step Indicator */}
        <div className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-30 flex-col gap-2 pointer-events-none">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-1.5 rounded-full transition-all duration-300 ${
                beat === idx
                  ? beat === 0
                    ? "h-8 bg-[#C7F36B]"
                    : "h-8 bg-[#0E7967] dark:bg-[#C7F36B]"
                  : beat === 0
                  ? "h-2 bg-white/50"
                  : "h-2 bg-black/25 dark:bg-white/25"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
