// Úlohu na pozadí je nutné zaregistrovat dřív, než se načte cokoli dalšího.
// Při spuštění na pozadí se _layout.tsx nevyhodnotí.

import "./src/background/checkTask";
import "expo-router/entry"; // vždy poslední