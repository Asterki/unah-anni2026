// CameraCard.tsx
import React, { useEffect, useRef, useState } from "react";
import { message } from "antd";
import axios from "axios";

type CameraCardProps = {
  onUploaded?: (url: string) => void;
  filename?: string;
  className?: string;
};

export default function CameraCard({
  onUploaded,
  filename = "capture.png",
  className = "",
}: CameraCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [uploading, setUploading] = useState(false);

  // countdown state (3 -> 0)
  const [captureCountdown, setCaptureCountdown] = useState<number>(0);
  const captureTimeoutRef = useRef<number | null>(null);
  const captureIntervalRef = useRef<number | null>(null);

  // instruction / icon visibility: starts visible, hides once user clicks to start countdown
  const [instructionVisible, setInstructionVisible] = useState<boolean>(true);

  // fade state to handle quick fade-out and smooth fade-in
  const [fadeState, setFadeState] = useState<
    "idle" | "fading-out" | "fading-in"
  >("idle");

  // audio references (single element each — no cloning)
  const TICK_SRC = "/audio/tick.mp3";
  const SHUTTER_SRC = "/audio/shutter.mp3";
  const tickAudioRef = useRef<HTMLAudioElement | null>(null);
  const shutterAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // create single audio elements and preload
    tickAudioRef.current = new Audio(TICK_SRC);
    tickAudioRef.current.preload = "auto";
    shutterAudioRef.current = new Audio(SHUTTER_SRC);
    shutterAudioRef.current.preload = "auto";

    startCamera();

    return () => {
      clearCaptureTimers();
      stopCamera();
      // cleanup audio
      if (tickAudioRef.current) {
        tickAudioRef.current.pause();
        tickAudioRef.current.src = "";
      }
      if (shutterAudioRef.current) {
        shutterAudioRef.current.pause();
        shutterAudioRef.current.src = "";
      }
      tickAudioRef.current = null;
      shutterAudioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function clearCaptureTimers() {
    if (captureTimeoutRef.current) {
      window.clearTimeout(captureTimeoutRef.current);
      captureTimeoutRef.current = null;
    }
    if (captureIntervalRef.current) {
      window.clearInterval(captureIntervalRef.current);
      captureIntervalRef.current = null;
    }
    setCaptureCountdown(0);
  }

  async function startCamera() {
    setCameraReady(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;

      // wait for metadata / frames as before
      await new Promise<void>((resolve, reject) => {
        let resolved = false;
        const onPlaying = () => {
          if (resolved) return;
          resolved = true;
          cleanup();
          resolve();
        };
        const onLoadedMeta = () => {
          video
            .play()
            .catch(() => {})
            .finally(() => {
              if (video.readyState >= 2 && !resolved) {
                resolved = true;
                cleanup();
                resolve();
              }
            });
        };
        const cleanup = () => {
          video.removeEventListener("playing", onPlaying);
          video.removeEventListener("loadedmetadata", onLoadedMeta);
          if (timer) window.clearTimeout(timer);
        };
        const timer = window.setTimeout(() => {
          if (!resolved) {
            resolved = true;
            cleanup();
            reject(new Error("Timed out waiting for camera frames"));
          }
        }, 7000);

        video.addEventListener("playing", onPlaying);
        video.addEventListener("loadedmetadata", onLoadedMeta);

        if (video.readyState >= 2 && !resolved) {
          setTimeout(() => {
            if (!resolved) {
              resolved = true;
              cleanup();
              resolve();
            }
          }, 50);
        }
      });

      setCameraReady(true);
    } catch (err) {
      console.error("startCamera error:", err);
      message.error("Unable to access camera. Check permissions and device.");
    }
  }

  function stopCamera() {
    clearCaptureTimers();
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore
    } finally {
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setCameraReady(false);
    }
  }

  // play tick (single audio element, reset and play to avoid overlapping sources)
  function playTick() {
    const a = tickAudioRef.current;
    if (!a) return;
    try {
      a.pause();
      a.currentTime = 0;
      a.play().catch(() => {});
    } catch {
      // ignore
    }
  }

  // play shutter (single audio element)
  function playShutter() {
    const a = shutterAudioRef.current;
    if (!a) return;
    try {
      a.pause();
      a.currentTime = 0;
      a.play().catch(() => {});
    } catch {
      // ignore
    }
  }

  // capture + upload
  async function performCaptureAndUpload() {
    const video = videoRef.current;
    if (!video || !cameraReady) {
      message.error("Camera not ready");
      setCaptureCountdown(0);
      return;
    }
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) {
      message.error("Camera stream not initialized (zero dimensions)");
      setCaptureCountdown(0);
      return;
    }

    // fade-out quickly (user asked for quick fade-out when picture is taken)
    // short delay to allow visual fade-out, then capture and upload
    // fade out duration = 120ms, keep hidden for 700ms, fade in duration handled below
    const FADE_OUT_MS = 120;
    const HOLD_HIDDEN_MS = 3700;
    const FADE_IN_MS = 450;

    // wait for fade out transition to complete (120ms)
    await new Promise((r) => setTimeout(r, FADE_OUT_MS));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      message.error("Canvas not supported");
      setCaptureCountdown(0);
      // restore fade
      return;
    }

    // draw the current frame
    ctx.drawImage(video, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Blob failed"))),
        "image/png",
      ),
    ).catch((err) => {
      console.error(err);
      message.error("Failed to create image");
      return null;
    });

    setCaptureCountdown(0);
    if (!blob) {
      // still perform fade-in after hold
      setTimeout(() => setFadeState("fading-in"), HOLD_HIDDEN_MS);
      return;
    }

    setUploading(true);
    try {
      const file = new File([blob], filename, { type: "image/png" });
      const form = new FormData();
      form.append("image", file);
      setTimeout(() => setFadeState("fading-out"), 100);

      // upload while hidden
      const res = await axios.post("http://localhost:3001/upload", form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60000,
      });

      const url = res?.data?.url;
      if (typeof url === "string") {
        onUploaded?.(url);
      } else {
        message.warning("Upload finished but server did not return a URL");
      }
      setTimeout(() => setFadeState("fading-in"), HOLD_HIDDEN_MS);
    } catch (err: any) {
      console.error("upload error:", err);
      message.error(err?.response?.data?.error ?? "Upload failed");
    } finally {
      setUploading(false);
      // after a small hold while hidden, fade back in smoothly
      setTimeout(() => {
        setFadeState("fading-in");
        // after fade-in transition complete, go back to idle and show instruction icon again
        setTimeout(() => {
          setFadeState("idle");
          setInstructionVisible(true);
        }, FADE_IN_MS);
      }, HOLD_HIDDEN_MS);
    }
  }

  // start 3s countdown: hide instruction/icon immediately
  function startCaptureCountdown(seconds = 3) {
    if (!cameraReady || uploading || captureCountdown > 0) return;

    // hide instruction & icon immediately
    setInstructionVisible(false);

    setCaptureCountdown(seconds);
    playTick();

    // interval plays tick each second — single audio element avoids overlaps
    captureIntervalRef.current = window.setInterval(() => {
      setCaptureCountdown((c) => {
        if (c <= 1) {
          if (captureIntervalRef.current) {
            window.clearInterval(captureIntervalRef.current);
            captureIntervalRef.current = null;
          }
          return 0;
        }
        playTick();
        return c - 1;
      });
    }, 1000);

    // timeout to actually capture after `seconds`
    captureTimeoutRef.current = window.setTimeout(() => {
      if (captureIntervalRef.current) {
        window.clearInterval(captureIntervalRef.current);
        captureIntervalRef.current = null;
      }
      captureTimeoutRef.current = null;

      // shutter sound and then capture
      playShutter();
      // give shutter audio a tiny headstart before heavy IO
      setTimeout(() => performCaptureAndUpload(), 80);
    }, seconds * 1000);
  }

  // user clicks/taps camera area to start
  function handleActivate() {
    if (captureCountdown > 0) return;
    startCaptureCountdown(3);
  }

  // what to show: icon visible only when instruction visible & no countdown & not uploading
  const showIcon =
    instructionVisible && captureCountdown === 0 && !uploading && cameraReady;

  // CSS: prettier animations, fade out/in handling, center countdown
  const css = `
    .camera-area { border-radius: 14px; overflow: hidden; position: relative; background: #000; box-shadow: 0 10px 30px rgba(2,6,23,0.28); }
    .camera-video { display:block; width:100%; height:100%; object-fit:cover; transform-origin:center; }

    /* fade states */
    .fade-idle { opacity: 1; transform: scale(1); transition: opacity 450ms cubic-bezier(.2,.9,.3,1), transform 450ms cubic-bezier(.2,.9,.3,1); }
    .fade-out { opacity: 0; transform: scale(0.98); transition: opacity 120ms linear, transform 120ms linear; }
    .fade-in { opacity: 1; transform: scale(1); transition: opacity 450ms cubic-bezier(.2,.9,.3,1), transform 450ms cubic-bezier(.2,.9,.3,1); }

    /* subtle idle dim when not counting or uploading */
    .idle-dim::after {
      content: "";
      position: absolute;
      inset: 0;
      background: rgba(0,0,0,0.12);
      pointer-events: none;
      transition: opacity 350ms cubic-bezier(.2,.9,.3,1);
    }

    /* centered camera icon */
    .center-icon {
      position:absolute;
      left:90%;
      background-color: white; 
      width:48px;
      height:48px;
      border-radius:999px;
      display:flex;
      align-items:center;
      justify-content:center;
      color: #1D4ED8;
      padding: 6px;
      top:50%;
      transform: translate(0%, -50%) scale(1);
      pointer-events:none;
    }
    .center-icon.hidden { opacity:0; transform: translate(-50%, -50%) scale(0.88); }

    /* instruction text (small pill) */
    .instruction-pill {
      position:absolute;
      left:50%;
      top:12%;
      transform: translateX(-50%);
      pointer-events:none;
      background: rgba(0,0,0,0.22);
      color: white;
      font-size: 13px;
      font-weight:600;
      padding:6px 12px;
      border-radius:10px;
      transition: opacity 260ms ease, transform 260ms ease;
      will-change: opacity, transform;
    }
    .instruction-pill.hidden { opacity:0; transform: translateX(-50%) translateY(-6px) scale(.98); }
    .instruction-pill.visible { opacity:1; transform: translateX(-50%) translateY(0) scale(1); }

    /* countdown (appears center where icon was) */
    .count-centered {
      position:absolute;
      left:90%;
      top:50%;
      transform: translate(0%,-50%);
      width:92px;
      height:92px;
      border-radius:999px;
      display:flex;
      align-items:center;
      justify-content:center;
      background: rgba(255,255,255,0.98);
      color:#071023;
      font-weight:800;
      font-size:34px;
      box-shadow: 0 12px 30px rgba(2,6,23,0.32);
      transition: transform 180ms ease, opacity 180ms ease;
      will-change: transform, opacity;
    }
    .count-centered.hidden { opacity:0; transform: translate(-50%,-50%) scale(0.9); pointer-events:none; }
    .count-centered.visible { opacity:1; transform: translate(-50%,-50%) scale(1); pointer-events:none; }

    /* ensure no top/bottom decorations added outside camera area */
    .no-decor-top-bottom { }
  `;

  return (
    <div
      className={`h-[50vh] w-5/12 flex items-center justify-center ${className}`}
      aria-live="polite"
    >
      <div
        className={`
        relative
        aspect-video
        w-full
        max-w-4xl
        rounded-[28px]
        overflow-hidden
        bg-black
        shadow-[0_20px_60px_rgba(0,0,0,0.6)]
        transition-all
        duration-300
        ease-out
        ${
          fadeState === "idle"
            ? "opacity-100 scale-100"
            : fadeState === "fading-out"
              ? "opacity-0 scale-[0.98]"
              : "opacity-100 scale-100"
        }
      `}
        onClick={() => {
          if (!cameraReady || uploading || captureCountdown > 0) return;
          startCaptureCountdown(3);
        }}
        onKeyDown={(e) => {
          if (
            (e.key === "Enter" || e.key === " ") &&
            cameraReady &&
            !uploading &&
            captureCountdown === 0
          ) {
            e.preventDefault();
            startCaptureCountdown(3);
          }
        }}
        role="button"
        tabIndex={0}
      >
        {/* CAMERA FEED */}
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-cover"
          playsInline
          muted
        />

        {/* subtle iPhone-style vignette */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/20" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/25 via-transparent to-black/25" />

        {/* idle dim (very subtle, iOS-like) */}
        {captureCountdown === 0 && !uploading && (
          <div className="pointer-events-none absolute inset-0 bg-black/10 transition-opacity duration-300" />
        )}

        {/* CENTER SHUTTER / COUNTDOWN */}
        <div className="absolute inset-0 flex items-center justify-end p-6">
          {/* Countdown (replaces shutter) */}
          <div
            className={`
            flex items-center justify-center
            rounded-full
            bg-white
            text-slate-900
            font-semibold
            shadow-[0_8px_30px_rgba(0,0,0,0.35)]
            transition-all
            duration-200
            ease-out
            ${
              captureCountdown > 0
                ? "opacity-100 scale-100 w-16 h-16 text-xl"
                : "opacity-0 scale-90 w-16 h-16"
            }
          `}
            aria-hidden
          >
            {captureCountdown > 0 ? captureCountdown : null}
          </div>

          {/* Shutter button (iPhone-like) */}
          <div
            className={`
            absolute
            rounded-full
            bg-white
            shadow-[inset_0_0_0_6px_rgba(255,255,255,0.6),0_10px_30px_rgba(0,0,0,0.4)]
            transition-all
            duration-300
            ease-out
            ${
              showIcon
                ? "opacity-100 scale-100 w-16 h-16"
                : "opacity-0 scale-90 w-16 h-16"
            }
          `}
            aria-hidden
          >
            {/* inner ring */}
            <div className="absolute inset-3 rounded-full border border-black/10" />
          </div>
        </div>
      </div>
    </div>
  );
}
