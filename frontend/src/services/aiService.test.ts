import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askAcademicAssistant, generateQuizQuestionsForTopic } from './aiService';
import { ApiError } from './apiClient';

describe('aiService resilience', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('sends only the last 20 messages to /api/chat', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ reply: 'Answer' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const history = Array.from({ length: 30 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      text: `message-${i}`,
    }));

    const result = await askAcademicAssistant('final prompt', 'CS301', history);
    expect(result.text).toBe('Answer');

    const sentBody = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
    expect(sentBody.messages).toHaveLength(20);
    expect(sentBody.messages[sentBody.messages.length - 1]).toEqual({
      role: 'user',
      content: 'final prompt',
    });
  });

  it('generateQuizQuestionsForTopic throws ApiError on failure without fake questions', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: 'AI service is not configured.' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      generateQuizQuestionsForTopic('CS301', 'Raft', 3, 'Intermediate', null)
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('answers subject-access queries from live subjectContexts when backend fails', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Network error'));
    vi.stubGlobal('fetch', fetchMock);

    const promise = askAcademicAssistant(
      'What subjects do I have?',
      'All Subjects',
      [],
      'exam_ready',
      null,
      [{ name: 'Digital Electronics', code: '26ECH-101', credits: 4, syllabus_status: 'verified', units: [] }]
    );
    await vi.advanceTimersByTimeAsync(3000);
    const result = await promise;

    expect(result.text).toContain('Digital Electronics');
    expect(result.text).toContain('26ECH-101');
  });
});
