import AsyncStorage from '@react-native-async-storage/async-storage';
import { type KeyValueStore } from '@/data/db';

/** Device storage for the local database (AsyncStorage, works in Expo Go). */
export const deviceStore: KeyValueStore = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
};
