import { bootstrap } from './bootstrap.tsx';
import { APP_VERSION, IS_SERVICE_WORKER_ENABLED } from './env.ts';

const root = document.querySelector<HTMLElement>('#app');
if (root !== null) {
  bootstrap(root, { version: APP_VERSION, isServiceWorkerEnabled: IS_SERVICE_WORKER_ENABLED });
}
