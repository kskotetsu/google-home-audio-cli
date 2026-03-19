declare module "castv2-client" {
  import { EventEmitter } from "node:events";

  export class Client extends EventEmitter {
    connect(host: string, callback: () => void): void;
    launch(
      receiver: new () => DefaultMediaReceiver,
      callback: (error: Error | null, player: DefaultMediaReceiver) => void,
    ): void;
    close(): void;
  }

  export class DefaultMediaReceiver {
    on(event: "status", listener: (status: { playerState?: string }) => void): this;
    once(event: "status", listener: (status: { playerState?: string }) => void): this;
    getStatus(callback: (error: Error | null, status?: { playerState?: string }) => void): void;
    load(
      media: {
        contentId: string;
        contentType: string;
        streamType: "BUFFERED" | "LIVE";
      },
      options: { autoplay: boolean },
      callback: (error: Error | null, status?: unknown) => void,
    ): void;
    stop(callback: (error: Error | null, status?: { playerState?: string }) => void): void;
  }
}
