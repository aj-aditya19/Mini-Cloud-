import { Router } from "express";
import multer from "multer";
import { randomBytes } from "crypto";
import cloudinary from "../config/cloudinary.js";
import auth from "../middleware/auth.js";
import User from "../models/User.js";
import File from "../models/File.js";
import wrap from "../utils/asyncHandler.js";
import sendFile from "../utils/sendFile.js";

const router = Router();
const QUOTA = Number(process.env.MAX_STORAGE_MB || 10) * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: QUOTA },
});

router.use(auth);

const findOwned = (req, trashed = false) =>
  File.findOne({
    _id: req.params.id,
    owner: req.user.id,
    deletedAt: trashed ? { $ne: null } : null,
  });

const notFound = (res) => res.status(404).json({ message: "File not found" });

async function destroyFile(file) {
  await cloudinary.uploader.destroy(file.publicId, {
    resource_type: file.resourceType,
    invalidate: true,
  });
  const removed = await File.findOneAndDelete({ _id: file._id });
  if (removed)
    await User.updateOne(
      { _id: file.owner },
      { $inc: { storageUsed: -file.size } },
    );
}

const usedBy = async (id) =>
  Math.max((await User.findById(id))?.storageUsed || 0, 0);

router.get(
  "/",
  wrap(async (req, res) => {
    const [files, used] = await Promise.all([
      File.find({ owner: req.user.id }).sort({ createdAt: -1 }),
      usedBy(req.user.id),
    ]);
    res.json({ files, used, quota: QUOTA });
  }),
);

router.post(
  "/upload",
  upload.single("file"),
  wrap(async (req, res) => {
    if (!req.file)
      return res.status(400).json({ message: "No file was provided" });
    const { buffer, size, mimetype } = req.file;
    const name = Buffer.from(req.file.originalname, "latin1").toString("utf8");

    const reserved = await User.findOneAndUpdate(
      { _id: req.user.id, storageUsed: { $lte: QUOTA - size } },
      { $inc: { storageUsed: size } },
      { new: true },
    );
    if (!reserved)
      return res.status(413).json({
        message:
          "Storage is full. Delete some files or empty trash.",
      });

    try {
      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(
            { folder: `mini-cloud/${req.user.id}`, resource_type: "auto" },
            (err, r) => (err ? reject(err) : resolve(r)),
          )
          .end(buffer);
      });

      const file = await File.create({
        owner: req.user.id,
        name,
        size,
        mimeType: mimetype,
        url: result.secure_url,
        publicId: result.public_id,
        resourceType: result.resource_type,
      });
      res.status(201).json({ file, used: reserved.storageUsed });
    } catch (err) {
      console.error("UPLOAD ERROR:", err.message);
      await User.updateOne(
        { _id: req.user.id },
        { $inc: { storageUsed: -size } },
      );
      res.status(500).json({ message: "Upload failed" });
    }
  }),
);

router.delete(
  "/trash",
  wrap(async (req, res) => {
    const files = await File.find({
      owner: req.user.id,
      deletedAt: { $ne: null },
    });
    for (const file of files) await destroyFile(file);
    res.json({
      message: "Trash emptied",
      used: await usedBy(req.user.id),
    });
  }),
);

router.patch(
  "/:id",
  wrap(async (req, res) => {
    const { name, starred } = req.body || {};
    const update = {};

    if (name !== undefined) {
      const clean = typeof name === "string" ? name.trim() : "";
      if (!clean || clean.length > 200 || /[\/\\\x00-\x1f]/.test(clean))
        return res
          .status(400)
          .json({ message: "Name must be 1-200 characters and cannot contain / or \\" });
      update.name = clean;
    }
    if (typeof starred === "boolean") update.starred = starred;
    if (!Object.keys(update).length)
      return res.status(400).json({ message: "No changes were provided" });

    const file = await File.findOneAndUpdate(
      { _id: req.params.id, owner: req.user.id, deletedAt: null },
      update,
      { new: true },
    );
    if (!file) return notFound(res);
    res.json({ file });
  }),
);

router.delete(
  "/:id",
  wrap(async (req, res) => {
    const file = await findOwned(req);
    if (!file) return notFound(res);
    file.deletedAt = new Date();
    file.shareToken = undefined;
    file.shareExpiresAt = undefined;
    await file.save();
    res.json({ file });
  }),
);

router.post(
  "/:id/restore",
  wrap(async (req, res) => {
    const file = await findOwned(req, true);
    if (!file) return notFound(res);
    file.deletedAt = null;
    await file.save();
    res.json({ file });
  }),
);

router.delete(
  "/:id/permanent",
  wrap(async (req, res) => {
    const file = await findOwned(req, true);
    if (!file) return notFound(res);
    await destroyFile(file);
    res.json({ message: "File deleted", used: await usedBy(req.user.id) });
  }),
);

router.post(
  "/:id/share",
  wrap(async (req, res) => {
    const file = await findOwned(req);
    if (!file) return notFound(res);
    const days = Math.min(Math.max(Number(req.body?.days) || 7, 1), 30);
    file.shareToken = randomBytes(24).toString("hex");
    file.shareExpiresAt = new Date(Date.now() + days * 86400000);
    await file.save();
    res.json({ file });
  }),
);

router.delete(
  "/:id/share",
  wrap(async (req, res) => {
    const file = await findOwned(req);
    if (!file) return notFound(res);
    file.shareToken = undefined;
    file.shareExpiresAt = undefined;
    await file.save();
    res.json({ file });
  }),
);

router.get(
  "/:id/download",
  wrap(async (req, res) => {
    const file = await findOwned(req);
    if (!file) return notFound(res);
    await sendFile(res, file);
  }),
);

export default router;
