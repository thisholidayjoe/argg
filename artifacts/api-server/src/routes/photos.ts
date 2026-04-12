import { Router, type IRouter } from "express";
import path from "path";
import fs from "fs/promises";
import { ObjectStorageService } from "../lib/objectStorage";

const router: IRouter = Router();
const storage = new ObjectStorageService();

const DATA_FILE = path.join(process.cwd(), "data", "photos.json");

const BUILTIN_IDS = ["builtin_1", "builtin_2", "builtin_3", "builtin_4"];

type Photo = {
  id: string;
  objectPath: string;
  uploadedAt: string;
  label?: string;
};

type PhotosData = {
  uploaded: Photo[];
  disabledBuiltins: string[];
};

type PoolItem =
  | { type: "builtin"; builtinId: string }
  | { type: "uploaded"; id: string; objectPath: string };

async function loadData(): Promise<PhotosData> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return { uploaded: parsed, disabledBuiltins: [] };
    }
    return {
      uploaded: parsed.uploaded ?? [],
      disabledBuiltins: parsed.disabledBuiltins ?? [],
    };
  } catch {
    return { uploaded: [], disabledBuiltins: [] };
  }
}

async function saveData(data: PhotosData): Promise<void> {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
}

router.get("/photos", async (_req, res): Promise<void> => {
  const data = await loadData();
  res.json({ uploaded: data.uploaded, disabledBuiltins: data.disabledBuiltins });
});

router.post("/photos/upload-url", async (req, res): Promise<void> => {
  try {
    const uploadURL = await storage.getObjectEntityUploadURL();
    const objectPath = storage.normalizeObjectEntityPath(uploadURL);
    res.json({ uploadURL, objectPath });
  } catch (err) {
    req.log.error({ err }, "Failed to generate photo upload URL");
    res.status(500).json({ error: "Failed to generate upload URL" });
  }
});

router.post("/photos", async (req, res): Promise<void> => {
  const { objectPath, label } = req.body;
  if (!objectPath || typeof objectPath !== "string") {
    res.status(400).json({ error: "objectPath is required" });
    return;
  }

  const photo: Photo = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    objectPath,
    uploadedAt: new Date().toISOString(),
    label: label || undefined,
  };

  const data = await loadData();
  data.uploaded.push(photo);
  await saveData(data);

  req.log.info({ photoId: photo.id }, "Photo saved");
  res.status(201).json(photo);
});

router.delete("/photos/builtin/:id", async (req, res): Promise<void> => {
  const { id } = req.params;
  if (!BUILTIN_IDS.includes(id)) {
    res.status(400).json({ error: "Invalid builtin id" });
    return;
  }
  const data = await loadData();
  if (!data.disabledBuiltins.includes(id)) {
    data.disabledBuiltins.push(id);
    await saveData(data);
  }
  req.log.info({ builtinId: id }, "Built-in photo disabled");
  res.json({ success: true });
});

router.delete("/photos/:id", async (req, res): Promise<void> => {
  const { id } = req.params;
  const data = await loadData();
  const filtered = data.uploaded.filter((p) => p.id !== id);
  if (filtered.length === data.uploaded.length) {
    res.status(404).json({ error: "Photo not found" });
    return;
  }
  data.uploaded = filtered;
  await saveData(data);
  res.json({ success: true });
});

router.get("/photos/today", async (_req, res): Promise<void> => {
  const data = await loadData();
  const activeBuiltins = BUILTIN_IDS.filter(
    (id) => !data.disabledBuiltins.includes(id)
  );

  const pool: PoolItem[] = [
    ...activeBuiltins.map((id) => ({ type: "builtin" as const, builtinId: id })),
    ...data.uploaded.map((p) => ({
      type: "uploaded" as const,
      id: p.id,
      objectPath: p.objectPath,
    })),
  ];

  if (pool.length === 0) {
    res.json({ photo: null });
    return;
  }

  const dayIndex = Math.floor(Date.now() / 86400000);
  res.json({ photo: pool[dayIndex % pool.length] });
});

router.get("/photos/:id/serve", async (req, res): Promise<void> => {
  const { id } = req.params;
  const data = await loadData();
  const photo = data.uploaded.find((p) => p.id === id);
  if (!photo) {
    res.status(404).json({ error: "Photo not found" });
    return;
  }
  try {
    const file = await storage.getObjectEntityFile(photo.objectPath);
    const response = await storage.downloadObject(file);
    res.setHeader("Content-Type", response.headers.get("Content-Type") || "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=86400");
    const buf = await response.arrayBuffer();
    res.end(Buffer.from(buf));
  } catch (err) {
    req.log.error({ err }, "Failed to serve photo");
    res.status(500).json({ error: "Failed to serve photo" });
  }
});

export default router;
