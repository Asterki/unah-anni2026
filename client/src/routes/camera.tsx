import { createFileRoute } from "@tanstack/react-router";

import CameraModal from "../components/CameraModal";

export const Route = createFileRoute("/camera")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div className="relative w-full bg-[#253a69] flex flex-col items-center justify-center min-h-screen overflow-hidden">
      <CameraModal
        className="z-30 scale-190"
        onUploaded={(url) => { }}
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
      <div className="w-128 h-[200vh] rotate-45 bg-yellow-400 absolute -right-10 shadow-2xl -bottom-200 z-5"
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
