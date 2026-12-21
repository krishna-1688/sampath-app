// The app runs inside expo-router's SafeAreaProvider; in tests the library's own mock gives zero insets.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
