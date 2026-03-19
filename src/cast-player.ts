import { Client, DefaultMediaReceiver } from "castv2-client";

import { CliError, EXIT_CODES } from "./types.js";

export async function castMedia(options: {
  host: string;
  mediaUrl: string;
  contentType: string;
}): Promise<void> {
  const client = new Client();

  try {
    await new Promise<void>((resolve, reject) => {
      const onError = (error: Error) => {
        reject(error);
      };

      client.on("error", onError);
      client.connect(options.host, () => {
        client.launch(DefaultMediaReceiver, (launchError: Error | null, player: DefaultMediaReceiver) => {
          if (launchError) {
            reject(launchError);
            return;
          }

          let settled = false;
          const finish = (callback: () => void) => {
            if (settled) {
              return;
            }
            settled = true;
            callback();
          };

          const statusTimeout = setTimeout(() => {
            finish(() => resolve());
          }, 10000);

          player.on("status", (status: { playerState?: string }) => {
            if (status.playerState === "PLAYING" || status.playerState === "BUFFERING") {
              clearTimeout(statusTimeout);
              finish(() => resolve());
            }
          });

          player.load(
            {
              contentId: options.mediaUrl,
              contentType: options.contentType,
              streamType: "BUFFERED",
            },
            { autoplay: true },
            (loadError: Error | null) => {
              if (loadError) {
                clearTimeout(statusTimeout);
                finish(() => reject(loadError));
                return;
              }
              setTimeout(() => {
                clearTimeout(statusTimeout);
                finish(() => resolve());
              }, 3000);
            },
          );
        });
      });
    });
  } catch (error) {
    throw new CliError(`Failed to start cast playback: ${(error as Error).message}`, EXIT_CODES.PLAYBACK_FAILED);
  } finally {
    client.close();
  }
}

export async function stopCastMedia(host: string): Promise<void> {
  const client = new Client();

  try {
    await new Promise<void>((resolve, reject) => {
      client.on("error", (error: Error) => {
        reject(error);
      });

      client.connect(host, () => {
        client.launch(DefaultMediaReceiver, (launchError: Error | null, player: DefaultMediaReceiver) => {
          if (launchError) {
            reject(launchError);
            return;
          }

          player.getStatus((statusError: Error | null, status?: { playerState?: string }) => {
            if (statusError) {
              reject(statusError);
              return;
            }

            if (!status?.playerState || status.playerState === "IDLE") {
              resolve();
              return;
            }

            player.stop((stopError: Error | null) => {
              if (stopError) {
                reject(stopError);
                return;
              }
              resolve();
            });
          });
        });
      });
    });
  } catch (error) {
    throw new CliError(`Failed to stop cast playback: ${(error as Error).message}`, EXIT_CODES.PLAYBACK_FAILED);
  } finally {
    client.close();
  }
}
