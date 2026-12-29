// The platform crypto module is native; tests run it on the Node implementation.
jest.mock('expo-crypto', () => {
  const nodeCrypto = jest.requireActual<typeof import('crypto')>('crypto');
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    CryptoEncoding: { BASE64: 'base64', HEX: 'hex' },
    digestStringAsync: async (_algorithm: string, data: string, options?: { encoding?: string }) =>
      nodeCrypto
        .createHash('sha256')
        .update(data)
        .digest(options?.encoding === 'base64' ? 'base64' : 'hex'),
    digest: async (_algorithm: string, data: ArrayBuffer | ArrayBufferView) => {
      const bytes =
        data instanceof ArrayBuffer
          ? new Uint8Array(data)
          : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      const hash = nodeCrypto.createHash('sha256').update(bytes).digest();
      const buffer = new ArrayBuffer(hash.byteLength);
      new Uint8Array(buffer).set(hash);
      return buffer;
    },
    getRandomBytesAsync: async (n: number) => new Uint8Array(nodeCrypto.randomBytes(n)),
    randomUUID: () => nodeCrypto.randomUUID(),
  };
});

// Device storage doubles: in-memory, reset between tests.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-secure-store', () => {
  const items = new Map<string, string>();
  return {
    __items: items,
    getItemAsync: async (key: string) => items.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => {
      items.set(key, value);
    },
    deleteItemAsync: async (key: string) => {
      items.delete(key);
    },
  };
});

// The build-time deployment block (app.config.js) for a fictitious deployment.
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: {
      extra: {
        understory: {
          arboraUrl: 'https://door.example.org',
          oidcIssuer: 'https://id.example.org/realms/test',
          oidcClientId: 'arbora-native-mcp',
          oidcRedirectUri: 'http://127.0.0.1:19876/mcp/oauth/callback',
          oidcScopes: ['openid', 'profile', 'offline_access'],
        },
      },
    },
  },
}));

// The app is in the foreground unless a test says otherwise.
beforeEach(() => {
  const { AppState } = jest.requireActual<typeof import('react-native')>('react-native');
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true, writable: true });
});

// React Native loads each component on first use. Loading the ones the app
// uses here keeps a cold transform cache out of every test's time budget.
{
  const native = jest.requireActual<typeof import('react-native')>('react-native');
  const used = [
    native.ActivityIndicator,
    native.Alert,
    native.FlatList,
    native.Platform,
    native.Pressable,
    native.ScrollView,
    native.StyleSheet,
    native.Text,
    native.TextInput,
    native.View,
  ];
  if (used.some((component) => component === undefined)) {
    throw new Error('a React Native component the app uses is missing');
  }
}
