import { registerRootComponent } from 'expo';

import CrashGate from './src/CrashGate';

// O app de verdade (App.tsx) só é carregado depois que o CrashGate confirma que está tudo bem.
registerRootComponent(CrashGate);
