import sharp from "sharp";

import type { RgbaImage } from "@ovr/diff-analysis/image";

/** Runs a sharp pipeline and returns its result as RGBA pixels. */
export const rawRgba = async (pipeline: ReturnType<typeof sharp>): Promise<RgbaImage> => {
  const { data, info } = await pipeline.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};

/** A sharp pipeline that starts from RGBA pixels. */
export const rawPipeline = ({ data, width, height }: RgbaImage) =>
  sharp(data, { raw: { width, height, channels: 4 } });
