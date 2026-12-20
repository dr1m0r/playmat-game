/** Keep the screen awake while playing (Screen Wake Lock API, failures ignored). */
interface WakeLockSentinelLike {
  release(): Promise<void>;
}

export function keepAwake(): () => void {
  let sentinel: WakeLockSentinelLike | null = null;
  let active = true;
  const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> } };

  const acquire = async () => {
    try {
      if (active && nav.wakeLock && document.visibilityState === 'visible') sentinel = await nav.wakeLock.request('screen');
    } catch {
      /* ignore */
    }
  };
  const onVisible = () => void acquire();
  document.addEventListener('visibilitychange', onVisible);
  void acquire();

  return () => {
    active = false;
    document.removeEventListener('visibilitychange', onVisible);
    void sentinel?.release().catch(() => undefined);
  };
}

export function toggleFullscreen(): void {
  try {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  } catch {
    /* ignore */
  }
}
