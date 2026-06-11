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
      // 2. Pass the DOM node ref to html2canvas
      const canvas = await html2canvas(captureRef.current, {
        useCORS: true, // Prevents blank spaces from external image URLs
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
      const res = await axios.post(baseUrl, form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60000,
      });
    } catch (error) {
      console.error('Error capturing screenshot:', error);
    }
  };

  return (
    <div className="relative w-full bg-[#253a69] flex flex-col items-center justify-center min-h-screen overflow-hidden" ref={captureRef}>
      <CameraModal
        className="z-30 scale-190"
        onUploaded={() => {
          handleTakeScreenshot();
        }}
      />
      <img src="/images/sellos.png" alt="Placeholder" className="absolute left-8 bottom-8 w-54 mt-12 h-auto z-90" />
      <img src="/images/nuevahistoria.png" alt="Placeholder" className="absolute right-38 bottom-20 w-64 h-auto z-90" />
      <img src="/images/30years.png" alt="Placeholder" className="absolute right-8 top-3 w-84 h-auto z-90" />

      <div className="w-178 h-[200vh] rotate-45 bg-yellow-400 absolute -left-100 shadow-2xl -top-140"
        style={{
          backgroundImage: "url('/images/background.png')",
          backgroundSize: "100px",
          backgroundPosition: "center",
        }}
      ></div>
      <div className="h-[200vh] rotate-45 bg-yellow-400 absolute -right-10 shadow-2xl -bottom-200 z-5"
        style={{
          backgroundImage: "url('/images/background.png')",
          backgroundSize: "100px",
          backgroundPosition: "center",
        }}
      ></div>

      {/* <img src="/images/30years.png" alt="Placeholder" className="w-2/12 mt-12 h-auto z-20" /> */}
    </div>
  );
}
