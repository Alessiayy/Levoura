import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { MediaCleanup } from "../models/mediaCleanup.js";
import { createStorageAdapter } from "./storage/index.js";

const creatorRoot = fileURLToPath(new URL("../../uploads/creators/", import.meta.url));

const imageRoot = fileURLToPath(new URL("../../uploads/private-images/", import.meta.url));

let running = false;

export function creatorFileTask(url) {
  const prefix = "/uploads/creators/";

  if (typeof url !== "string" || !url.startsWith(prefix)) {
    return null;
  }

  return {
    provider: "LOCAL_CREATOR",
    storageKey: url.slice(prefix.length),
  };
}

export async function queueMediaCleanup(tasks, session) {
  const items = tasks.filter((task) => task && task.storageKey);

  if (items.length) {
    await MediaCleanup.insertMany(items, { session });
  }
}

async function deleteAsset(task) {
  if (task.provider === "S3") {
    const storage = createStorageAdapter();

    await storage.deleteVideo({
      storageKey: task.storageKey,
    });

    return;
  }

  const key = task.storageKey;

  if (!/^[a-f0-9-]{36}\.webp$/i.test(key) || path.basename(key) !== key) {
    throw new Error("Invalid local storage key");
  }

  const root = task.provider === "LOCAL_CREATOR" ? creatorRoot : imageRoot;

  try {
    await fs.unlink(path.join(root, key));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

export async function processMediaCleanup() {
  if (running) return;

  running = true;

  try {
    for (let i = 0; i < 50; i++) {
      const task = await MediaCleanup.findOneAndUpdate(
        {
          nextAttemptAt: { $lte: new Date() },
        },
        {
          $set: {
            nextAttemptAt: new Date(Date.now() + 5 * 60 * 1000),
          },
          $inc: { attempts: 1 },
        },
        {
          new: true,
          sort: { nextAttemptAt: 1 },
        },
      );

      if (!task) break;

      try {
        await deleteAsset(task);

        await MediaCleanup.deleteOne({
          _id: task._id,
        });
      } catch {
        await MediaCleanup.updateOne(
          { _id: task._id },
          {
            $set: {
              lastError: "Storage deletion failed",
              nextAttemptAt: new Date(Date.now() + 60 * 1000),
            },
          },
        );
      }
    }
  } finally {
    running = false;
  }
}

export function startMediaCleanup() {
  const run = () => processMediaCleanup().catch(() => console.error("Media cleanup worker failed"));

  run();

  const timer = setInterval(run, 60 * 1000);

  timer.unref();

  return timer;
}
