import { useEffect, useState } from 'react';
import { PAGES_MODE } from '../config';
export function PwaStatus() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const handler = () => setReady(true);
    window.addEventListener('pwa-offline-ready', handler);
    // При повторном открытии service worker уже управляет страницей.
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) setReady(true);
    return () => window.removeEventListener('pwa-offline-ready', handler);
  }, []);
  return PAGES_MODE ? <p className="pwa-state" role="status">{ready ? 'Готово к работе без сети' : 'Подготовка офлайн-режима…'}</p> : null;
}
