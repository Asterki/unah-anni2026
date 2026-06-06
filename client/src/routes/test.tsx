import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

import { useSocket } from "../hooks/useSocket";
import Letters from "../components/Letters";

export const Route = createFileRoute("/test")({
  component: RouteComponent,
});

function RouteComponent() {
  const { socket, emit } = useSocket();

  useEffect(() => {
    if (!socket) return;

    const handleNewImage = (data: any) => {
      console.log("Received new-image event:", data);
    };

    socket.on("new-image", handleNewImage);

    return () => {
      socket.off("new-image", handleNewImage);
    };
  }, [socket]);

  return (
    <div className="relative w-full bg-[#253a69] flex flex-col items-center justify-center min-h-screen overflow-hidden">
      <Letters />

      <img src="/images/30years.png" alt="Placeholder" className="w-7/12 h-auto z-20" />
    </div>
  );
}
