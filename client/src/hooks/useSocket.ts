import { io, Socket } from "socket.io-client";
import { useEffect, useRef, useCallback } from "react";

const url =
  import.meta.env.MODE === "development"
    ? import.meta.env.VITE_SERVER_URL
    : "/";

type EventTypes = "new-image" | "delete-image";

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const socket = io(url);
    socketRef.current = socket;

    const onConnect = () => {
      console.log("Connected to socket server");
    };

    socket.on("connect", onConnect);

    return () => {
      socket.off("connect", onConnect);
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const emit = useCallback((event: EventTypes, ...args: any[]) => {
    socketRef.current?.emit(event, ...args);
  }, []);

  return { socket: socketRef.current, emit };
}