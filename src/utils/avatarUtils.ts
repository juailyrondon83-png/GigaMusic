/**
 * Safely crop & resize a user-selected image file into a compact square 256x256 Data URL.
 * Re-encoding through Canvas strips EXIF metadata and enforces safe image dimensions.
 */
export function processAvatarImageFile(file: File, targetSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      return reject(new Error('Selecciona una imagen válida (PNG, JPG o WebP).'));
    }
    if (file.size > 10 * 1024 * 1024) {
      return reject(new Error('La imagen debe pesar menos de 10 MB.'));
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('No se pudo procesar la imagen.'));
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Canvas no disponible.'));

          // Center-crop square
          const minSide = Math.min(img.naturalWidth, img.naturalHeight);
          const sx = (img.naturalWidth - minSide) / 2;
          const sy = (img.naturalHeight - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

          const webp = canvas.toDataURL('image/webp', 0.86);
          resolve(webp.startsWith('data:image/') ? webp : canvas.toDataURL('image/jpeg', 0.86));
        } catch {
          reject(new Error('Error al optimizar la foto de perfil.'));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
