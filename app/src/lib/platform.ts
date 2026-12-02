// Diferencias entre navegador y app Android (WebView): guardar ficheros y versión.
interface AndroidBridge {
  version(): string;
  saveText(name: string, mime: string, text: string): void;
}
const bridge = (): AndroidBridge | undefined => (window as unknown as { ProximaAndroid?: AndroidBridge }).ProximaAndroid;

export const isAndroidApp = () => !!bridge();

/** Descarga un fichero de texto. En la app Android lo guarda en Descargas/Proxima (los WebView no descargan blobs). */
export function saveText(name: string, mime: string, text: string) {
  const b = bridge();
  if (b) {
    b.saveText(name, mime, text);
    return;
  }
  const blob = new Blob([text], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
