'use client';

import { useCallback, useEffect, useState } from 'react';

export type MapDisplayMode = 'liberty' | '3d';

const STORAGE_KEY = 'ambotaka-map-display-mode';
const CHANGE_EVENT = 'ambotaka-map-display-mode-change';

export function useMapDisplayMode() {
  const [mode, setMode] = useState<MapDisplayMode>('liberty');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = () => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        setMode(saved === '3d' ? '3d' : 'liberty');
        setError(null);
      } catch (cause) {
        setError(cause instanceof Error
          ? `La préférence de carte n’a pas pu être lue : ${cause.message}`
          : 'La préférence de carte n’a pas pu être lue.');
      }
    };
    const onChange = (event: Event) => {
      const selected = (event as CustomEvent<MapDisplayMode>).detail;
      if (selected === 'liberty' || selected === '3d') setMode(selected);
    };
    load();
    window.addEventListener('storage', load);
    window.addEventListener(CHANGE_EVENT, onChange);
    return () => {
      window.removeEventListener('storage', load);
      window.removeEventListener(CHANGE_EVENT, onChange);
    };
  }, []);

  const save = useCallback((selected: MapDisplayMode) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, selected);
      setMode(selected);
      setError(null);
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: selected }));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Erreur de stockage inconnue.';
      setError(`La préférence de carte n’a pas pu être enregistrée : ${message}`);
      throw cause;
    }
  }, []);

  return { mode, error, setMode: save };
}
