import { Router } from "express";
import File from "../models/File.js";
import wrap from "../utils/asyncHandler.js";
import sendFile from "../utils/sendFile.js";

const router = Router();

router.get(
  "/:token",
  wrap(async (req, res) => {
    const file = await File.findOne({
      shareToken: req.params.token,
      shareExpiresAt: { $gt: new Date() },
      deletedAt: null,
    });
    if (!file)
      return res.status(404).send("This link is invalid or has expired");
    await sendFile(res, file);
  }),
);

export default router;
