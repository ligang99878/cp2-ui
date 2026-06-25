import Taro from '@tarojs/taro';
import type { PersistStorage, StorageValue } from 'zustand/middleware';

/**
 * Zustand persist middleware storage adapter for Taro environment.
 * Replaces browser localStorage with Taro's synchronous storage API.
 *
 * Zustand persist expects a PersistStorage interface:
 * - getItem(name) → StorageValue<State> | null
 * - setItem(name, value: StorageValue<State>) → void
 * - removeItem(name) → void
 */
export function createTaroStorageAdapter<State>(): PersistStorage<State> {
  return {
    getItem: (name: string): StorageValue<State> | null => {
      const value = Taro.getStorageSync(name);
      return value || null;
    },
    setItem: (name: string, value: StorageValue<State>): void => {
      Taro.setStorageSync(name, value);
    },
    removeItem: (name: string): void => {
      Taro.removeStorageSync(name);
    },
  };
}
