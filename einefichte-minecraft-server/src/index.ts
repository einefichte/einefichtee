
import { DurableObject } from "cloudflare:workers";

type Player = {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
};

type ClientMessage =
  | {
      type: "move";
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
    }
  | {
      type: "block";
      x: number;
      y: number;
      z: number;
      block: string;
    };

type StoredBlock = {
  x: number;
  y: number;
  z: number;
  block: string;
};

const MAX_PLAYERS = 5;
const MAX_NAME_LENGTH = 16;

const ALLOWED_BLOCKS = new Set([
  "air",
  "grass",
  "dirt",
  "stone",
  "cobblestone",
  "sand",
  "wood",
  "leaves",
  "planks",
  "bricks",
  "glass",
  "snow",
  "gold",
  "diamond",
  "bedrock",
  "oak_log",
  "moss",
  "glass_blue",
  "glass_green",
  "glass_purple",
  "white_wool",
  "black_wool",
  "red_wool",
  "blue_wool",
  "yellow_wool",
  "orange_wool",
  "purple_wool",
  "white_concrete",
  "black_concrete",
  "red_concrete",
  "blue_concrete",
  "yellow_concrete",
  "bookshelf",
  "lantern",
  "glowstone",
  "terracotta",
  "marble",
  "copper",
  "brick_white",
  "dark_wood",
  "oak_leaves",
  "flower_pink",
  "flower_blue",
  "mossy_stone",
  "dark_bricks",
  "cream",
  "lavender"
]);

function cleanPlayerName(value: string | null): string {
  if (!value) return "Spieler";

  const cleaned = Array.from(
    value
      .replace(/[\u0000-\u001F\u007F]/g, "")
      .trim()
  )
    .slice(0, MAX_NAME_LENGTH)
    .join("");

  return cleaned || "Spieler";
}

function getPlayer(ws: WebSocket): Player | null {
  try {
    return ws.deserializeAttachment() as Player | null;
  } catch {
    return null;
  }
}

function send(ws: WebSocket, data: unknown) {
  try {
    ws.send(JSON.stringify(data));
  } catch {
    // Verbindung möglicherweise geschlossen.
  }
}

export class MyDurableObject extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("WebSocket connection required", {
        status: 426
      });
    }

    const sockets = this.ctx.getWebSockets();

    if (sockets.length >= MAX_PLAYERS) {
      return new Response("Room is full (maximum 5 players)", {
        status: 503
      });
    }

    const url = new URL(request.url);
    const playerName = cleanPlayerName(
      url.searchParams.get("name")
    );

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    const player: Player = {
      id: crypto.randomUUID(),
      name: playerName,
      x: 0,
      y: 4,
      z: 0,
      yaw: 0,
      pitch: 0
    };

    server.serializeAttachment(player);
    this.ctx.acceptWebSocket(server);

    // Bereits gespeicherte Blöcke laden.
    const savedBlocks =
      await this.ctx.storage.get<Record<string, string>>("blocks") ?? {};

    // Bereits verbundene Spieler ermitteln.
    const players = this.ctx.getWebSockets()
      .filter(ws => ws !== server)
      .map(ws => getPlayer(ws))
      .filter((p): p is Player => p !== null);

    // Gespeicherte Blöcke für den neuen Spieler vorbereiten.
    const blocks: StoredBlock[] = Object.entries(savedBlocks).map(
      ([key, block]) => {
        const [x, y, z] = key.split(",").map(Number);
        return { x, y, z, block };
      }
    );

    send(server, {
      type: "welcome",
      playerId: player.id,
      players,
      blocks
    });

    this.broadcast({
      type: "player-joined",
      player
    }, server);

    return new Response(null, {
      status: 101,
      webSocket: client
    });
  }

  async webSocketMessage(
    ws: WebSocket,
    message: string | ArrayBuffer
  ) {
    const player = getPlayer(ws);
    if (!player) return;

    let data: ClientMessage;

    try {
      const raw = typeof message === "string"
        ? message
        : new TextDecoder().decode(message);

      if (raw.length > 2048) return;

      data = JSON.parse(raw) as ClientMessage;
    } catch {
      return;
    }

    // Spielerbewegung
    if (data.type === "move") {
      const values = [
        data.x,
        data.y,
        data.z,
        data.yaw,
        data.pitch
      ];

      if (!values.every(Number.isFinite)) return;

      if (
        Math.abs(data.x) > 10000 ||
        Math.abs(data.y) > 10000 ||
        Math.abs(data.z) > 10000
      ) return;

      const updatedPlayer: Player = {
        ...player,
        x: data.x,
        y: data.y,
        z: data.z,
        yaw: data.yaw,
        pitch: data.pitch
      };

      ws.serializeAttachment(updatedPlayer);

      this.broadcast({
        type: "player-moved",
        player: updatedPlayer
      }, ws);

      return;
    }

    // Block setzen oder abbauen
    if (data.type === "block") {
      if (
        !Number.isInteger(data.x) ||
        !Number.isInteger(data.y) ||
        !Number.isInteger(data.z) ||
        Math.abs(data.x) > 1000 ||
        Math.abs(data.y) > 1000 ||
        Math.abs(data.z) > 1000 ||
        !ALLOWED_BLOCKS.has(data.block)
      ) return;

      const key = `${data.x},${data.y},${data.z}`;

      const savedBlocks =
        await this.ctx.storage.get<Record<string, string>>("blocks") ?? {};

      if (data.block === "air") {
        delete savedBlocks[key];
      } else {
        savedBlocks[key] = data.block;
      }

      await this.ctx.storage.put("blocks", savedBlocks);

      this.broadcast({
        type: "block-changed",
        playerId: player.id,
        x: data.x,
        y: data.y,
        z: data.z,
        block: data.block
      });
    }
  }

  async webSocketClose(
    ws: WebSocket,
    code: number,
    reason: string,
    wasClean: boolean
  ) {
    const player = getPlayer(ws);

    if (player) {
      this.broadcast({
        type: "player-left",
        playerId: player.id
      }, ws);
    }
  }

  async webSocketError(ws: WebSocket) {
    const player = getPlayer(ws);

    if (player) {
      this.broadcast({
        type: "player-left",
        playerId: player.id
      }, ws);
    }
  }

  private broadcast(data: unknown, except?: WebSocket) {
    for (const ws of this.ctx.getWebSockets()) {
      if (ws !== except) {
        send(ws, data);
      }
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/") {
      return Response.json({
        name: "Einefichte Minecraft Server",
        status: "online",
        maxPlayers: MAX_PLAYERS,
        endpoint: "/room/NAME"
      });
    }

    const match = url.pathname.match(
      /^\/room\/([a-zA-Z0-9_-]{1,40})$/
    );

    if (!match) {
      return new Response("Unknown endpoint", {
        status: 404
      });
    }

    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("WebSocket connection required", {
        status: 426
      });
    }

    const roomName = match[1];
    const room = env.MY_DURABLE_OBJECT.getByName(roomName);

    return room.fetch(request);
  }
} satisfies ExportedHandler<Env>;
