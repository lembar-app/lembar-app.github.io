// Pengaturan before its own step is built: it says what will be here.
import { h } from '../dom.js';
import { APP_VERSION } from '../../version.js';
import { googlePanel } from './sources.js';

export const settingsView = () => ({
  title: 'Pengaturan',
  back: true,
  body: h('div', { class: 'pad stack stack-l' }, googlePanel(), h('p', null, 'Backup dan pengaturan lain dibuat di Langkah 08.'), h('p', { class: 'mute' }, `Lembar ${APP_VERSION}`)),
});
