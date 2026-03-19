import { createReadStream } from "node:fs";
import { createServer, type Server } from "node:http";

import { CliError, EXIT_CODES } from "./types.js";

export type MediaServerHandle = {
  url: string;
  close: () => Promise<void>;
};

export async function startMediaServer(options: {
  filePath: string;
  host: string;
  port?: number;
  contentType: string;
}): Promise<MediaServerHandle> {
  const server = createServer((req, res) => {
    if (req.method !== "GET" || req.url !== "/audio.mp3") {
      res.statusCode = 404;
      res.end("not found");
      return;
    }

    res.statusCode = 200;
    res.setHeader("Content-Type", options.contentType);
    createReadStream(options.filePath).pipe(res);
  });

  await listen(server, options.port ?? 0, options.host);
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new CliError("Media server failed to bind to a TCP port.", EXIT_CODES.NETWORK_FAILED);
  }

  return {
    url: `http://${options.host}:${address.port}/audio.mp3`,
    close: () => closeServer(server),
  };
}

async function listen(server: Server, port: number, host: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.once("error", (error) => {
      reject(error);
    });
    server.listen(port, host, () => {
      resolve();
    });
  }).catch((error) => {
    throw new CliError(`Failed to start media server: ${(error as Error).message}`, EXIT_CODES.NETWORK_FAILED);
  });
}

async function closeServer(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}
