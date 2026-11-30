import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const source = fs.readFileSync(path.join(process.cwd(), 'supabase/functions/process-tube-analysis-job/index.ts'), 'utf8');
const config = fs.readFileSync(path.join(process.cwd(), 'supabase/config.toml'), 'utf8');

describe('Tube O2 analysis consumer safety contract', () => {
  it('requires verified identity and editorial authorization before claiming jobs', () => {
    expect(config).toContain('[functions.process-tube-analysis-job]\nverify_jwt = true');
    expect(source).toContain('admin.auth.getUser(token)');
    expect(source).toContain("['editor', 'admin'].includes(profile.role)");
    expect(source.indexOf('FORBIDDEN')).toBeLessThan(source.indexOf(".update({"));
    expect(source).toContain('checkEdgeRateLimit(admin');
  });

  it('restricts scope to eligible jobs and uses compare-and-set claims', () => {
    expect(source).toContain(".eq('provider', 'v2')");
    expect(source).toContain('CURRICULAR_JOB');
    expect(source).toContain('VIDEO_METADATA_UNAVAILABLE');
    expect(source).toContain(".eq('status', job.status).eq('updated_at', job.updated_at)");
    expect(source).toContain(".eq('metadata->>tubeAnalysisClaimId', claimId)");
    expect(source).toContain('MAX_ATTEMPTS = 3');
  });

  it('uses audiovisual analysis and records insufficient evidence without auto-publishing', () => {
    expect(source).toContain('client.analyzeYouTubeVideo');
    expect(source).toContain('result.confidence < 0.7');
    expect(source).toContain('isProvisionalSummary(summary)');
    expect(source).toContain("publicationStatus: 'not_published'");
    expect(source).not.toContain(".from('ai_enrichments')");
    expect(source).not.toContain(".from('videos').update");
  });
});
