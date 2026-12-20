import { expect, test } from 'bun:test';
import { sampleContent, sampleHeader } from './example.test-data';
import { defaultSettings } from './model';
import { generateContent, requestPlan } from './generate';

test('AI adapter retries invalid JSON and only sends lesson data to the configured endpoint', async () => {
  const requests: { system: string; input: string; authorization: string | null }[] = [];
  const server = Bun.serve({
    hostname: '127.0.0.1', port: 0,
    async fetch(request) {
      const { messages } = await request.json() as { messages: { content: string }[] };
      requests.push({
        system: messages[0].content, input: messages[1].content,
        authorization: request.headers.get('authorization'),
      });
      const content = requests.length === 1 ? 'invalid' : JSON.stringify(sampleContent);
      return Response.json({ choices: [{ message: { content } }] });
    },
  });
  const config = {
    DAILY_PLAN_AI_URL: server.url.href, DAILY_PLAN_AI_MODEL: 'test-model', DAILY_PLAN_AI_KEY: 'test-only',
  };
  const before = Object.keys(config).map(key => [key, process.env[key]] as const);
  try {
    Object.assign(process.env, config);
    expect(await generateContent(requestPlan, sampleHeader, { ...defaultSettings, logo: 'PRIVATE_LOGO' }))
      .toEqual(sampleContent);
    expect(requests).toHaveLength(2);
    expect(requests[0].authorization).toBe('Bearer test-only');
    expect(JSON.parse(requests[0].input)).toEqual(sampleHeader);
    expect(requests[0].system).toContain('60 menit');
    expect(requests[0].system).not.toContain('PRIVATE_LOGO');
    expect(requests[1].system).toContain('Perbaiki');
  } finally {
    server.stop(true);
    for (const [key, value] of before) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
