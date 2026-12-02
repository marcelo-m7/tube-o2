export interface PlaybackControls {
  getPlayerState(): number;
  playVideo(): void;
  pauseVideo(): void;
  getCurrentTime(): number;
  getDuration(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getVolume(): number;
  setVolume(volume: number): void;
  isMuted(): boolean;
  mute(): void;
  unMute(): void;
  getPlaybackRate?(): number;
  getAvailablePlaybackRates?(): number[];
  setPlaybackRate?(rate: number): void;
}

export function acceptsPlayerShortcut(event: KeyboardEvent, allowButton = false): boolean {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || (event.shiftKey && !['<', '>', '?'].includes(event.key))) return false;
  const target = event.target;
  if (target instanceof Element && target.closest(
    'input, textarea, select, a[href], summary, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="slider"], [role="combobox"], [role="menuitem"], [role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]'
  )) return false;
  if (!allowButton && target instanceof Element && target.closest('button, [role="button"]')) return false;
  return !document.querySelector('[aria-modal="true"], [role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');
}

export function runPlaybackShortcut(player: PlaybackControls, key: string, repeat = false): boolean {
  const lower = key.toLowerCase();
  if (lower === 'k' || lower === ' ') {
    if (!repeat) {
      if ([1, 3].includes(player.getPlayerState())) player.pauseVideo();
      else player.playVideo();
    }
    return true;
  }
  if (lower === 'm') {
    if (!repeat) {
      if (player.isMuted()) player.unMute();
      else player.mute();
    }
    return true;
  }
  if (lower === 'arrowup' || lower === 'arrowdown') {
    const delta = lower === 'arrowup' ? 5 : -5;
    player.setVolume(Math.min(100, Math.max(0, player.getVolume() + delta)));
    if (delta > 0 && player.isMuted()) player.unMute();
    return true;
  }
  if (lower === '<' || lower === '>') {
    if (!player.getAvailablePlaybackRates || !player.getPlaybackRate || !player.setPlaybackRate) return false;
    const rates = [...player.getAvailablePlaybackRates()].filter(Number.isFinite).sort((a, b) => a - b);
    const current = player.getPlaybackRate();
    const next = lower === '>' ? rates.find(rate => rate > current) : [...rates].reverse().find(rate => rate < current);
    if (next !== undefined) player.setPlaybackRate(next);
    return rates.length > 0;
  }
  const offsets: Record<string, number> = { j: -10, l: 10, arrowleft: -5, arrowright: 5 };
  if (Object.prototype.hasOwnProperty.call(offsets, lower) || /^[0-9]$/.test(lower)) {
    const duration = player.getDuration();
    if (!Number.isFinite(duration) || duration <= 0) return false;
    const target = /^[0-9]$/.test(lower)
      ? duration * Number(lower) / 10
      : player.getCurrentTime() + offsets[lower];
    if (!Number.isFinite(target)) return false;
    player.seekTo(Math.min(duration, Math.max(0, target)), true);
    return true;
  }
  return false;
}
