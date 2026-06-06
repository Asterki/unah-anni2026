import socketIOClient, { Socket } from "socket.io-client";

import { useEffect, useState, useCallback } from "react";

const url = import.meta.env.VITE_SOCKET_URL ?? "http://localhost:3001";

type EventTypes = "new-image" | "delete-image";

export function useSocket() {
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    const newSocket = socketIOClient(url);
    setSocket(newSocket);

    newSocket.on("connect", () => {
      console.log("Connected to socket server");
    });

    return () => {
      newSocket.close();
    };
  }, []);

  const emit = useCallback(
    (event: EventTypes, ...args: any[]) => {
      if (!socket) return;
      socket.emit(event, ...args);
    },
    [socket]
  );

  return { socket, emit };
}