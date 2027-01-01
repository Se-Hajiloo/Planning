const SIZE = 256;
const problem = (code) => Object.assign(new Error(code), { code });

// A chosen file -> a small square JPEG as a data: URL. Drawing it again also leaves out
// everything hidden in the file, for example where the photo was taken.
export async function readPicture(file) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw problem("pictureType");
  if (file.size > 15 * 1024 * 1024) throw problem("pictureSize");
  let image;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw problem("pictureType");
  }
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // JPEG has no transparency
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  image.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}
