import { fetchWithTimeout } from '../src/core/fetchWithTimeout';

describe('fetchWithTimeout', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('aborts a request when its timeout expires', async () => {
    jest.useFakeTimers();
    jest.spyOn(globalThis, 'fetch').mockImplementation((_url: RequestInfo | URL, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')), { once: true });
    }));

    const request = fetchWithTimeout('https://example.test', {}, 100);
    jest.advanceTimersByTime(100);

    await expect(request).rejects.toThrow('Aborted');
  });
});
