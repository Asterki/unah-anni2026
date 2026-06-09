import { Server } from "socket.io";
import { createServer } from "http";

class SocketServer {
  private static instance: SocketServer | null = null;

  io: Server = new Server(undefined, {
    cors: {
      origin: process.env.ALLOWED_ORIGINS?.split(",") || [],
      credentials: true,
      exposedHeaders: ["set-cookie"],
    },
  });

  public static getInstance() {
    if (!SocketServer.instance) SocketServer.instance = new SocketServer();
    return SocketServer.instance;
  }


  registerEventHandlers() {
    this.io.on("connection", (socket) => {
      console.log("New client connected:", socket.id);
      socket.on("image_uploaded", (data) => {
        socket.broadcast.emit("image_uploaded", data);
      });

      socket.on("image_deleted", (data) => {
        socket.broadcast.emit("image_deleted", data);
      });
    });
  }

  registerAuthMiddleware() { }

  loadToServer(server: ReturnType<typeof createServer>) {
    this.io.attach(server, {
      cors: {
        origin: process.env.CORS_ORIGIN,
        credentials: true,
        exposedHeaders: ["set-cookie"],
      },
    });

    // this.registerAuthMiddleware();
    this.registerEventHandlers();

    // Load each event here

    this.io.on("listening", () => {
      console.log("Socket server ready");
    });
  }

  emit(event: string, data: any) {
    this.io.emit(event, data);
  }
}

export default SocketServer;
