import mongoose from "mongoose";

const homepageSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: "home",
    },

    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CreatorProfile",
      required: true,
    },

    title: {
      type: String,
      required: true,
      maxlength: 120,
    },

    description: {
      type: String,
      default: "",
      maxlength: 500,
    },

    image: {
      type: Buffer,
      select: false,
    },

    imageUpdatedAt: Date,
  },
  {
    timestamps: true,
  },
);

export const Homepage = mongoose.models.Homepage || mongoose.model("Homepage", homepageSchema);
