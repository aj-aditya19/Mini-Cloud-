import mongoose from "mongoose";

const fileSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true },
    size: { type: Number, required: true },
    mimeType: { type: String, default: "application/octet-stream" },
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    resourceType: { type: String, default: "raw" },
    starred: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    shareToken: { type: String, index: { unique: true, sparse: true } },
    shareExpiresAt: { type: Date },
  },
  { timestamps: true },
);

export default mongoose.model("File", fileSchema);
