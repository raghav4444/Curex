import * as THREE from "three";

export interface AssetSpecimenSpec {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  detail: string;
  badge: string;
}

/**
 * Generates an instant (sub-1ms) equirectangular studio + sunlit apothecary
 * reflection texture matching the window and green cabinet light of store-racks.jpg,
 * avoiding heavy synchronous PMREM ReadPixels GPU stalls.
 */
export function createApothecaryEnvironment(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    // Deep forest apothecary room ambient base gradient
    const bg = ctx.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, "#D4DDD8");
    bg.addColorStop(0.45, "#234338");
    bg.addColorStop(1, "#0B1F1B");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 128);

    // Tall sunlit street window softbox panel on Left (matches store-racks.jpg)
    ctx.fillStyle = "#FFFDF6";
    ctx.fillRect(28, 16, 44, 72);

    // Crisp overhead studio gallery strip for clean vertical amber glass speculars
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(108, 6, 48, 22);

    // Secondary warm marble bounce reflector on lower center
    ctx.fillStyle = "#EAE4D8";
    ctx.fillRect(16, 90, 224, 24);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPaperTexture(
  brandTitle: string,
  subtitle: string,
  badgeText: string,
  accentHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Warm off-white cotton paper base
    ctx.fillStyle = "#F6F3EB";
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle organic paper speckle grain
    ctx.fillStyle = "rgba(7, 29, 26, 0.025)";
    for (let i = 0; i < 2400; i++) {
      const gx = (i * 97) % 1024;
      const gy = (i * 53 + Math.floor(i / 17) * 19) % 512;
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Top architectural header stripe
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 1024, 58);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 22px sans-serif";
    ctx.fillText("Rx DISPENSARY VERIFIED PREPARATION", 44, 37);

    // Hairline ink border box
    ctx.strokeStyle = "rgba(7, 29, 26, 0.22)";
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 82, 960, 398);
    ctx.strokeStyle = "rgba(7, 29, 26, 0.1)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(44, 94, 936, 374);

    // Rx typographic ligature mark
    ctx.fillStyle = "#071D1A";
    ctx.font = "700 44px serif";
    ctx.fillText("Rx", 72, 160);

    // Primary medicine title
    ctx.fillStyle = "#071D1A";
    ctx.font = "600 46px sans-serif";
    ctx.fillText(brandTitle.slice(0, 22), 146, 162);

    // Divider hairline
    ctx.fillStyle = "rgba(7, 29, 26, 0.15)";
    ctx.fillRect(72, 190, 880, 2);

    // Subtitle / strength / salt
    ctx.fillStyle = "rgba(7, 29, 26, 0.78)";
    ctx.font = "500 30px sans-serif";
    ctx.fillText(subtitle.slice(0, 34), 72, 242);

    // Micro statutory print lines
    ctx.fillStyle = "rgba(7, 29, 26, 0.56)";
    ctx.font = "500 20px monospace";
    ctx.fillText("BATCH FEFO VERIFIED · TEMP CONTROLLED · STORE IN COOL DRY PLACE", 72, 292);
    ctx.fillText("DISPENSE ONLY PER PHARMACIST INSPECTION · DO NOT EXCEED DOSE", 72, 326);

    // Crisp bottom availability pill + barcode bars
    ctx.fillStyle = accentHex;
    ctx.fillRect(72, 372, 250, 56);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 24px sans-serif";
    ctx.fillText(badgeText.toUpperCase().slice(0, 16), 96, 408);

    // Crisp monochrome barcode motif on bottom right
    ctx.fillStyle = "#071D1A";
    let bx = 740;
    const widths = [4, 2, 7, 3, 2, 6, 4, 2, 8, 3, 5, 2, 6, 3, 4, 7, 2, 5];
    for (const w of widths) {
      ctx.fillRect(bx, 368, w, 60);
      bx += w + 5;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createMarbleTexture(anisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");

  const r = document.createElement("canvas");
  r.width = size;
  r.height = size;
  const rctx = r.getContext("2d");

  if (ctx && rctx) {
    // Warm Calacatta marble base matching store-racks.jpg foreground island
    ctx.fillStyle = "#EFECE5";
    ctx.fillRect(0, 0, size, size);

    rctx.fillStyle = "#3E3E3E";
    rctx.fillRect(0, 0, size, size);

    // Organic soft warm grey-taupe & subtle gold veining
    for (let v = 0; v < 22; v++) {
      ctx.beginPath();
      rctx.beginPath();
      let x = ((v * 67) % size) - 60;
      let y = ((v * 43) % size) - 40;
      ctx.moveTo(x, y);
      rctx.moveTo(x, y);

      for (let s = 0; s < 12; s++) {
        x += 36 + Math.sin(v + s * 0.7) * 20;
        y += 24 + Math.cos(v * 0.5 + s) * 18;
        ctx.lineTo(x, y);
        rctx.lineTo(x, y);
      }
      ctx.strokeStyle =
        v % 4 === 0 ? "rgba(172, 154, 126, 0.22)" : "rgba(128, 126, 120, 0.16)";
      ctx.lineWidth = 1.2 + (v % 3) * 0.9;
      ctx.stroke();

      rctx.strokeStyle = "rgba(120, 120, 120, 0.3)";
      rctx.lineWidth = ctx.lineWidth;
      rctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap };
}

function createFoilBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#A4A4A4";
    ctx.lineWidth = 1;
    for (let i = -256; i < 512; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 256, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 7);
  return tex;
}

function createFlutedBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#555555";
    ctx.fillRect(0, 0, 128, 32);
    ctx.fillStyle = "#EAEAEA";
    for (let x = 0; x < 128; x += 4) {
      ctx.fillRect(x, 0, 2, 32);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function buildKnurledCap(
  radius: number,
  height: number,
  colorHex: string,
  metalness: number,
  roughness: number
): THREE.Group {
  const capGroup = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness,
    roughness,
    bumpMap: createFlutedBumpTexture(),
    bumpScale: 0.014,
  });

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.99, radius, height, 40),
    baseMat
  );
  core.castShadow = true;
  capGroup.add(core);

  // Stepped bevel top lid ring
  const topLip = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.88, radius * 0.98, height * 0.14, 40),
    new THREE.MeshStandardMaterial({ color: colorHex, metalness, roughness })
  );
  topLip.position.y = height * 0.54;
  capGroup.add(topLip);

  return capGroup;
}

export function buildRealAmberBottle(
  primaryColor: string,
  anisotropy: number,
  spec?: AssetSpecimenSpec
): THREE.Group {
  const group = new THREE.Group();
  group.name = "specimen-0";

  // High-segment Boston round silhouette with concave heel & molded drip neck bead
  const outerProfile = [
    new THREE.Vector2(0.0, 0.04),
    new THREE.Vector2(0.46, 0.02),
    new THREE.Vector2(0.56, 0.0),
    new THREE.Vector2(0.61, 0.08),
    new THREE.Vector2(0.61, 1.24),
    new THREE.Vector2(0.58, 1.38),
    new THREE.Vector2(0.46, 1.54),
    new THREE.Vector2(0.25, 1.68),
    new THREE.Vector2(0.24, 1.88),
    new THREE.Vector2(0.275, 1.92),
    new THREE.Vector2(0.23, 1.98),
    new THREE.Vector2(0.23, 2.08),
    new THREE.Vector2(0.0, 2.08),
  ];

  const outerGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#8D3D0D"),
    roughness: 0.05,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.54,
    reflectivity: 0.96,
    envMapIntensity: 2.35,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });

  const outerShell = new THREE.Mesh(new THREE.LatheGeometry(outerProfile, 64), outerGlassMat);
  outerShell.position.y = -1.04;
  outerShell.castShadow = true;
  outerShell.renderOrder = 2;
  group.add(outerShell);

  // Inner dark amber viscous liquid fill (~70% height) + curved meniscus top
  const liquidProfile = [
    new THREE.Vector2(0.0, 0.12),
    new THREE.Vector2(0.54, 0.12),
    new THREE.Vector2(0.545, 1.18),
    new THREE.Vector2(0.42, 1.21),
    new THREE.Vector2(0.0, 1.19),
  ];
  const liquidMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#361102"),
    roughness: 0.14,
    clearcoat: 0.9,
    envMapIntensity: 1.6,
  });
  const liquidMesh = new THREE.Mesh(new THREE.LatheGeometry(liquidProfile, 56), liquidMat);
  liquidMesh.position.y = -1.04;
  liquidMesh.castShadow = true;
  group.add(liquidMesh);

  // Anodized silver aluminum tamper-evident collar band under the bakelite cap
  const tamperRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.265, 0.275, 0.06, 48),
    new THREE.MeshStandardMaterial({ color: "#D4DCD8", metalness: 0.9, roughness: 0.22 })
  );
  tamperRing.position.y = 0.88;
  group.add(tamperRing);

  // Knurled matte black bakelite screw cap
  const cap = buildKnurledCap(0.295, 0.34, "#101614", 0.22, 0.42);
  cap.position.y = 1.08;
  group.add(cap);

  // High-DPI cotton paper apothecary label sitting on cylinder wall
  const labelTex = createPaperTexture(
    spec?.title ?? "Amber Oral Formulation",
    spec?.subtitle ?? "USP Cold-Stored · Verified Batch",
    spec?.badge ?? "Available",
    primaryColor,
    anisotropy
  );
  const labelMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.614, 0.614, 0.9, 64, 1, true, -1.18, 2.36),
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.82,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  labelMesh.position.y = -0.34;
  labelMesh.castShadow = true;
  labelMesh.renderOrder = 3;
  group.add(labelMesh);

  return group;
}

export function buildRealEmeraldDropper(
  primaryColor: string,
  anisotropy: number,
  spec?: AssetSpecimenSpec
): THREE.Group {
  const group = new THREE.Group();
  group.name = "specimen-1";

  const vialProfile = [
    new THREE.Vector2(0.0, 0.03),
    new THREE.Vector2(0.38, 0.0),
    new THREE.Vector2(0.44, 0.07),
    new THREE.Vector2(0.44, 0.92),
    new THREE.Vector2(0.37, 1.1),
    new THREE.Vector2(0.2, 1.22),
    new THREE.Vector2(0.2, 1.42),
    new THREE.Vector2(0.0, 1.42),
  ];

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#0B6955"),
    roughness: 0.05,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.54,
    envMapIntensity: 2.3,
    transparent: true,
    opacity: 0.74,
  });
  const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(vialProfile, 56), glassMat);
  glassMesh.position.y = -0.78;
  glassMesh.castShadow = true;
  glassMesh.renderOrder = 2;
  group.add(glassMesh);

  const innerFluid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.37, 0.72, 48),
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#063329"),
      roughness: 0.16,
      envMapIntensity: 1.5,
    })
  );
  innerFluid.position.y = -0.34;
  group.add(innerFluid);

  // Subtle glass pipette dropper tube visible inside neck
  const pipetteStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.024, 0.96, 16),
    new THREE.MeshPhysicalMaterial({
      color: "#E8F5F0",
      roughness: 0.05,
      opacity: 0.48,
      transparent: true,
    })
  );
  pipetteStem.position.y = -0.15;
  group.add(pipetteStem);

  // Knurled brushed champagne brass collar matching counter trays in store-racks.jpg
  const brassCollar = buildKnurledCap(0.225, 0.24, "#C5A872", 0.9, 0.22);
  brassCollar.position.y = 0.65;
  group.add(brassCollar);

  // Matte vulcanized rubber dropper bulb
  const rubberBulb = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.125, 0.24, 16, 32),
    new THREE.MeshStandardMaterial({ color: "#141817", roughness: 0.72, metalness: 0.04 })
  );
  rubberBulb.position.y = 0.94;
  rubberBulb.castShadow = true;
  group.add(rubberBulb);

  const labelTex = createPaperTexture(
    spec?.title ?? "Sterile Drops",
    spec?.subtitle ?? "2°–8°C Cold Chain Monitored",
    spec?.badge ?? "Verified",
    primaryColor,
    anisotropy
  );
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.444, 0.444, 0.64, 56, 1, true, -1.16, 2.32),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.82 })
  );
  label.position.y = -0.28;
  label.renderOrder = 3;
  group.add(label);

  return group;
}

export function buildRealCompoundJar(
  accentColor: string,
  primaryColor: string,
  anisotropy: number,
  spec?: AssetSpecimenSpec
): THREE.Group {
  const group = new THREE.Group();
  group.name = "specimen-2";

  const jarProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.52, 0.0),
    new THREE.Vector2(0.56, 0.06),
    new THREE.Vector2(0.56, 0.72),
    new THREE.Vector2(0.52, 0.78),
    new THREE.Vector2(0.46, 0.78),
    new THREE.Vector2(0.0, 0.78),
  ];

  // Frosted heavy matte cream ceramic apothecary jar
  const jar = new THREE.Mesh(
    new THREE.LatheGeometry(jarProfile, 56),
    new THREE.MeshPhysicalMaterial({
      color: "#EAE6DC",
      roughness: 0.42,
      clearcoat: 0.28,
      clearcoatRoughness: 0.35,
      envMapIntensity: 1.2,
    })
  );
  jar.position.y = -0.46;
  jar.castShadow = true;
  group.add(jar);

  // Dark deep forest resin screw lid + champagne brass rim ring
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.585, 0.585, 0.22, 56),
    new THREE.MeshStandardMaterial({ color: "#0B241E", roughness: 0.44, metalness: 0.16 })
  );
  lid.position.y = 0.38;
  lid.castShadow = true;
  group.add(lid);

  const brassTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.59, 0.59, 0.04, 56),
    new THREE.MeshStandardMaterial({ color: "#C5A872", metalness: 0.88, roughness: 0.24 })
  );
  brassTrim.position.y = 0.28;
  group.add(brassTrim);

  const labelTex = createPaperTexture(
    spec?.title ?? "Topical Compound",
    spec?.subtitle ?? "Compounding Dispensary Jar",
    spec?.badge ?? "Active",
    accentColor || primaryColor,
    anisotropy
  );
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.564, 0.564, 0.48, 56, 1, true, -1.1, 2.2),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.82 })
  );
  label.position.y = -0.08;
  group.add(label);

  return group;
}

function buildTwoPieceCapsule(topHex: string, bottomHex: string): THREE.Group {
  const cap = new THREE.Group();
  const topMat = new THREE.MeshPhysicalMaterial({
    color: topHex,
    roughness: 0.14,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.7,
  });
  const botMat = new THREE.MeshPhysicalMaterial({
    color: bottomHex,
    roughness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.6,
  });

  // Slightly thicker upper telescoping gelatin cap shell with distinct seam ridge
  const topCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.22, 28), topMat);
  topCyl.position.y = 0.11;
  topCyl.castShadow = true;
  const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.112, 28, 16), topMat);
  topDome.position.y = 0.22;

  const botCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.104, 0.22, 28), botMat);
  botCyl.position.y = -0.11;
  botCyl.castShadow = true;
  const botDome = new THREE.Mesh(new THREE.SphereGeometry(0.104, 28, 16), botMat);
  botDome.position.y = -0.22;

  cap.add(topCyl, topDome, botCyl, botDome);
  return cap;
}

export function buildRealBlisterPack(primaryColor: string): THREE.Group {
  const group = new THREE.Group();
  group.name = "specimen-3";

  // Rounded aluminum foil strip card via ExtrudeGeometry
  const w = 1.12;
  const h = 1.56;
  const r = 0.08;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -h / 2);
  shape.lineTo(w / 2 - r, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r);
  shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shape.lineTo(-w / 2 + r, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r);
  shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);

  const cardGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.012,
    bevelThickness: 0.012,
  });
  cardGeo.center();

  const foilMat = new THREE.MeshStandardMaterial({
    color: "#CFD8D4",
    metalness: 0.86,
    roughness: 0.28,
    bumpMap: createFoilBumpTexture(),
    bumpScale: 0.008,
    envMapIntensity: 1.5,
  });
  const card = new THREE.Mesh(cardGeo, foilMat);
  card.castShadow = true;
  group.add(card);

  // Subtle green batch strip embossed across top of card
  const stripMat = new THREE.MeshStandardMaterial({
    color: primaryColor || "#0E7967",
    roughness: 0.45,
    metalness: 0.2,
  });
  const topStrip = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.04), stripMat);
  topStrip.position.set(0, 0.65, 0.01);
  group.add(topStrip);

  const domeMat = new THREE.MeshPhysicalMaterial({
    color: "#FFFFFF",
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.5,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  const offsets: Array<[number, number, number]> = [
    [-0.27, 0.38, 0.45],
    [0.27, 0.38, -0.35],
    [-0.27, -0.02, -0.4],
    [0.27, -0.02, 0.5],
    [-0.27, -0.42, 0.35],
    [0.27, -0.42, -0.45],
  ];

  for (const [ox, oy, tilt] of offsets) {
    const cap = buildTwoPieceCapsule(primaryColor || "#0B5D4D", "#F4F1E8");
    cap.scale.setScalar(0.56);
    cap.position.set(ox, oy, 0.08);
    cap.rotation.z = tilt;
    group.add(cap);

    const blisterBubble = new THREE.Mesh(new THREE.SphereGeometry(0.165, 24, 16), domeMat);
    blisterBubble.scale.set(1.05, 1.32, 0.68);
    blisterBubble.position.set(ox, oy, 0.07);
    blisterBubble.rotation.z = tilt;
    blisterBubble.renderOrder = 4;
    group.add(blisterBubble);
  }

  return group;
}

export function buildBrassDispensaryDish(
  primaryColor: string,
  accentColor: string
): THREE.Group {
  const group = new THREE.Group();

  // Spun brushed brass dish matching store-racks.jpg marble island brass trays
  const dishPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.58, 0.0),
    new THREE.Vector2(0.68, 0.04),
    new THREE.Vector2(0.74, 0.11),
    new THREE.Vector2(0.71, 0.12),
    new THREE.Vector2(0.56, 0.03),
    new THREE.Vector2(0.0, 0.03),
  ];
  const brassDish = new THREE.Mesh(
    new THREE.LatheGeometry(dishPts, 48),
    new THREE.MeshStandardMaterial({
      color: "#C4A46B",
      metalness: 0.9,
      roughness: 0.24,
      envMapIntensity: 1.8,
    })
  );
  brassDish.scale.set(1.25, 1, 0.78);
  brassDish.castShadow = true;
  brassDish.receiveShadow = true;
  group.add(brassDish);

  const c1 = buildTwoPieceCapsule("#071D1A", "#F4F1E8");
  c1.scale.setScalar(0.72);
  c1.rotation.set(Math.PI / 2, 0.1, 0.5);
  c1.position.set(-0.22, 0.11, 0.05);

  const c2 = buildTwoPieceCapsule(primaryColor || "#0E7967", accentColor || "#C7F36B");
  c2.scale.setScalar(0.72);
  c2.rotation.set(Math.PI / 2, 0.05, -0.8);
  c2.position.set(0.2, 0.11, -0.06);

  group.add(c1, c2);
  return group;
}

export function buildMarbleWorkbench(anisotropy: number): {
  group: THREE.Group;
  materials: THREE.Material[];
} {
  const group = new THREE.Group();
  const { map, roughnessMap } = createMarbleTexture(anisotropy);

  const marbleMat = new THREE.MeshStandardMaterial({
    map,
    roughnessMap,
    roughness: 0.28,
    metalness: 0.04,
    envMapIntensity: 0.9,
    transparent: true,
    opacity: 0,
  });

  const slab = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.36, 4.4), marbleMat);
  slab.position.set(0, -1.42, 0.2);
  slab.receiveShadow = true;
  group.add(slab);

  // Subtle forest emerald cabinet reveal beneath marble slab matching store-racks.jpg cabinetry
  const cabinetMat = new THREE.MeshStandardMaterial({
    color: "#1B3B31",
    roughness: 0.65,
    transparent: true,
    opacity: 0,
  });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.65, 4.1), cabinetMat);
  apron.position.set(0, -1.9, 0.18);
  group.add(apron);

  return { group, materials: [marbleMat, cabinetMat] };
}

export interface PackingBoxRig {
  group: THREE.Group;
  lidPivot: THREE.Group;
  materials: THREE.Material[];
}

export function buildRealPackingBox(anisotropy: number, accentColor: string): PackingBoxRig {
  const group = new THREE.Group();

  const greenBoardMat = new THREE.MeshStandardMaterial({
    color: "#0A2A22",
    roughness: 0.72,
    metalness: 0.05,
    transparent: true,
    opacity: 0,
  });
  const creamLinerMat = new THREE.MeshStandardMaterial({
    color: "#F3EFE4",
    roughness: 0.85,
    metalness: 0.0,
    transparent: true,
    opacity: 0,
  });
  const brassSealMat = new THREE.MeshStandardMaterial({
    color: accentColor || "#C5A872",
    metalness: 0.78,
    roughness: 0.28,
    transparent: true,
    opacity: 0,
  });

  // Tray outer base & cream compartment bed
  const W = 4.25;
  const H = 0.76;
  const D = 2.15;
  const T = 0.09;

  const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(W, T, D), greenBoardMat);
  baseFloor.position.y = -1.2;
  baseFloor.receiveShadow = true;
  baseFloor.castShadow = true;
  group.add(baseFloor);

  const creamBed = new THREE.Mesh(new THREE.BoxGeometry(W - T * 2, 0.04, D - T * 2), creamLinerMat);
  creamBed.position.y = -1.14;
  creamBed.receiveShadow = true;
  group.add(creamBed);

  // Recessed 4 Perimeter Walls
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), greenBoardMat);
  frontWall.position.set(0, -1.2 + H / 2, D / 2 - T / 2);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), greenBoardMat);
  backWall.position.set(0, -1.2 + H / 2, -D / 2 + T / 2);
  backWall.castShadow = true;
  backWall.receiveShadow = true;

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(T, H, D - T * 2), greenBoardMat);
  leftWall.position.set(-W / 2 + T / 2, -1.2 + H / 2, 0);
  leftWall.castShadow = true;

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(T, H, D - T * 2), greenBoardMat);
  rightWall.position.set(W / 2 - T / 2, -1.2 + H / 2, 0);
  rightWall.castShadow = true;

  group.add(frontWall, backWall, leftWall, rightWall);

  // Interior Cream Paperboard Slot Dividers creating individual pockets for Bottle, Vial, Jar, Blister
  const divider1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, H * 0.72, D - T * 2.2), creamLinerMat);
  divider1.position.set(-0.62, -1.16 + (H * 0.72) / 2, 0);
  divider1.receiveShadow = true;

  const divider2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, H * 0.72, D - T * 2.2), creamLinerMat);
  divider2.position.set(0.68, -1.16 + (H * 0.72) / 2, 0);
  divider2.receiveShadow = true;

  group.add(divider1, divider2);

  // Hinged Architectural Top Cover attached along top back rim
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, -1.2 + H, -D / 2 + T / 2);

  const lidTopPanel = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.08, D + 0.04), greenBoardMat);
  lidTopPanel.position.set(0, 0.04, D / 2);
  lidTopPanel.castShadow = true;
  lidTopPanel.receiveShadow = true;
  lidPivot.add(lidTopPanel);

  // Inner cream lining of lid
  const lidInner = new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, 0.02, D - 0.14), creamLinerMat);
  lidInner.position.set(0, -0.005, D / 2);
  lidPivot.add(lidInner);

  // Magnetic front tuck rim lip
  const lidFrontLip = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.34, 0.06), greenBoardMat);
  lidFrontLip.position.set(0, -0.14, D - 0.01);
  lidPivot.add(lidFrontLip);

  // Top Printed Wafer Seal + Pharmacy Verification Badge
  const sealTex = createPaperTexture(
    "AetherRx · Dispensary Parcel",
    "Tamper-Checked Packed Formulation",
    "PACKED & SEALED",
    "#0E7967",
    anisotropy
  );
  const sealMat = new THREE.MeshStandardMaterial({
    map: sealTex,
    roughness: 0.72,
    transparent: true,
    opacity: 0,
  });
  const topLabel = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.88), sealMat);
  topLabel.rotation.x = -Math.PI / 2;
  topLabel.position.set(0, 0.085, D / 2);
  lidPivot.add(topLabel);

  const claspWafer = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.075), brassSealMat);
  claspWafer.position.set(0, -0.22, D);
  lidPivot.add(claspWafer);

  group.add(lidPivot);

  return {
    group,
    lidPivot,
    materials: [greenBoardMat, creamLinerMat, brassSealMat, sealMat],
  };
}
