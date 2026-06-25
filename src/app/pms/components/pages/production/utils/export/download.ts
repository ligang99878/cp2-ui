import JSZip from 'jszip';

/** 触发浏览器下载 Blob */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

/** 下载文本文件，addBom=true 添加 UTF-8 BOM（CSV 兼容 Excel） */
export function downloadTextFile(
  content: string,
  filename: string,
  mimeType: string,
  addBom = false,
): void {
  const text = addBom ? '\uFEFF' + content : content;
  const blob = new Blob([text], { type: `${mimeType};charset=utf-8` });
  downloadBlob(blob, filename);
}

/** 将多个文件打包为 ZIP 下载 */
export async function downloadZip(
  files: Array<{ name: string; data: string | Blob }>,
  zipFilename: string,
): Promise<void> {
  const zip = new JSZip();
  for (const f of files) {
    if (typeof f.data === 'string') {
      zip.file(f.name, f.data);
    } else {
      zip.file(f.name, f.data);
    }
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(blob, zipFilename);
}
