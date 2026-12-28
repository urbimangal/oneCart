import { MongoMemoryServer } from "mongodb-memory-server";

let memoryServerInstance = null;

export async function startTestMongod(port = 27018) {
  if (memoryServerInstance) {
    return memoryServerInstance;
  }

  try {
    memoryServerInstance = await MongoMemoryServer.create({
      instance: {
        port,
        dbName: "onecart_test",
      },
    });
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
