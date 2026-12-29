import { afterEach, describe, expect, it, vi } from 'vitest';
import { analyze } from './ai.js';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('meeting report generation', () => {
  it('sends transcript and chat records to Anthropic and returns the report', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    const report = {
      summary: 'The team agreed to the launch date.',
      keyPoints: ['Release notes are needed.'],
      decisions: ['Launch Friday.'],
      unresolved: [],
      tasks: [{ title: 'Write release notes', assignee: 'sam@example.com', due: '2026-12-30' }]
    };
    const fetch = vi.fn(async (_url, options) => {
      expect(options.headers['x-api-key']).toBe('test-key');
      const request = JSON.parse(options.body);
      const input = JSON.parse(request.messages[0].content);
      expect(input.communications.map(c => c.source)).toEqual(['transcript', 'chat']);
      return new Response(JSON.stringify({
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: JSON.stringify(report) }]
      }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetch);

    await expect(analyze({
      title: 'Launch planning',
      date: '2026-12-28',
      people: [{ email: 'sam@example.com', name: 'Sam' }],
      communications: [
        { source: 'transcript', speaker: 'Sam', timestamp: '2026-12-28T10:00:00Z', text: 'Launch Friday.' },
        { source: 'chat', speaker: 'Alex', timestamp: '2026-12-28T10:01:00Z', text: 'I can write release notes.' }
      ]
    })).resolves.toEqual(report);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('reports an Anthropic request failure instead of returning empty notes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Unavailable', { status: 503 })));
    await expect(analyze({
      title: 'Planning',
      date: '2026-12-28',
      people: [],
      communications: [{ source: 'chat', speaker: 'Sam', timestamp: '', text: 'Hello' }]
    })).rejects.toThrow('AI analysis failed (503)');
  });
});
