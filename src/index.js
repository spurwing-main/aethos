import { bootModules } from './boot.js';
import { modules } from './modules/index.js';

const project = window.aethos;
const boot = project?.boot;
if (boot?.project === 'aethos' && boot.domReady && !boot.started) {
  boot.started = true;
  project.modules = modules;
  boot.domReady.then(() => bootModules(modules)).finally(boot.ready);
}
