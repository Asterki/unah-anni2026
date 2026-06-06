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

  registerAuthMiddleware() {
    const onlyForHandshake = (middleware: any) => {
      return (req: any, res: any, next: any) => {
        const isHandshake = req._query.sid === undefined;
        if (isHandshake) {
          middleware(req, res, next);
        } else {
          next();
        }
      };
    };

    this.io.engine.use(
      onlyForHandshake(
        (
          req: { user: any },
          res: { writeHead: (arg0: number) => void; end: () => void },
          next: () => void,
        ) => {
          if (req.user) {
            next();
          } else {
            res.writeHead(401);
            res.end();
          }
        },
      ),
    );
  }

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
}

export default SocketServer;

