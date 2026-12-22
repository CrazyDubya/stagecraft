import { describe, expect, it, vi } from 'vitest';
import { BackendLLMService } from '../BackendLLMService';
import { getWebSocketClient } from '../WebSocketClient';

vi.mock('../WebSocketClient', () => ({ getWebSocketClient: vi.fn() }));

describe('frontend backend LLM adapter (no network)', () => {
  it('uses the expected request and response shapes when the server adapter is connected', async () => {
    const connection = {
      connect: vi.fn(async () => {}),
      isConnected: vi.fn(() => true),
      sendLLMRequest: vi.fn(async () => ({
        id: 'mock-response', content: 'Recorded testimony',
        metadata: { provider: 'openai', model: 'mock-model', tokens: 12 },
      })),
    };
    vi.mocked(getWebSocketClient).mockReturnValue(connection as unknown as ReturnType<typeof getWebSocketClient>);
    const service = new BackendLLMService({ useBackend: true, fallbackToLocal: false });
    await service.initialize();
    const response = await service.generateResponse([
      { role: 'system', content: 'Follow the court rules' },
      { role: 'user', content: 'State the testimony' },
    ], 'openai', { useCache: false, model: 'requested-model' });
    expect(connection.connect).toHaveBeenCalledOnce();
    expect(connection.sendLLMRequest).toHaveBeenCalledWith(expect.objectContaining({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      system: 'Follow the court rules', prompt: 'User: State the testimony',
      provider: 'openai', model: 'requested-model',
    }));
    expect(response).toMatchObject({
      content: 'Recorded testimony', provider: 'openai', model: 'mock-model',
      usage: { totalTokens: 12 },
    });
  });
});
