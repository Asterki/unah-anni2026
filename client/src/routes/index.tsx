import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import axios from "axios";
import { useSocket } from "../hooks/useSocket";
import { QRCode } from "antd";

/**
 * EXPORTED CONSTANT:
 * - IMAGE_COUNT: total number of images to place. The code will divide this evenly
 *   across the 4 letters (U, N, A, H). Adjust this value to change how many images
 *   are used in total.
 */

export const Route = createFileRoute("/")({
  component: LandingPage,
});

const MAX_WOBBLE = 2; // maximum wobble distance (in viewBox units)
export default function LandingPage() {
  // Camera component
  const { socket } = useSocket();
  const [currentImage, setCurrentImage] = useState<{
    url: string;
    imageURL: string;
  }>({ url: "", imageURL: "" });

  const svgRef = useRef<SVGSVGElement | null>(null);
  const imagesLayerRef = useRef<SVGGElement | null>(null);

  const [imagesCount, setImagesCount] = useState<number>(0);

  // config (kept near top for easy tweaking)
  const PATH_IDS = ["U", "N", "A", "H"];
  const [images, setImages] = useState<string[]>([]);

  const IMAGE_COUNT = 1000; // use all available images, but at least 1 to avoid divide-by-zero
  const SPAWN_INTERVAL_MS = 0; // keep original contract (0 allowed)
  const MIN_GAP = 80;
  const MAX_ATTEMPTS = 12000;
  const OUTLINE_SAMPLES = 200;
  const ENTRY_X_OFFSET = -1000;
  const ENTRY_X_VARIANCE = 0;
  const SPAWN_PER_TICK = 100;

  // viewBox defaults (same as original)
  const DEFAULT_VB = { w: 3754, h: 1409 };

  // mutable containers stored in refs (shared between effects)
  const vbRef = useRef<{ w: number; h: number }>(DEFAULT_VB);
  const allTargetsRef = useRef<
    ({ x: number; y: number; taken: boolean; letterIndex: number } | null)[]
  >([]);
  const lettersRef = useRef<
    {
      id: string;
      pathD: string;
      outline: [number, number][];
      targets: { x: number; y: number; taken: boolean }[];
    }[]
  >([]);
  const nextTargetIndexRef = useRef<number>(0);
  const createdRef = useRef<{ g: SVGGElement; img: SVGImageElement }[]>([]);
  const sourceIdxRef = useRef<number>(0);

  // readiness flag so spawn effect waits until geometry is computed
  const [targetsReady, setTargetsReady] = useState(false);

  // ---------- geometry & sampling helpers (pure functions) ----------
  function getPathEl(svg: SVGSVGElement, id: string) {
    return svg.getElementById(id) as SVGPathElement | null;
  }

  function samplePathOutline(path: SVGPathElement, samples = OUTLINE_SAMPLES) {
    const pts: [number, number][] = [];
    const len = path.getTotalLength();
    for (let i = 0; i <= samples; i++) {
      const p = path.getPointAtLength((i / samples) * len);
      pts.push([p.x, p.y]);
    }
    return pts;
  }

  function polygonArea(poly: [number, number][]) {
    let area = 0;
    for (let i = 0; i < poly.length; i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[(i + 1) % poly.length];
      area += xi * yj - xj * yi;
    }
    return Math.abs(area / 2);
  }

  function pointInPolygon(x: number, y: number, polygon: [number, number][]) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i][0],
        yi = polygon[i][1];
      const xj = polygon[j][0],
        yj = polygon[j][1];
      const intersect =
        yi > y !== yj > y &&
        x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function polygonBounds(polygon: [number, number][]) {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    polygon.forEach(([x, y]) => {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    });
    return { minX, minY, maxX, maxY };
  }

  function gridInteriorPoints(
    polygon: [number, number][],
    desiredCount: number,
    VB: { w: number; h: number },
  ) {
    const pts: { x: number; y: number }[] = [];
    if (!polygon.length || desiredCount <= 0) return pts;

    const bounds = polygonBounds(polygon);
    const area = polygonArea(polygon);
    let step = Math.sqrt(Math.max(1, area / Math.max(1, desiredCount)));
    step = Math.max(MIN_GAP * 0.6, Math.min(step, MIN_GAP * 1.6));

    const minX = Math.max(0, bounds.minX);
    const maxX = Math.min(VB.w, bounds.maxX);
    const minY = Math.max(0, bounds.minY);
    const maxY = Math.min(VB.h, bounds.maxY);

    for (
      let y = minY + step / 2;
      y <= maxY && pts.length < desiredCount;
      y += step
    ) {
      for (
        let x = minX + step / 2;
        x <= maxX && pts.length < desiredCount;
        x += step
      ) {
        if (pointInPolygon(x, y, polygon)) {
          pts.push({ x, y });
        }
      }
    }

    let attempts = 0;
    while (pts.length < desiredCount && attempts < MAX_ATTEMPTS) {
      attempts++;
      const x = minX + Math.random() * Math.max(1, maxX - minX);
      const y = minY + Math.random() * Math.max(1, maxY - minY);
      if (!pointInPolygon(x, y, polygon)) continue;
      let ok = true;
      for (let i = 0; i < pts.length; i++) {
        const dx = pts[i].x - x,
          dy = pts[i].y - y;
        if (dx * dx + dy * dy < (MIN_GAP * 0.5) ** 2) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      pts.push({ x, y });
    }

    if (pts.length > desiredCount) {
      const shuffled = pts.sort(() => Math.random() - 0.5);
      return shuffled.slice(0, desiredCount);
    }
    return pts;
  }

  // ---------- shared DOM / animation helpers (component scope) ----------
  const NS = "http://www.w3.org/2000/svg";

  function getNextTarget() {
    const allTargets =
      allTargetsRef.current as (typeof allTargetsRef.current)[number][];
    let idx = nextTargetIndexRef.current;
    while (idx < allTargets.length && allTargets[idx]?.taken) idx++;
    if (idx >= allTargets.length) {
      nextTargetIndexRef.current = idx;
      return null;
    }
    const t = allTargets[idx]!;
    t.taken = true;
    nextTargetIndexRef.current = idx + 1;
    return t;
  }

  function getSourceUrl() {
    const url = images[sourceIdxRef.current % images.length];
    sourceIdxRef.current++;
    return url;
  }

  function createImageGroup(url: string, size: number) {
    const imagesLayer = imagesLayerRef.current;
    if (!imagesLayer) throw new Error("imagesLayer not ready");
    const g = document.createElementNS(NS, "g") as SVGGElement;
    const img = document.createElementNS(NS, "image") as SVGImageElement;
    img.setAttributeNS(null, "href", url);
    img.setAttribute("width", String(size));
    img.setAttribute("height", String(size));
    img.setAttribute("x", String(-size / 2));
    img.setAttribute("y", String(-size / 2));
    img.style.transformOrigin = "50% 50%";
    // start at zero opacity for a nicer fade-in
    img.style.opacity = "0";
    g.appendChild(img);
    imagesLayer.appendChild(g);
    return { g, img };
  }

  // refined subtle wobble (absolute targets around base to avoid drift and large loops)
  function startWobble(g: SVGGElement, img: SVGImageElement) {
    gsap.killTweensOf(g);
    gsap.killTweensOf(img);

    const baseX =
      Number(g.getAttribute("data-base-x") ?? gsap.getProperty(g, "x") ?? 0) ||
      0;
    const baseY =
      Number(g.getAttribute("data-base-y") ?? gsap.getProperty(g, "y") ?? 0) ||
      0;
    g.setAttribute("data-base-x", String(baseX));
    g.setAttribute("data-base-y", String(baseY));

    // make wobble very subtle — scale down MAX_WOBBLE influence
    const cap = Math.max(0.6, Math.min(8, MAX_WOBBLE * 0.2)); // small absolute cap
    const ampX = (Math.random() * 0.6 + 0.2) * cap + 10; // a few units
    const ampY = (Math.random() * 0.5 + 0.15) * cap + 10;

    const baseDur = 1 + Math.random() * 4; // 6-10s
    const phaseOffset = Math.random() * 0.8;

    const signX = Math.random() > 0.5 ? 1 : -1;
    const signY = Math.random() > 0.5 ? 1 : -1;

    gsap.to(g, {
      duration: baseDur,
      x: baseX + signX * ampX,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });

    gsap.to(g, {
      duration: baseDur,
      delay: phaseOffset,
      y: baseY + signY * ampY,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });

    // gentle rotation
    gsap.to(g, {
      duration: baseDur * 1.2,
      rotation: (Math.random() - 0.5) * 2.2, // very small rotation
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });

    // subtle breathing scale on the image
    gsap.to(img, {
      duration: baseDur * 1.4,
      scale: 1 + (Math.random() - 0.5) * 0.02, // ±2.5%
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });
  }

  // animate into place (normal spawn speed)
  function animateToTarget(
    entry: { g: SVGGElement; img: SVGImageElement },
    target: { x: number; y: number },
    opts?: { slow?: boolean; fromCamera?: boolean; startTransparent: boolean },
  ) {
    const slowEntrance = !!opts?.slow;
    const fromCamera = !!opts?.fromCamera;

    const vb = vbRef.current;
    const startJitter = 18;

    let startX: number;
    let startY: number;

    if (fromCamera) {
      startX = vb.w / 2 + (Math.random() - 0.5) * startJitter;
      startY = 2820;
    } else {
      startX = ENTRY_X_OFFSET + Math.random() * ENTRY_X_VARIANCE;
      startY = vb.h * (0.12 + Math.random() * 0.76);
    }

    gsap.set(entry.g, {
      x: startX,
      y: startY,
      rotation: fromCamera ? 0 : (Math.random() - 0.5) * 18,
    });

    const initialScale = fromCamera ? 8.2 : 1.6 + Math.random() * 1.0;
    gsap.set(entry.img, {
      scale: initialScale,
      transformOrigin: "50% 50%",
      opacity: opts?.startTransparent ? 0 : 1,
    });

    const duration = slowEntrance
      ? 10 + Math.random() * 8
      : 0.9 + Math.random() * 1.0;

    gsap.to(entry.g, {
      duration,
      x: target.x,
      y: target.y,
      rotation: 0,
      ease: slowEntrance ? "power1.out" : "power3.out",
      onStart() {
        gsap.to(entry.img, {
          duration: duration * 0.9,
          scale: 0.7,
          opacity: Math.random() > 0.5 ? 1 : 0.8, // some variation in fade-in
          ease: "power2.out",
        });
      },
      onComplete() {
        // capture base position and start subtle wobble
        entry.g.setAttribute("data-base-x", String(target.x));
        entry.g.setAttribute("data-base-y", String(target.y));
        startWobble(entry.g, entry.img);
      },
    });
  }

  async function fetchImageUrls() {
    try {
      const baseUrl =
        import.meta.env.MODE === "development"
          ? import.meta.env.VITE_SERVER_URL + "/api/images/list"
          : "/api/images/list";

      const response = await axios.post(baseUrl, {
        count: IMAGE_COUNT,
      });
      if (Array.isArray(response.data.imageUrls)) {
        console.log("Fetched image URLs:", response.data.imageUrls);
        setImages(response.data.imageUrls);
        setImagesCount(response.data.imageUrls.length);
      }
    } catch (error) {
      console.error("Error fetching image URLs:", error);
    }
  }

  // ---------- EFFECT A: compute letters + targets (geometry) ----------
  useEffect(() => {
    fetchImageUrls();
    const svg = svgRef.current;
    const imagesLayer = imagesLayerRef.current;
    if (!svg || !imagesLayer || images.length == 0) return;

    // derive viewBox from SVG (fallback preserved)
    const vb = svg.viewBox.baseVal;
    vbRef.current = {
      w: vb.width || DEFAULT_VB.w,
      h: vb.height || DEFAULT_VB.h,
    };

    // compute per-letter targets
    const perLetterBase = Math.floor(IMAGE_COUNT / PATH_IDS.length);
    const remainder = IMAGE_COUNT % PATH_IDS.length;

    const letters: {
      id: string;
      pathD: string;
      outline: [number, number][];
      targets: { x: number; y: number; taken: boolean }[];
    }[] = [];

    for (let i = 0; i < PATH_IDS.length; i++) {
      const id = PATH_IDS[i];
      const pathEl = getPathEl(svg, id);
      if (!pathEl) {
        // keep same non-breaking behaviour
        // eslint-disable-next-line no-console
        console.warn(`Missing path for id ${id}`);
        continue;
      }
      const outline = samplePathOutline(pathEl);
      const want = perLetterBase + (i < remainder ? 1 : 0);
      const interiorPts = gridInteriorPoints(outline, want, vbRef.current);
      const targets = interiorPts.map((p) => ({
        x: p.x,
        y: p.y,
        taken: false,
      }));

      if (targets.length < want) {
        const outlineExtra: { x: number; y: number }[] = [];
        const step = Math.max(
          1,
          Math.floor(outline.length / Math.max(1, want - targets.length)),
        );
        for (
          let k = 0;
          k < outline.length && outlineExtra.length < want - targets.length;
          k += step
        ) {
          outlineExtra.push({ x: outline[k][0], y: outline[k][1] });
        }
        outlineExtra.forEach((p) =>
          targets.push({ x: p.x, y: p.y, taken: false }),
        );
      }

      // trim/pad to exactly want
      while (targets.length > want) targets.pop();
      letters.push({
        id,
        pathD: pathEl.getAttribute("d") || "",
        outline,
        targets,
      });
    }

    // flatten and shuffle
    let allTargets: {
      x: number;
      y: number;
      taken: boolean;
      letterIndex: number;
    }[] = letters.flatMap((l, li) =>
      l.targets.map((t) => ({ ...t, letterIndex: li })),
    );
    for (let i = allTargets.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allTargets[i], allTargets[j]] = [allTargets[j], allTargets[i]];
    }

    // persist into refs
    lettersRef.current = letters;
    allTargetsRef.current = allTargets;
    nextTargetIndexRef.current = 0;
    sourceIdxRef.current = 0;

    // signal spawn effect it's ready
    setTargetsReady(true);

    // cleanup for this effect doesn't need to remove DOM nodes (spawn effect owns created nodes)
    return () => {
      // clear readiness to avoid new spawns if component re-renders quickly
      setTargetsReady(false);
      lettersRef.current = [];
      allTargetsRef.current = [];
      nextTargetIndexRef.current = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svgRef.current, imagesLayerRef.current]); // run once when refs become available

  // ---------- EFFECT B: spawn loop + animations (separate responsibility) ----------
  useEffect(() => {
    if (!targetsReady) return;
    const svg = svgRef.current!;
    const imagesLayer = imagesLayerRef.current!;
    if (!svg || !imagesLayer) return;

    // spawn loop implementation
    let spawnedCount = 0;
    let spawnTimer: number | null = null;

    function spawnTick() {
      for (let i = 0; i < SPAWN_PER_TICK; i++) {
        if (spawnedCount >= IMAGE_COUNT) {
          if (spawnTimer !== null) {
            clearInterval(spawnTimer);
            spawnTimer = null;
          }
          return;
        }

        const tgt = getNextTarget();
        if (!tgt) {
          if (spawnTimer !== null) {
            clearInterval(spawnTimer);
            spawnTimer = null;
          }
          return;
        }

        const size = Math.max(22, Math.min(84, MIN_GAP * 0.8));
        const url = getSourceUrl();
        const { g, img } = createImageGroup(url, size);
        createdRef.current.push({ g, img });
        // normal entrance (not super-slow)
        animateToTarget(
          { g, img },
          { x: tgt.x, y: tgt.y },
          { slow: false, fromCamera: false, startTransparent: true },
        );
        spawnedCount++;
      }
    }

    spawnTimer = window.setInterval(spawnTick, SPAWN_INTERVAL_MS);

    if (socket) {
      const newImageHandler = (data: { url: string }) => {
        addImageToRandomLetter(data.url, false);
      };

      const newScreenshotHandler = (data: { url: string }) => {
        setCurrentImage({
          imageURL: data.url,
          url: data.url,
        })

        setTimeout(() => {
          setCurrentImage({
            imageURL: "",
            url: "",
          })
        }, 45000);
      };


      socket.on("image_uploaded", newImageHandler);
      socket.on("ss_uploaded", newScreenshotHandler);
    }

    // cleanup handler for spawn & animations
    return () => {
      if (spawnTimer !== null) clearInterval(spawnTimer);
      // clear timelines & remove created nodes
      gsap.globalTimeline.clear();
      createdRef.current.forEach((c) => {
        gsap.killTweensOf(c.g);
        gsap.killTweensOf(c.img);
        if (c.g.parentNode) c.g.parentNode.removeChild(c.g);
      });
      createdRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetsReady]); // only starts when geometry is ready

  // ---------- standalone function to add an image by URL (no window exposure) ----------
  function addImageToRandomLetter(url: string, r?: boolean) {
    try {
      const letters = lettersRef.current;
      if (!letters || letters.length === 0) return false;

      const availableLetters = letters.filter((l) =>
        l.targets.some((t) => !t.taken),
      );
      if (availableLetters.length === 0) return false;

      const letter =
        availableLetters[Math.floor(Math.random() * availableLetters.length)];

      const freeTargets = letter.targets.filter((t) => !t.taken);
      if (freeTargets.length === 0) return false;
      const free = freeTargets[Math.floor(Math.random() * freeTargets.length)];

      free.taken = true;

      const size = Math.max(40, Math.min(160, MIN_GAP * 1.4));

      const { g, img } = createImageGroup(url, size);
      createdRef.current.push({ g, img });

      animateToTarget(
        { g, img },
        { x: free.x, y: free.y },
        { slow: true, fromCamera: true, startTransparent: false },
      );
    } catch (err) {
      console.warn("addImageToRandomLetter failed:", err);
      return false;
    }

    const MAX_IMAGES = 2400;

    if (r === false) {
      const current = imagesCount;
      const remaining = Math.max(0, MAX_IMAGES - current);

      if (remaining <= 0) return true;

      // Add a lot when far away from max, but slow down near the cap.
      const extraCount = Math.max(
        1,
        Math.min(25, Math.floor(remaining * 0.12)),
      );

      setImagesCount((prev) => Math.min(MAX_IMAGES, prev + extraCount));

      for (let i = 0; i < extraCount; i++) {
        addImageToRandomLetter(url, true);
      }
    }

    return true;
  }


  const goldFilter =
    "brightness(0) saturate(100%) invert(82%) sepia(18%) saturate(520%) hue-rotate(356deg) brightness(96%) contrast(92%)";


  return (
    <div className="relative w-full flex flex-col bg-[#253a69] min-h-screen overflow-hidden items-center justify-center"
      style={{
        backgroundImage: `
      url('/images/background-letters.png')
    `,
        backgroundSize: "cover, cover, 250px",
      }}

    >
      <div className="flex items-center justify-center mt-24 h-[50vh] w-full relative">
        <svg
          ref={svgRef}
          id="scene"
          className="w-full block p-24 z-50 pointer-events-none"
          viewBox="-100 0 3854 2309"
          aria-hidden="true"
        >
          <defs>
            {/* Duplicate the paths inside defs to create clipPaths for internal lines */}
            <clipPath id="clip-U">
              <path d="M350.8 1267.4C231.6 1267.4 138.4 1234.2 71.2 1167.8C4.00001 1101.4 -29.6 1006.6 -29.6 883.4V413H164.8V876.2C164.8 956.2 181.2 1013.8 214 1049C246.8 1084.2 292.8 1101.8 352 1101.8C411.2 1101.8 457.2 1084.2 490 1049C522.8 1013.8 539.2 956.2 539.2 876.2V413H731.2V883.4C731.2 1006.6 697.6 1101.4 630.4 1167.8C563.2 1234.2 470 1267.4 350.8 1267.4Z" />
            </clipPath>
            <clipPath id="clip-N">
              <path d="M952.6 1253V413H1113.4L1609 1017.8H1531V413H1723V1253H1563.4L1066.6 648.2H1144.6V1253H952.6Z" />
            </clipPath>
            <clipPath id="clip-A">
              <path d="M1841.2 1253L2215.6 413H2407.6L2783.2 1253H2579.2L2272 511.4H2348.8L2040.4 1253H1841.2ZM2028.4 1073L2080 925.4H2512L2564.8 1073H2028.4Z" />
            </clipPath>
            <clipPath id="clip-H">
              <path d="M3475.6 413H3670V1253H3475.6V413ZM3094 1253H2899.6V413H3094V1253ZM3490 908.6H3079.6V744.2H3490V908.6Z" />
            </clipPath>

            {/* Optional: a subtle mask or style for internal lines can be added here */}
          </defs>

          <g stroke="#ffffff00" fill="#ffffff10" strokeWidth="2">
            <path
              id="U"
              d="M350.8 1267.4C231.6 1267.4 138.4 1234.2 71.2 1167.8C4.00001 1101.4 -29.6 1006.6 -29.6 883.4V413H164.8V876.2C164.8 956.2 181.2 1013.8 214 1049C246.8 1084.2 292.8 1101.8 352 1101.8C411.2 1101.8 457.2 1084.2 490 1049C522.8 1013.8 539.2 956.2 539.2 876.2V413H731.2V883.4C731.2 1006.6 697.6 1101.4 630.4 1167.8C563.2 1234.2 470 1267.4 350.8 1267.4Z"
            />
            <path
              id="N"
              d="M952.6 1253V413H1113.4L1609 1017.8H1531V413H1723V1253H1563.4L1066.6 648.2H1144.6V1253H952.6Z"
            />
            <path
              id="A"
              d="M1841.2 1253L2215.6 413H2407.6L2783.2 1253H2579.2L2272 511.4H2348.8L2040.4 1253H1841.2ZM2028.4 1073L2080 925.4H2512L2564.8 1073H2028.4Z"
            />
            <path
              id="H"
              d="M2893.1 1305V396.3H3046.5V790.2H3497.6V396.3H3651V1305H3497.6V933.2H3046.5V1305H2893.1Z"
            />
          </g>
          {/* Layer where runtime-created <image> elements will be appended */}
          <g ref={imagesLayerRef} id="imagesLayer" />
        </svg>
      </div>

      <img
        src="/images/30years.png"
        alt="Placeholder"
        className="w-94 pt-20 -mt-32 h-auto z-90"

        style={{ filter: goldFilter }}
      />

      {currentImage.url && (
        <div className="absolute bottom-12 left-12 flex items-center justify-center flex-col text-center z-90 bg-white p-4 rounded-lg shadow-lg">
          <p className="text-[#003578] text-md m-0 font-bold">
            Descarga tu foto aquí
          </p>

          <div className="flex items-center gap-4">
            <QRCode
              value={currentImage.url}
              size={170}
              icon="/images/puma.png"
              color="#003578"
              fgColor="#f7b548"
              bordered={false}
              bgColor="transparent"
            />

          </div>
        </div>
      )}
    </div>
  );
}
