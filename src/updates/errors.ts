import { errorText } from "../errors";
import type { UpdateTexts } from "./texts";

// Le plugin updater de Tauri renvoie ses erreurs en anglais technique, sans code : on reconnaît la cause d'après
// les messages de `tauri-plugin-updater` (src/error.rs) et des bibliothèques qu'il utilise.
const SIGNATURE = /signature|minisign|signed for version|public key|trusted comment|invalid (symbol|padding|input length|last symbol|encoding)/i;
const NETWORK = /network|request|response body|release json|connect|timed? ?out|\bdns\b|\bstatus\b/i;
const FILE = /os error|permission denied|temp(orary)? dir|mount point|restore the previous app/i;

/** Cause d'un échec, dans la langue de l'interface. Une erreur inconnue garde son message technique, entre parenthèses. */
export function updateReason(error: unknown, t: UpdateTexts): string {
  const message = errorText(error);
  if (SIGNATURE.test(message)) return t.signature;
  if (NETWORK.test(message)) return t.network;
  if (FILE.test(message)) return t.file;
  return t.unexpected(message);
}
