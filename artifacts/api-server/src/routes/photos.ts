import { Router, type IRouter } from "express";
import path from "path";
import fs from "fs/promises";
import { ObjectStorageService } from "../lib/objectStorage";

const router: IRouter = Router();
const storage = new ObjectStorageService();

const DATA_FILE = path.join(process.cwd(), "data", "photos.json");

type Photo = {
  id: string;
  objectPath: string;
  uploadedAt: string;
  label?: string;
};

async function loadPhotos(): Promise<Photo[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function savePhotos(photos: Photo[]): Promise<void> {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(photos, null, 2), "utf-8");
}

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

  const photos = await loadPhotos();
  photos.push(photo);
  await savePhotos(photos);

  req.log.info({ photoId: photo.id }, "Photo saved");
  res.status(201).json(photo);
});

router.get("/photos", async (_req, res): Promise<void> => {
  const photos = await loadPhotos();
  res.json(photos);
});

router.delete("/photos/:id", async (req, res): Promise<void> => {
  const { id } = req.params;
  const photos = await loadPhotos();
  const filtered = photos.filter((p) => p.id !== id);
  if (filtered.length === photos.length) {
    res.status(404).json({ error: "Photo not found" });
    return;
  }
  await savePhotos(filtered);
  res.json({ success: true });
});

router.get("/photos/today", async (_req, res): Promise<void> => {
  const photos = await loadPhotos();
  if (photos.length === 0) {
    res.json({ photo: null });
    return;
  }
  const dayIndex = Math.floor(Date.now() / 86400000);
  const photo = photos[dayIndex % photos.length];
  res.json({ photo });
});

router.get("/photos/:id/serve", async (req, res): Promise<void> => {
  const { id } = req.params;
  const photos = await loadPhotos();
  const photo = photos.find((p) => p.id === id);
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
