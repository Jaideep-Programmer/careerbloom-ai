import { describe, expect, it } from 'vitest';
import { classifyGeminiError, isGeminiPreconditionError } from '../server/geminiClient.ts';

describe('Gemini provider failure classification', () => {
  it('distinguishes failed prerequisites from invalid response data', () => {
    expect(isGeminiPreconditionError(new Error('400 FAILED_PRECONDITION'))).toBe(true);
    expect(classifyGeminiError(new Error('400 FAILED_PRECONDITION'))).toBe('provider_precondition');
    expect(classifyGeminiError(new SyntaxError('Invalid JSON'))).toBe('upstream_or_response_validation');
  });
  it('classifies cooldowns and quota independently', () => {
    expect(classifyGeminiError(new Error('GEMINI_PRECONDITION_COOLDOWN'))).toBe('provider_precondition');
    expect(isGeminiPreconditionError(new Error('429 RESOURCE_EXHAUSTED'))).toBe(false);
    expect(classifyGeminiError(new Error('429 RESOURCE_EXHAUSTED'))).toBe('quota_or_rate_limit');
  });
  it('does not return raw upstream error details', () => {
    expect(classifyGeminiError(new Error('403 PERMISSION_DENIED private detail'))).toBe('authentication_or_permission');
  });
});
