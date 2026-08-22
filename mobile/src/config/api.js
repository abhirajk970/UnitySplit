import { Platform } from 'react-native';

// API Base URL config:
// - Android Emulator requires 10.0.2.2 to access host machine localhost
// - iOS Simulator uses localhost
// - Change to your local Wi-Fi IP (e.g. http://192.168.1.50:5000) when testing on physical mobile device
export const DEFAULT_API_URL = Platform.OS === 'android'
  ? 'http://10.0.2.2:5000'
  : 'http://localhost:5000';

export const API_CONFIG = {
  baseURL: DEFAULT_API_URL,
  timeout: 15000,
};
