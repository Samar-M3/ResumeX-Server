import mongoose, { Schema } from "mongoose";

const resumeAnalysisSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    fileName: {
      type: String,
      default: "Pasted Resume",
    },
    targetRole: {
      type: String,
      default: "General",
    },
    atsScore: {
      type: Number,
      required: true,
    },
    breakdown: {
      keywords: { type: Number, required: true },
      formatting: { type: Number, required: true },
      impact: { type: Number, required: true },
      completeness: { type: Number, required: true },
    },
    matchedKeywords: [{ type: String }],
    missingKeywords: [{ type: String }],
    strengths: [{ type: String }],
    recommendations: [{ type: String }],
    rewrites: [
      {
        original: { type: String },
        improved: { type: String },
      },
    ],
    summary: { type: String },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("ResumeAnalysis", resumeAnalysisSchema);
