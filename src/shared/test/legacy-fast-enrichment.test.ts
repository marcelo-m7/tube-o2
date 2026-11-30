import { describe, expect, it } from 'vitest';
import {
  buildVideoSummary,
  deriveTags,
  isProvisionalSummary,
  normalizeEditorialTags,
  hasMeaningfulVideoTitle,
  normalizeLanguage,
  pickCategory,
  type LegacyFastCategory,
} from '../../../supabase/functions/_shared/legacy-fast-enrichment';

const categories: LegacyFastCategory[] = [
  { id: 'cat-cultura', name: 'Cultura', slug: 'cultura' },
  { id: 'cat-design', name: 'Design', slug: 'design' },
  { id: 'cat-educacao', name: 'Educacao', slug: 'educacao' },
  { id: 'cat-matematica', name: 'Matematica', slug: 'matematica' },
  { id: 'cat-musica', name: 'Musica', slug: 'musica' },
  { id: 'cat-receitas', name: 'Receitas', slug: 'receitas-tradicionais' },
  { id: 'cat-unclassified', name: 'Nao Classificados', slug: 'nao-classificados' },
  { id: 'cat-tech', name: 'Tecnologia', slug: 'tech' },
  { id: 'cat-tutorials', name: 'Tutoriais', slug: 'tutoriais-antigos' },
];

describe('legacy fast enrichment helpers', () => {
  it('does not invent a summary when YouTube oEmbed has no description', () => {
    expect(
      buildVideoSummary({
        title: 'SQL Tutorial - Full Database Course for Beginners',
        description: '',
        channelName: 'freeCodeCamp.org',
        youtubeId: 'HXV3zeQKqGY',
      }),
    ).toBe('');
  });

  it('recognizes known provisional summaries without rejecting real editorial descriptions', () => {
    expect(isProvisionalSummary('Um vídeo interessante sobre tecnologia e comunidade.')).toBe(true);
    expect(isProvisionalSummary('Video do canal YouTube sobre "abc", enviado para curadoria Tube O2.')).toBe(true);
    expect(isProvisionalSummary('Aula introdutória de SQL.')).toBe(false);
    expect(buildVideoSummary({ title: 'SQL', description: 'Aula introdutória de SQL.', channelName: 'SQL', youtubeId: 'abc' })).toBe('Aula introdutória de SQL.');
  });

  it('removes operational tags, preserves legitimate IA and deduplicates topics', () => {
    expect(normalizeEditorialTags(['monynha', 'fun', 'ia', 'curadoria', 'Python', ' python '])).toEqual(['Python']);
    expect(normalizeEditorialTags(['IA', 'React', 'react', 'YouTube', 'und'])).toEqual(['IA', 'React']);
    expect(normalizeEditorialTags(['monynha', 'curadoria'])).toEqual([]);
  });

  it('identifies unresolved video titles without blocking legitimate titles', () => {
    expect(hasMeaningfulVideoTitle('HXV3zeQKqGY', 'HXV3zeQKqGY')).toBe(false);
    expect(hasMeaningfulVideoTitle('Video do YouTube', 'HXV3zeQKqGY')).toBe(false);
    expect(hasMeaningfulVideoTitle('SQL Tutorial', 'HXV3zeQKqGY')).toBe(true);
  });

  it('preserves an explicit non-unclassified category', () => {
    const selected = pickCategory(categories, {
      currentCategoryId: 'cat-cultura',
      title: 'SQL database tutorial',
      description: null,
      channelName: 'freeCodeCamp.org',
      semanticTags: ['dados', 'educacao'],
    });

    expect(selected?.id).toBe('cat-cultura');
  });

  it('selects a category automatically when the video is uncategorized', () => {
    const language = normalizeLanguage('en');
    const semanticTags = deriveTags({
      title: 'SQL Tutorial - Full Database Course for Beginners',
      description: null,
      channelName: 'freeCodeCamp.org',
      language,
    });

    const selected = pickCategory(categories, {
      currentCategoryId: null,
      title: 'SQL Tutorial - Full Database Course for Beginners',
      description: null,
      channelName: 'freeCodeCamp.org',
      semanticTags,
    });

    expect(semanticTags).toEqual(expect.arrayContaining(['banco de dados', 'educação']));
    expect(selected?.id).toBe('cat-tech');
  });

  it('detects art history videos from movement and painting terms', () => {
    const semanticTags = deriveTags({
      title: 'A Pintura do Renascimento',
      description: null,
      channelName: 'Dani Porto',
      language: 'pt',
    });

    const selected = pickCategory(categories, {
      currentCategoryId: null,
      title: 'A Pintura do Renascimento',
      description: null,
      channelName: 'Dani Porto',
      semanticTags,
    });

    expect(semanticTags).toContain('história da arte');
    expect(selected?.id).toBe('cat-design');
  });

  it('keeps uncertain subjects unclassified instead of forcing education', () => {
    const selected = pickCategory(categories, {
      currentCategoryId: 'cat-unclassified',
      title: 'A quiet video without strong keyword signals',
      description: null,
      channelName: null,
      semanticTags: ['youtube', 'curadoria', 'pt'],
    });

    expect(selected?.id).toBe('cat-unclassified');
  });

  it('detects recipe signals and routes culinary videos to receitas category', () => {
    const semanticTags = deriveTags({
      title: 'A Verdadeira Sopa de Cebola Francesa',
      description: 'Segredos da Paola para um sabor intenso.',
      channelName: 'Cozinha da Paola',
      language: 'pt',
    });

    const selected = pickCategory(categories, {
      currentCategoryId: 'cat-educacao',
      title: 'A Verdadeira Sopa de Cebola Francesa',
      description: 'Segredos da Paola para um sabor intenso.',
      channelName: 'Cozinha da Paola',
      semanticTags,
    });

    expect(semanticTags).toContain('receitas');
    expect(selected?.id).toBe('cat-receitas');
  });

  it('detects music signals and routes music videos to musica category', () => {
    const semanticTags = deriveTags({
      title: 'Michael Jackson - Billie Jean (Official Video)',
      description: 'Official music video from the Thriller album.',
      channelName: 'michaeljacksonVEVO',
      language: 'en',
    });

    const selected = pickCategory(categories, {
      currentCategoryId: 'cat-educacao',
      title: 'Michael Jackson - Billie Jean (Official Video)',
      description: 'Official music video from the Thriller album.',
      channelName: 'michaeljacksonVEVO',
      semanticTags,
    });

    expect(semanticTags).toContain('música');
    expect(selected?.id).toBe('cat-musica');
  });

  it('does not classify general software videos with hyphenated titles as musica', () => {
    const semanticTags = deriveTags({
      title: 'React Hooks - Guia Completo para Iniciantes',
      description: 'Aprenda estado e efeitos no React de forma pratica.',
      channelName: 'Dev Aula',
      language: 'pt',
    });

    const selected = pickCategory(categories, {
      currentCategoryId: 'cat-educacao',
      title: 'React Hooks - Guia Completo para Iniciantes',
      description: 'Aprenda estado e efeitos no React de forma pratica.',
      channelName: 'Dev Aula',
      semanticTags,
    });

    expect(selected?.id).not.toBe('cat-musica');
    expect(selected?.id).toBe('cat-tech');
  });

  it('accepts musica semantic tag without accent and still routes to musica category', () => {
    const selected = pickCategory(categories, {
      currentCategoryId: 'cat-educacao',
      title: 'Jam Session ao vivo',
      description: 'Improviso musical com banda independente.',
      channelName: 'Canal de Musica',
      semanticTags: ['musica', 'live'],
    });

    expect(selected?.id).toBe('cat-musica');
  });

  it('routes Paola Carosella culinary classes to receitas category', () => {
    const semanticTags = deriveTags({
      title: 'Uma aula sobre Mandioca com Thiago Castanho!',
      description: 'Tecnicas de cozinha e preparo de ingredientes.',
      channelName: 'Paola Carosella',
      language: 'pt',
    });

    const selected = pickCategory(categories, {
      currentCategoryId: 'cat-educacao',
      title: 'Uma aula sobre Mandioca com Thiago Castanho!',
      description: 'Tecnicas de cozinha e preparo de ingredientes.',
      channelName: 'Paola Carosella',
      semanticTags,
    });

    expect(semanticTags).toContain('receitas');
    expect(selected?.id).toBe('cat-receitas');
  });

  it('routes strong software infrastructure content to tech category', () => {
    const semanticTags = deriveTags({
      title: 'Install Coolify on Linux • 2025',
      description: 'Deploy apps and configure cloud servers.',
      channelName: 'Airoflare',
      language: 'en',
    });

    const selected = pickCategory(categories, {
      currentCategoryId: 'cat-educacao',
      title: 'Install Coolify on Linux • 2025',
      description: 'Deploy apps and configure cloud servers.',
      channelName: 'Airoflare',
      semanticTags,
    });

    expect(selected?.id).toBe('cat-tech');
  });

  it('routes strong calculus content to matematica category', () => {
    const semanticTags = deriveTags({
      title: 'METODO DOS MULTIPLICADORES DE LAGRANGE - AULA 3',
      description: 'Problemas de calculo com restricoes.',
      channelName: 'Prof. Matematica',
      language: 'pt',
    });

    const selected = pickCategory(categories, {
      currentCategoryId: 'cat-educacao',
      title: 'METODO DOS MULTIPLICADORES DE LAGRANGE - AULA 3',
      description: 'Problemas de calculo com restricoes.',
      channelName: 'Prof. Matematica',
      semanticTags,
    });

    expect(selected?.id).toBe('cat-matematica');
  });
});
