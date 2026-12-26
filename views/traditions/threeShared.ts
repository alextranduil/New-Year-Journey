import * as THREE from 'three';

// =========================================================================
// 1. EXACT AR CAMERA COVER COORDINATE MAPPING
// =========================================================================
export function mapCamToScreen(
  nx: number,
  ny: number,
  cw: number,
  ch: number,
  arBgEnabled: boolean,
  videoElement: HTMLVideoElement | null
): { x: number; y: number } {
  if (arBgEnabled && videoElement && videoElement.videoWidth > 0 && videoElement.videoHeight > 0) {
    const scale = Math.max(cw / videoElement.videoWidth, ch / videoElement.videoHeight);
    const drawW = videoElement.videoWidth * scale;
    const drawH = videoElement.videoHeight * scale;
    return {
      x: (cw - drawW) / 2 + (1 - nx) * drawW,
      y: (ch - drawH) / 2 + ny * drawH,
    };
  }
  return { x: (1 - nx) * cw, y: ny * ch };
}

export function createScreenUnprojector(camera: THREE.PerspectiveCamera, planeZ = 0.5) {
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -planeZ);
  const ndc = new THREE.Vector2();
  return (sx: number, sy: number, cw: number, ch: number): THREE.Vector3 => {
    ndc.set((sx / cw) * 2 - 1, -(sy / ch) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const out = new THREE.Vector3();
    raycaster.ray.intersectPlane(plane, out);
    return out;
  };
}

// =========================================================================
// 2. LIVE 1:1 3D ANIMATED MOUTH RIG (LOCKED TO PLAYER'S REAL FACE)
// =========================================================================
export interface LiveMouthRig {
  group: THREE.Group;
  upperLipGroup: THREE.Group;
  lowerLipGroup: THREE.Group;
  cavity: THREE.Mesh;
  tongue: THREE.Mesh;
  halo: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
}

export function createLiveMouthRig(haloColor = 0x38bdf8): LiveMouthRig {
  const group = new THREE.Group();

  const cavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 18, 12),
    new THREE.MeshStandardMaterial({ color: 0x2b0710, roughness: 0.9 })
  );
  cavity.scale.set(1, 0.05, 0.25);
  cavity.position.z = -0.14;
  group.add(cavity);

  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.55 })
  );
  tongue.scale.set(1, 0.35, 0.4);
  tongue.position.set(0, -0.12, -0.05);
  tongue.visible = false;
  group.add(tongue);

  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.35,
    emissive: 0x4c0519,
    emissiveIntensity: 0.25,
  });
  const teethMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 });

  const upperLipGroup = new THREE.Group();
  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.52, 0, 0),
    new THREE.Vector3(-0.22, 0.13, 0.06),
    new THREE.Vector3(0, 0.07, 0.08),
    new THREE.Vector3(0.22, 0.13, 0.06),
    new THREE.Vector3(0.52, 0, 0),
  ]);
  upperLipGroup.add(new THREE.Mesh(new THREE.TubeGeometry(upperCurve, 20, 0.065, 10, false), lipMat));
  const uTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.1, 0.07), teethMat);
  uTeeth.position.set(0, -0.02, -0.02);
  upperLipGroup.add(uTeeth);
  group.add(upperLipGroup);

  const lowerLipGroup = new THREE.Group();
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.5, 0, 0),
    new THREE.Vector3(-0.22, -0.12, 0.05),
    new THREE.Vector3(0, -0.15, 0.08),
    new THREE.Vector3(0.22, -0.12, 0.05),
    new THREE.Vector3(0.5, 0, 0),
  ]);
  lowerLipGroup.add(new THREE.Mesh(new THREE.TubeGeometry(lowerCurve, 20, 0.068, 10, false), lipMat));
  const lTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.095, 0.07), teethMat);
  lTeeth.position.set(0, 0.02, -0.02);
  lowerLipGroup.add(lTeeth);
  group.add(lowerLipGroup);

  const haloMat = new THREE.MeshBasicMaterial({ color: haloColor, transparent: true, opacity: 0.85 });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.038, 10, 32), haloMat);
  halo.position.z = -0.08;
  group.add(halo);

  return { group, upperLipGroup, lowerLipGroup, cavity, tongue, halo, haloMat };
}

export function animateLiveMouthRig(rig: LiveMouthRig, openNorm: number) {
  const sep = openNorm * 0.34;
  rig.upperLipGroup.position.y = sep * 0.78;
  rig.lowerLipGroup.position.y = -sep * 1.05;
  rig.cavity.scale.set(0.95, Math.max(0.04, openNorm * 0.92), 0.25);
  rig.tongue.visible = openNorm > 0.22;
  rig.tongue.position.y = -sep * 0.72;
}

// =========================================================================
// 3. ARTICULATED 3D CHARACTER PUPPET (Mirrors Player or Demonstrates Poses!)
// =========================================================================
export interface PuppetRig {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  propSlot: THREE.Group;
}

export function createPuppetRig(
  coatColor = 0x2563eb,
  accentColor = 0xfacc15,
  hatColor = 0x1e293b
): PuppetRig {
  const group = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.55 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.65 });

  const makeLeg = (sx: number) => {
    const lp = new THREE.Group();
    lp.position.set(sx * 0.14, 0.54, 0);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.072, 0.52, 10), darkMat);
    mesh.position.y = -0.26;
    lp.add(mesh);
    return lp;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  group.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.y = 0.55;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.72, 14), coatMat);
  body.position.y = 0.36;
  torso.add(body);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.06, 10, 20), accentMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.72;
  torso.add(scarf);

  const head = new THREE.Group();
  head.position.y = 0.98;
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 12), skinMat));
  const hat = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    darkMat
  );
  hat.scale.set(1.1, 0.62, 1.1);
  hat.position.set(0, 0.11, 0);
  head.add(hat);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  for (const ex of [-0.08, 0.08]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), eyeMat);
    eye.position.set(ex, 0.03, 0.2);
    head.add(eye);
  }
  const jaw = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x450a0a })
  );
  jaw.scale.set(1.1, 0.2, 0.4);
  jaw.position.set(0, -0.085, 0.21);
  head.add(jaw);
  torso.add(head);

  const makeArm = (side: number) => {
    const ap = new THREE.Group();
    ap.position.set(side * 0.3, 0.64, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.56, 10), coatMat);
    sleeve.position.y = -0.26;
    ap.add(sleeve);
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), accentMat);
    mitten.position.y = -0.56;
    ap.add(mitten);
    return ap;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  const propSlot = new THREE.Group();
  propSlot.position.set(0.45, 0.2, 0.2);
  torso.add(propSlot);

  group.add(torso);
  return { group, torso, head, jaw, leftArm, rightArm, leftLeg, rightLeg, propSlot };
}

export function setPuppetDemoPose(puppet: PuppetRig, check: string, t: number) {
  const sway = Math.sin(t * 3.5) * 0.1;
  puppet.torso.position.y = 0.55;
  puppet.torso.rotation.x = 0;
  puppet.head.rotation.x = 0;
  puppet.leftLeg.rotation.x = 0;
  puppet.rightLeg.rotation.x = 0;

  if (check === 'arms_up') {
    puppet.leftArm.rotation.z = -2.75 + sway;
    puppet.rightArm.rotation.z = 2.75 - sway;
  } else if (check === 'wide_t') {
    puppet.leftArm.rotation.z = -1.55 + sway * 0.5;
    puppet.rightArm.rotation.z = 1.55 - sway * 0.5;
  } else if (check === 'left_up') {
    puppet.leftArm.rotation.z = -2.65 + sway;
    puppet.rightArm.rotation.z = 0.25;
  } else if (check === 'right_up') {
    puppet.leftArm.rotation.z = -0.25;
    puppet.rightArm.rotation.z = 2.65 - sway;
  } else if (check === 'squat') {
    puppet.torso.position.y = 0.34;
    puppet.leftLeg.rotation.x = -0.65;
    puppet.rightLeg.rotation.x = -0.65;
    puppet.leftArm.rotation.z = -1.1;
    puppet.rightArm.rotation.z = 1.1;
  } else if (check === 'bow') {
    puppet.torso.rotation.x = 0.65;
    puppet.head.rotation.x = 0.25;
    puppet.leftArm.rotation.z = -0.2;
    puppet.rightArm.rotation.z = 0.2;
  } else {
    puppet.leftArm.rotation.z = -2.5;
    puppet.rightArm.rotation.z = 2.5;
  }
}

// =========================================================================
// 4. AUTHENTIC 3D COUNTRY LANDMARKS (Left Backdrop — Never Blocks Player Face!)
// =========================================================================
export interface LandmarkRig {
  group: THREE.Group;
  spinner?: THREE.Object3D; // Windmill blades, lantern glow, etc.
}

export function createCountryLandmark3D(countryId: string, traditionId: string): LandmarkRig {
  const g = new THREE.Group();
  let spinner: THREE.Object3D | undefined;

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.85,
    roughness: 0.2,
    emissive: 0x713f12,
    emissiveIntensity: 0.2,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
  const warmStone = new THREE.MeshStandardMaterial({ color: 0xd6b28d, roughness: 0.65 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 });
  const glowWin = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
  });

  if (countryId === 'netherlands') {
    // 3D Dutch Windmill with spinning blades!
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.72, 2.3, 10),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 })
    );
    tower.position.y = 1.15;
    g.add(tower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.55, 10), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    cap.position.y = 2.55;
    g.add(cap);
    const blades = new THREE.Group();
    blades.position.set(0, 2.15, 0.46);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.04), bladeMat);
      arm.rotation.z = (i * Math.PI) / 2;
      arm.position.set(Math.sin((i * Math.PI) / 2) * -0.58, Math.cos((i * Math.PI) / 2) * 0.58, 0);
      blades.add(arm);
    }
    g.add(blades);
    spinner = blades;
  } else if (countryId === 'australia') {
    // 3D Sydney Harbour Bridge Arch + Opera House Sails!
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.09, 10, 28, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.3 })
    );
    arch.position.set(0.3, 0.55, -0.3);
    g.add(arch);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: 0x475569 }));
    deck.position.set(0.3, 0.55, -0.3);
    g.add(deck);
    for (let i = 0; i < 3; i++) {
      const sail = new THREE.Mesh(
        new THREE.ConeGeometry(0.38 - i * 0.05, 0.85 - i * 0.12, 4),
        stoneMat
      );
      sail.position.set(-0.6 + i * 0.42, 0.45, 0.35);
      sail.rotation.z = -0.2;
      g.add(sail);
    }
  } else if (countryId === 'japan') {
    // 3D Vermilion Torii Shrine Gate!
    for (const px of [-0.72, 0.72]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.4, 12), redMat);
      pillar.position.set(px, 1.2, 0);
      g.add(pillar);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 0.24), redMat);
    topBar.position.y = 2.42;
    g.add(topBar);
    const capBar = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.1, 0.28), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    capBar.position.y = 2.56;
    g.add(capBar);
    const subBar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.16), redMat);
    subBar.position.y = 2.02;
    g.add(subBar);
  } else if (countryId === 'egypt_coptic') {
    // 3D Golden Pyramids of Giza + Palm Tree!
    const pyr1 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.55, 4), warmStone);
    pyr1.rotation.y = Math.PI / 4;
    pyr1.position.set(-0.2, 0.78, -0.3);
    g.add(pyr1);
    const pyr2 = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.05, 4), warmStone);
    pyr2.rotation.y = Math.PI / 4;
    pyr2.position.set(0.85, 0.52, 0.15);
    g.add(pyr2);
  } else if (countryId === 'ukraine') {
    // 3D Golden-Domed Kyiv Cathedral!
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.55, 1.1), stoneMat);
    body.position.y = 0.78;
    g.add(body);
    for (const [dx, dy, r] of [[0, 1.9, 0.42], [-0.55, 1.65, 0.24], [0.55, 1.65, 0.24]] as [number, number, number][]) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.85, 0.4, 14), stoneMat);
      drum.position.set(dx, dy - 0.18, 0);
      g.add(drum);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), goldMat);
      dome.scale.set(1, 1.15, 1);
      dome.position.set(dx, dy + 0.18, 0);
      g.add(dome);
    }
  } else if (countryId === 'italy') {
    // 3D Colosseum Arched Wall!
    for (let i = 0; i < 5; i++) {
      const a = -0.6 + i * 0.3;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.85, 10), warmStone);
      col.position.set(Math.sin(a) * 1.4, 0.92, Math.cos(a) * 0.5 - 0.5);
      g.add(col);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.14, 10, 24, Math.PI), warmStone);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 1.82, -0.3);
    g.add(ring);
  } else if (countryId === 'scotland') {
    // 3D Edinburgh Castle Stone Turret!
    const keep = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 2.25, 12), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.75 }));
    keep.position.y = 1.12;
    g.add(keep);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.85, 12), blueMat);
    roof.position.y = 2.65;
    g.add(roof);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.42, 0.1), glowWin);
    win.position.set(0, 1.45, 0.66);
    g.add(win);
  } else if (countryId === 'denmark') {
    // 3D Colorful Nyhavn Copenhagen Houses!
    const houseColors = [0xdc2626, 0xf59e0b, 0x2563eb];
    houseColors.forEach((col, i) => {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.7 + (i % 2) * 0.35, 0.75), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }));
      h.position.set(-0.68 + i * 0.68, 0.85 + (i % 2) * 0.17, 0);
      g.add(h);
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.08), glowWin);
      w.position.set(-0.68 + i * 0.68, 1.1, 0.38);
      g.add(w);
    });
  } else if (countryId === 'brazil') {
    // 3D Sugarloaf Peak + Christ the Redeemer Silhouette!
    const hill = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.6, 12), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 }));
    hill.position.y = 0.8;
    g.add(hill);
    const statueBody = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.75, 10), stoneMat);
    statueBody.position.y = 1.95;
    g.add(statueBody);
    const statueArms = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.1), stoneMat);
    statueArms.position.y = 2.18;
    g.add(statueArms);
  } else if (countryId === 'kazakhstan') {
    // 3D White Kazakh Yurt!
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.98, 0.85, 20), stoneMat);
    wall.position.y = 0.42;
    g.add(wall);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.96, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), stoneMat);
    dome.position.y = 0.84;
    g.add(dome);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 16), goldMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 1.8;
    g.add(crown);
  } else if (countryId === 'indonesia_bali') {
    // 3D Balinese Split Temple Gate (Candi Bentar)!
    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 5; tier++) {
        const w = 0.58 - tier * 0.09;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, 0.55 - tier * 0.07), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 }));
        b.position.set(side * (0.48 + tier * 0.04), 0.22 + tier * 0.42, 0);
        g.add(b);
      }
    }
  } else if (countryId === 'islamic_world' || countryId === 'iran' || countryId === 'india' || countryId === 'thailand') {
    // 3D Golden Dome / Chedi Pavilion!
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.0, 1.05, 16), stoneMat);
    base.position.y = 0.52;
    g.add(base);
    if (countryId === 'thailand') {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.95, 16), goldMat);
      spire.position.y = 2.02;
      g.add(spire);
    } else {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 18, 14), goldMat);
      dome.position.y = 1.35;
      g.add(dome);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 8), goldMat);
      finial.position.y = 2.3;
      g.add(finial);
    }
  } else if (countryId === 'china' || countryId === 'vietnam' || countryId === 'south_korea') {
    // 3D Pagoda Pavilion with Glowing Lantern!
    for (let t = 0; t < 3; t++) {
      const s = 1 - t * 0.22;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.1 * s, 0.55, 0.9 * s), redMat);
      wall.position.y = 0.35 + t * 0.78;
      g.add(wall);
      const eaves = new THREE.Mesh(new THREE.ConeGeometry(1.05 * s, 0.34, 4), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      eaves.rotation.y = Math.PI / 4;
      eaves.position.y = 0.78 + t * 0.78;
      g.add(eaves);
    }
  } else if (countryId === 'greece') {
    // 3D White & Aegean-Blue Santorini Archway!
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.9, 0.5), stoneMat);
    wall.position.y = 0.95;
    g.add(wall);
    const blueDome = new THREE.Mesh(new THREE.SphereGeometry(0.65, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), blueMat);
    blueDome.position.y = 1.9;
    g.add(blueDome);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.1, 0.56), blueMat);
    door.position.y = 0.55;
    g.add(door);
  } else {
    // Stylized Festive Arch / Mountain Landmark tailored with golden beacon
    const pillarL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.0, 12), warmStone);
    pillarL.position.set(-0.68, 1.0, 0);
    const pillarR = pillarL.clone();
    pillarR.position.x = 0.68;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.14, 10, 20, Math.PI), warmStone);
    arch.position.y = 2.0;
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), glowWin);
    lantern.position.y = 1.75;
    g.add(pillarL, pillarR, arch, lantern);
    spinner = lantern;
  }

  // Ground pedestal disc
  const ground = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.55, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
  );
  ground.position.y = -0.06;
  g.add(ground);

  void traditionId;
  return { group: g, spinner };
}

// =========================================================================
// 5. REAL 3D PROCEDURAL PROPS (Replaces 2D Emojis Across All 36 Traditions!)
// =========================================================================
export function create3DPropMesh(traditionId: string, isHazard = false, variant = 0): THREE.Group {
  const g = new THREE.Group();

  if (isHazard) {
    if (traditionId === 'netherlands_polar_plunge') {
      const ice = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.36, 0),
        new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.88 })
      );
      g.add(ice);
      return g;
    }
    if (traditionId === 'colombia_suitcase_run') {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.62, 12),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 })
      );
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.2, 0.12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      g.add(cone, stripe);
      return g;
    }
    // Generic 3D spiked dark hazard (thorny pineapple / storm cloud / bad-luck orb)
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, emissive: 0x7f1d1d, emissiveIntensity: 0.35 })
    );
    g.add(core);
    return g;
  }

  // Country-specific authentic 3D props!
  if (traditionId === 'denmark_lucky_plates') {
    // Gleaming 3D White & Blue Porcelain Plate
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.3, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.18, metalness: 0.1 })
    );
    rim.rotation.x = Math.PI * 0.42;
    const blueRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.025, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x1d4ed8 })
    );
    blueRing.position.z = 0.05;
    g.add(rim, blueRing);
  } else if (traditionId === 'greece_podariko_pomegranate') {
    // Glossy 3D Ruby Pomegranate with crown!
    const fruit = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.28, metalness: 0.12, emissive: 0x4c0519, emissiveIntensity: 0.25 })
    );
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.08, 0.16, 6),
      new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.4 })
    );
    crown.position.y = 0.4;
    g.add(fruit, crown);
  } else if (traditionId === 'italy_twelve_lentils') {
    // Gleaming 3D Golden Coin-Lentil
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2, emissive: 0x713f12, emissiveIntensity: 0.2 })
    );
    coin.rotation.x = Math.PI / 2;
    g.add(coin);
  } else if (traditionId === 'ukraine_zasivannia') {
    // 3D Golden Wheat Sheaf Bundle
    const wheatMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4, emissive: 0x78350f, emissiveIntensity: 0.2 });
    for (let i = -1; i <= 1; i++) {
      const stalk = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.42, 6, 10), wheatMat);
      stalk.position.set(i * 0.11, 0, 0);
      stalk.rotation.z = -i * 0.22;
      g.add(stalk);
    }
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 16), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
    ribbon.rotation.x = Math.PI / 2;
    g.add(ribbon);
  } else if (traditionId === 'philippines_12_round_fruits') {
    const colors = [0xf97316, 0x9333ea, 0xdc2626, 0x84cc16, 0xfb7185, 0xfacc15];
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 16, 14),
      new THREE.MeshStandardMaterial({ color: colors[variant % colors.length], roughness: 0.3 })
    );
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), new THREE.MeshStandardMaterial({ color: 0x16a34a }));
    leaf.position.set(0.08, 0.38, 0);
    leaf.rotation.z = -0.5;
    g.add(sphere, leaf);
  } else if (traditionId === 'vietnam_carp_dragons') {
    // 3D Swimming Red-Gold Carp!
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25, emissive: 0x7f1d1d, emissiveIntensity: 0.25 })
    );
    body.scale.set(1.5, 0.72, 0.65);
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.36, 4),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
    );
    tail.rotation.z = -Math.PI / 2;
    tail.position.x = -0.45;
    g.add(body, tail);
  } else if (traditionId === 'australia_harbour_fireworks' || traditionId === 'nz_matariki_stars') {
    // Gleaming 3D Star / Firework Burst Crystal
    const colors = [0x38bdf8, 0xfacc15, 0xf472b6, 0x4ade80];
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36, 0),
      new THREE.MeshStandardMaterial({
        color: colors[variant % colors.length],
        emissive: colors[variant % colors.length],
        emissiveIntensity: 0.55,
        roughness: 0.2,
      })
    );
    g.add(star);
  } else if (traditionId === 'islamic_crescent_lanterns') {
    // Glowing 3D Golden Lantern
    const frame = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.24, 0.48, 6),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.85 })
    );
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 6), new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.8 }));
    cap.position.y = 0.34;
    g.add(frame, cap);
  } else if (traditionId === 'south_africa_klopse_parade') {
    // Spinning 3D Colorful Carnival Parasol
    const colors = [0xf43f5e, 0xfacc15, 0x06b6d4, 0x22c55e];
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.26, 8),
      new THREE.MeshStandardMaterial({ color: colors[variant % colors.length], roughness: 0.45 })
    );
    canopy.position.y = 0.14;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0xfef3c7 }));
    stick.position.y = -0.14;
    g.add(canopy, stick);
  } else if (traditionId === 'ethiopia_adey_abeba' || traditionId === 'thailand_songkran_water') {
    // 3D Blooming Golden Flower / Jasmine Blossom
    const petalColor = traditionId === 'ethiopia_adey_abeba' ? 0xfacc15 : 0xe0f2fe;
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshStandardMaterial({ color: 0xd97706 }));
    g.add(center);
    const pMat = new THREE.MeshStandardMaterial({ color: petalColor, emissive: petalColor, emissiveIntensity: 0.25 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), pMat);
      p.scale.set(1.4, 0.5, 0.8);
      p.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0);
      p.rotation.z = a;
      g.add(p);
    }
  } else if (traditionId === 'scotland_redding_sweep') {
    // Glowing 3D Fireball Orb
    const fb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.34, 1),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.7, roughness: 0.3 })
    );
    g.add(fb);
  } else if (traditionId === 'mexico_cabalas_lamb') {
    // Cute 3D Fluffy White Wool Lamb (Borreguito)
    const woolMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), woolMat));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfdba74 }));
    head.position.set(0.26, 0.08, 0.08);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
    bow.position.set(0.16, 0.04, 0.04);
    g.add(head, bow);
  } else if (traditionId === 'netherlands_polar_plunge') {
    // Warm Sugar-Dusted 3D Oliebollen Doughnut
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 }));
    const sugar = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })
    );
    sugar.position.y = 0.03;
    g.add(bun, sugar);
  } else if (traditionId === 'colombia_suitcase_run') {
    // 3D Golden Passport Gem / Travel Suitcase Token
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.18), new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.35, metalness: 0.25 }));
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 12, Math.PI), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    handle.position.y = 0.2;
    g.add(bag, handle);
  } else if (traditionId === 'germany_wax_shadows') {
    // Molten Golden Wax Drop / Omen Crystal
    const drop = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.34, 1),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xca8a04, emissiveIntensity: 0.45, roughness: 0.18, metalness: 0.5 })
    );
    g.add(drop);
  } else {
    // Vibrant Glowing 3D Festive Symbol Orb (Iran Haft-Sin, India 6 Flavors, Haiti, Kazakhstan, Japan, Ecuador, Estonia)
    const palette = [0x4ade80, 0xfbbf24, 0xf43f5e, 0x38bdf8, 0xc084fc, 0xfb923c, 0x2dd4bf];
    const col = palette[variant % palette.length];
    const gem = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.33, 0),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.25 })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.03, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.7 })
    );
    g.add(gem, ring);
  }

  return g;
}

// =========================================================================
// 6. 3D PARTICLE & SHARD BURST SYSTEM
// =========================================================================
interface Particle3D {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

export class ThreeSparkSystem {
  private particles: Particle3D[] = [];
  private geom = new THREE.OctahedronGeometry(0.09, 0);

  constructor(private scene: THREE.Scene) {}

  burst(pos: THREE.Vector3, colorHex: number, count = 16, speed = 0.16) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        this.geom,
        new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: colorHex,
          emissiveIntensity: 0.4,
          roughness: 0.3,
        })
      );
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * speed * 1.4,
          0.03 + Math.random() * speed,
          (Math.random() - 0.5) * speed
        ),
        life: 1.0,
      });
    }
  }

  update() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.mesh.position.add(p.vel);
      p.vel.y -= 0.0055;
      p.mesh.rotation.x += 0.15;
      p.mesh.rotation.y += 0.13;
      p.life -= 0.024;
      p.mesh.scale.setScalar(Math.max(0.01, p.life));
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  dispose() {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
    this.geom.dispose();
  }
}
