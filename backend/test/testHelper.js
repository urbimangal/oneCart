import { MongoMemoryServer } from "mongodb-memory-server";
import fs from "fs";
import os from "os";
import path from "path";

let memoryServerInstance = null;

function resolveCachedBinaryVersion() {
  if (process.env.MONGOMS_VERSION) return process.env.MONGOMS_VERSION;
  const cacheDir = path.join(os.homedir(), ".cache", "mongodb-binaries");
  try {
    if (fs.existsSync(cacheDir)) {
      const files = fs.readdirSync(cacheDir);
      const exe = files.find((f) => /^mongod-x64-win32-(\d+\.\d+\.\d+)\.exe$/.test(f));
      if (exe) {
        return exe.match(/^mongod-x64-win32-(\d+\.\d+\.\d+)\.exe$/)[1];
      }
    }
  } catch {
    // fallback to library default
  }
  return undefined;
}

export async function startTestMongod(port = 27018) {
  if (memoryServerInstance) {
    return memoryServerInstance;
  }

  try {
    const cachedVersion = resolveCachedBinaryVersion();
    const createOpts = {
      instance: {
        port,
        dbName: "onecart_test",
      },
    };
    if (cachedVersion) {
      createOpts.binary = { version: cachedVersion };
    }
    memoryServerInstance = await MongoMemoryServer.create(createOpts);
    console.log(`In-memory MongoDB running on port ${port}`);
    return memoryServerInstance;
  } catch (err) {
    console.error(`Failed to start MongoMemoryServer on port ${port}:`, err.message);
    throw err;
  }
}

export async function stopTestMongod() {
  if (memoryServerInstance) {
    try {
      await memoryServerInstance.stop();
      memoryServerInstance = null;
      console.log("In-memory MongoDB stopped.");
    } catch (err) {
      console.warn("MongoMemoryServer shutdown warning:", err.message);
    }
  }
}
