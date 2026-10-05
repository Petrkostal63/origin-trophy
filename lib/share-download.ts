/** Rasterise our same-origin, self-contained SVG; no remote images or fonts. */
export const SHARE_WIDTH = 3840;
export const SHARE_HEIGHT = 2016;
export async function shareCardPng(svg: Blob, size: {width:number;height:number} = {width:SHARE_WIDTH,height:SHARE_HEIGHT}): Promise<Blob> {
  const url = URL.createObjectURL(svg);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("share_image_unavailable"));
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = size.width; canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("share_canvas_unavailable");
    context.drawImage(image, 0, 0, size.width, size.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error("share_export_unavailable")), "image/png"));
  } finally { URL.revokeObjectURL(url); }
}
