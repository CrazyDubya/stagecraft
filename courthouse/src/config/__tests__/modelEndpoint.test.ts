import { describe, expect, it } from 'vitest';
import { resolveModelUrl } from '../modelEndpoint';

describe('model endpoint', () => {
  it('defaults to local Ollama and expands a same-origin path', () => {
    expect(resolveModelUrl(undefined, 'https://host:8450')).toBe('http://localhost:11434');
    expect(resolveModelUrl('/ollama', 'https://host:8450')).toBe('https://host:8450/ollama');
  });
});
