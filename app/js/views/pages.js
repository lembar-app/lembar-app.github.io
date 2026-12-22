// Kutipan and Pengaturan before their own step is built: they say what will be here.
import { h } from '../dom.js';
import { APP_VERSION } from '../../version.js';
import { googlePanel } from './sources.js';
import { edge } from './parts.js';

const page = (title, heading, text, action) => () => ({
  title,
  body: h('div', { class: 'empty' }, edge(0, { tall: true }), h('h2', null, heading), h('p', null, text), action?.()),
});

export const quotesView = page('Kutipan', 'Belum ada kutipan', 'Menyimpan kutipan dibuat di Langkah 07.');

export const settingsView = () => ({
  title: 'Pengaturan',
  back: true,
  body: h('div', { class: 'pad stack stack-l' }, googlePanel(), h('p', null, 'Backup dan pengaturan lain dibuat di Langkah 08.'), h('p', { class: 'mute' }, `Lembar ${APP_VERSION}`)),
});
