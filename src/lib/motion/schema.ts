import { z } from "zod";

export const motionCompositionSchema = z.object({
  scenes: z.array(z.object({
    durationFrames: z.number().int().min(45).max(900),
    background: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    headline: z.string().trim().min(1).max(100),
    body: z.string().trim().max(240),
    layout: z.enum(["center", "split", "product"]),
  }).strict()).min(1).max(8),
}).strict();

export type MotionComposition = z.infer<typeof motionCompositionSchema>;
