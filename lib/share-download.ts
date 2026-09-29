/** Rasterise our same-origin, self-contained SVG; no remote images or fonts. */
export const SHARE_WIDTH = 3840;
export const SHARE_HEIGHT = 2016;
export async function shareCardPng(svg: Blob): Promise<Blob> {
  const url = URL.createObjectURL(svg);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("share_image_unavailable"));
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = SHARE_WIDTH; canvas.height = SHARE_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("share_canvas_unavailable");
    context.drawImage(image, 0, 0, SHARE_WIDTH, SHARE_HEIGHT);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error("share_export_unavailable")), "image/png"));
  } finally { URL.revokeObjectURL(url); }
}
