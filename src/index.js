import { bootModules } from './boot.js';
import { modules } from './modules/index.js';

const project = window.aethos;
const boot = project?.boot;
if (boot?.project === 'aethos' && boot.domReady && !boot.started) {
  boot.started = true;
  // Compatibility with the clone's older loader until its next pin. The local
  // bundle can remember an explicit Local choice before Tiquo redirects.
  if (boot.devMode && import.meta.url === boot.localUrl) {
    const choices = new URLSearchParams(location.search).getAll('env');
    if (choices.length === 1 && choices[0].trim() === 'local') {
      try {
        const key = `${boot.namespace}_environment`;
        if (sessionStorage.getItem(key) !== 'local') sessionStorage.setItem(key, 'local');
      } catch {
        // A blocked session store still allows this page to run.
      }
    }
  }
  project.modules = modules;
  boot.domReady.then(() => bootModules(modules)).finally(boot.ready);
}
