import { describe, expect, it } from 'vitest';
import { extractSubmitVideoId, submitVideoSchema } from './submitVideoSchema';
describe('submission URL identity',()=>{
  it('accepts the reported short share link and canonical video formats',()=>{
    for (const url of ['https://youtu.be/fe7J3lW3B2Q?si=0euoLmr4N6mg3KR8e','https://m.youtube.com/watch?v=fe7J3lW3B2Q&feature=share','https://www.youtube.com/shorts/fe7J3lW3B2Q','https://www.youtube.com/live/fe7J3lW3B2Q']) {
      expect(extractSubmitVideoId(url)).toBe('fe7J3lW3B2Q');
      expect(submitVideoSchema.safeParse({youtubeUrl:url}).success).toBe(true);
    }
  });
  it('rejects lookalike hosts, invalid IDs and playlist-only URLs',()=>{
    for (const url of ['https://notyoutube.com/watch?v=fe7J3lW3B2Q','https://youtu.be/fe7J3lW3B2Qx','https://youtube.com/playlist?list=PL123','https://youtube.com@evil.example/watch?v=fe7J3lW3B2Q']) expect(extractSubmitVideoId(url)).toBeNull();
  });
});
