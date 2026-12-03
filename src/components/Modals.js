/** Modales « Comment jouer » et « Paramètres ». */
import { $, $$ } from './dom.js';
import { settings, saveSettings } from '../services/SettingsService.js';
import { sound } from '../game/audio/SoundSystem.js';

let lastFocus = null;

export function openModal(id) {
  lastFocus = document.activeElement;
  const m = $('#' + id);
  m.hidden = false;
  $('[data-close]', m)?.focus();
}

export function closeModal(m) {
  m.hidden = true;
  lastFocus?.focus?.();
}

export function anyModalOpen() {
  return $$('.modal').some((m) => !m.hidden);
}

export function initModals() {
  for (const m of $$('.modal')) {
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-close]')) closeModal(m);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = $$('.modal').find((m) => !m.hidden);
    if (open) {
      e.stopImmediatePropagation(); // empêche la reprise de la partie sur le même appui
      closeModal(open);
    }
  });
  initSettingsForm();
}

function initSettingsForm() {
  const form = $('#settings-form');
  form.sfxVolume.value = settings.sfxVolume;
  form.music.checked = settings.music;
  form.labels.checked = settings.labels;
  $(`input[name="difficulty"][value="${settings.difficulty}"]`, form).checked = true;
  $(`input[name="particles"][value="${settings.particles}"]`, form).checked = true;

  form.addEventListener('input', () => {
    saveSettings({
      sfxVolume: Number(form.sfxVolume.value),
      music: form.music.checked,
      labels: form.labels.checked,
      difficulty: form.difficulty.value,
      particles: form.particles.value,
    });
    applyAudioSettings();
  });
  form.addEventListener('change', () => sound.play('click'));
}

export function applyAudioSettings() {
  sound.setSfxVolume(settings.sfxVolume);
  sound.setMusicEnabled(settings.music);
  $('#btn-mute')?.classList.toggle('is-off', !settings.music);
  const form = $('#settings-form');
  if (form) form.music.checked = settings.music;
}
