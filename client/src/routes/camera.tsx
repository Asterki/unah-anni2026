import React from "react";
import { createFileRoute } from "@tanstack/react-router";
import html2canvas from "html2canvas-pro";
import CameraModal from "../components/CameraModal";
import axios from "axios";

export const Route = createFileRoute("/camera")({
  component: RouteComponent,
});

function RouteComponent() {
  const captureRef = React.useRef<HTMLDivElement>(null);

  const handleTakeScreenshot = async () => {
    if (!captureRef.current) return;

    try {
      const canvas = await html2canvas(captureRef.current, {
        useCORS: true,
        logging: false,
      });

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png")
      );

      if (!blob) {
        console.error("Failed to convert canvas to blob");
        return;
      }

      const filename = `capture_${Date.now()}.png`;
      const file = new File([blob], filename, { type: "image/png" });
      const form = new FormData();
      form.append("image", file);

      const baseUrl =
        import.meta.env.MODE === "development"
          ? import.meta.env.VITE_SERVER_URL + "/api/images/upload-screenshot"
          : "/api/images/upload-screenshot";

      await axios.post(baseUrl, form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60000,
      });
    } catch (error) {
      console.error("Error capturing screenshot:", error);
    }
  };

  const goldFilter =
    "brightness(0) saturate(100%) invert(82%) sepia(18%) saturate(520%) hue-rotate(356deg) brightness(96%) contrast(92%)";

  const panelStyle: React.CSSProperties = {
    backgroundImage: `
    radial-gradient(circle at 30% 30%, rgba(255, 230, 180, 0.15) 0%, transparent 60%),
    radial-gradient(circle at center, transparent 40%, rgba(40, 25, 70, 0.25) 100%),
    linear-gradient(135deg, rgba(214, 178, 108, 1) 0%, rgba(180, 130, 70, 0.2) 60%, rgba(120, 80, 90, 0.2) 100%),
    url('/images/background.png')
  `,
    backgroundSize: "cover, cover, cover, 90px",
    backgroundPosition: "center, center, center, center",
    backgroundRepeat: "no-repeat, no-repeat, no-repeat, repeat",
    backgroundBlendMode: "screen, multiply, normal, multiply",
    filter: "contrast(1.08) saturate(1.05)",
  };

  return (
    <div
      ref={captureRef}
      className="relative w-full flex flex-col items-center justify-center min-h-screen overflow-hidden"
      style={{
        backgroundImage: `
      url('/images/background-full.png')
    `,
        backgroundSize: "cover, cover, 250px",
      }}
    >
      <CameraModal
        className="z-30 scale-190"
        onUploaded={() => {
          handleTakeScreenshot();
        }}
      />

      <img
        src="/images/sellos.png"
        alt="Sellos"
        className="absolute left-8 bottom-8 w-54 mt-12 h-auto z-90"
        style={{ filter: goldFilter }}
      />

      <img
        src="/images/nuevahistoria.png"
        alt="Nueva historia"
        className="absolute right-38 bottom-20 w-64 h-auto z-90"
        style={{ filter: goldFilter }}
      />

      <img
        src="/images/30years.png"
        alt="30 años"
        className="absolute right-8 top-3 w-84 h-auto z-90"
        style={{ filter: goldFilter }}
      />


    </div>
  );
}