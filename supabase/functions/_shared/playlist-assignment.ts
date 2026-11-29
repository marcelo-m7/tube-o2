export type SubjectSignal =
  | 'math'
  | 'design'
  | 'programming'
  | 'database'
  | 'culinary'
  | 'business'
  | 'language'
  | 'science'
  | 'humanities';

export type PlaylistAssignmentPlaylist = {
  id: string;
  name: string;
  description: string | null;
  language: string;
  is_public: boolean;
  is_ordered: boolean;
  course_code: string | null;
  unit_code: string | null;
};

export type PlaylistAssignmentAnalysis = {
  categorySlug?: string | null;
  title?: string | null;
  description?: string | null;
  semanticTags: string[];
  summaryDescription: string | null;
  shortSummary: string | null;
  language: string | null;
  suggestedPlaylistId?: string | null;
  suggestedPlaylistQuery?: string | null;
  classificationConfidence?: number | null;
};

export type PlaylistAssignmentTopCandidate = {
  playlistId: string;
  name: string;
  score: number;
  compatible: boolean;
  isAiSuggested: boolean;
};

export type PlaylistAssignmentResult = {
  algorithmVersion: string;
  assignedPlaylistId: string | null;
  score: number;
  reliability: 'high' | 'low';
  reason: string;
  topCandidates: PlaylistAssignmentTopCandidate[];
  rejectedPlaylistId: string | null;
  providerConfidence: number | null;
  decisionSource: 'deterministic' | 'openai' | 'none';
  signals: Record<SubjectSignal, number>;
};

export const PLAYLIST_ASSIGNMENT_ALGORITHM_VERSION = 'playlist-assignment-v8-domain-guards';
export const MIN_PLAYLIST_ASSIGNMENT_CONFIDENCE = 0.65;
export const MIN_PLAYLIST_ASSIGNMENT_SCORE = 7;
export const MIN_DETERMINISTIC_PLAYLIST_SCORE = 12;
const MIN_DATABASE_DETERMINISTIC_SCORE = 10;
const MIN_MATH_DETERMINISTIC_SCORE = 8;
const MIN_ART_HISTORY_DETERMINISTIC_SCORE = 16;
const MIN_ART_HISTORY_MARGIN = 5;

const subjectKeywords: Record<SubjectSignal, string[]> = {
  math: [
    'matematica',
    'matematico',
    'calculo',
    'analise',
    'integral',
    'integrais',
    'integracao',
    'derivada',
    'limite',
    'equacao',
    'equacoes',
    'logaritmo',
    'logaritmica',
    'logaritmicas',
    'trigonometria',
    'trigonometrica',
    'trigonometricas',
    'algebra',
    'matriz',
    'vetor',
    'linha',
    'coordenadas',
    'polares',
    'probabilidade',
    'estatistica',
  ],
  design: [
    'design',
    'comunicacao',
    'grafico',
    'grafica',
    'visual',
    'tipografia',
    'ilustracao',
    'multimedia',
    'interacao',
    'marketing',
    'caligrafia',
  ],
  programming: [
    'programacao',
    'programming',
    'javascript',
    'typescript',
    'python',
    'java',
    'react',
    'node',
    'codigo',
    'algoritmo',
    'software',
    'linux',
    'windows',
    'ciberseguranca',
    'seguranca',
  ],
  database: [
    'sql',
    'sql server',
    't-sql',
    'database',
    'banco',
    'banco de dados',
    'base de dados',
    'dados',
    'tabela',
    'tabelas',
    'consulta',
    'consultas',
    'query',
    'queries',
    'procedure',
    'procedures',
    'trigger',
    'triggers',
    'view',
    'views',
    'stored procedure',
    'sequencia',
    'sequence',
  ],
  culinary: [
    'receita',
    'receitas',
    'culinaria',
    'cozinha',
    'gastronomia',
    'sopa',
    'cebola',
    'ingredientes',
    'chef',
    'forno',
    'assado',
    'sobremesa',
    'molho',
    'massa',
  ],
  business: [
    'negocio',
    'business',
    'marketing',
    'empreendedorismo',
    'gestao',
    'vendas',
    'financeiro',
    'produto',
  ],
  language: [
    'ingles',
    'portugues',
    'espanhol',
    'frances',
    'lingua',
    'idioma',
    'grammar',
    'vocabulary',
  ],
  science: [
    'fisica',
    'quimica',
    'biologia',
    'ciencia',
    'laboratorio',
    'energia',
    'molecula',
  ],
  humanities: [
    'historia',
    'filosofia',
    'sociologia',
    'literatura',
    'cultura',
    'arte',
    'artes visuais',
    'pintura',
    'renascimento',
    'barroco',
    'maneirismo',
    'gotico',
    'gotica',
    'bizantina',
    'rupestre',
    'paleocrista',
    'romanica',
    'egipcia',
    'grega',
  ],
};

function normalizeText(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function tokenize(value: string | null | undefined): string[] {
  return normalizeText(value)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsKeyword(normalizedText: string, keyword: string): boolean {
  const normalizedKeyword = normalizeText(keyword);
  if (!normalizedKeyword) return false;

  if (normalizedKeyword.includes(' ')) {
    return normalizedText.includes(normalizedKeyword);
  }

  const boundaryPattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizedKeyword)}([^a-z0-9]|$)`);
  return boundaryPattern.test(normalizedText);
}

function tokenOverlapScore(left: string | null | undefined, right: string | null | undefined): number {
  const leftTokens = new Set(tokenize(left));
  if (leftTokens.size === 0) return 0;

  let score = 0;
  for (const token of tokenize(right)) {
    if (leftTokens.has(token)) {
      score += 1;
    }
  }

  return score;
}

function meaningfulSemanticTags(tags: string[]): string[] {
  // Fallback tags to filter out (low-signal or placeholder values)
  const placeholderTags = new Set(['ia', 'curadoria', 'youtube', 'und', 'general', 'featured', 'trending']);
  return tags
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0 && !placeholderTags.has(normalizeText(tag)));
}

function subjectSignalScore(text: string, subject: SubjectSignal): number {
  const normalized = normalizeText(text);
  return subjectKeywords[subject].reduce(
    (score, keyword) => score + (containsKeyword(normalized, keyword) ? 1 : 0),
    0,
  );
}

function getSubjectSignals(sourceText: string): Record<SubjectSignal, number> {
  return {
    math: subjectSignalScore(sourceText, 'math'),
    design: subjectSignalScore(sourceText, 'design'),
    programming: subjectSignalScore(sourceText, 'programming'),
    database: subjectSignalScore(sourceText, 'database'),
    culinary: subjectSignalScore(sourceText, 'culinary'),
    business: subjectSignalScore(sourceText, 'business'),
    language: subjectSignalScore(sourceText, 'language'),
    science: subjectSignalScore(sourceText, 'science'),
    humanities: subjectSignalScore(sourceText, 'humanities'),
  };
}

function playlistText(playlist: PlaylistAssignmentPlaylist): string {
  return [
    playlist.name,
    playlist.description ?? '',
    playlist.course_code ?? '',
    playlist.unit_code ?? '',
  ].join(' ');
}

function analysisText(analysis: PlaylistAssignmentAnalysis): string {
  return [
    analysis.title ?? '',
    analysis.description ?? '',
    analysis.suggestedPlaylistQuery ?? '',
    meaningfulSemanticTags(analysis.semanticTags).join(' '),
    analysis.summaryDescription ?? '',
    analysis.shortSummary ?? '',
  ].join(' ');
}

function isGeneralEducationPlaylist(playlist: PlaylistAssignmentPlaylist): boolean {
  const text = normalizeText(`${playlist.name} ${playlist.description ?? ''}`);
  return !playlist.course_code && !playlist.unit_code && (
    text.includes('educacao') ||
    text.includes('education')
  );
}

function isDatabasePlaylist(playlist: PlaylistAssignmentPlaylist): boolean {
  const text = normalizeText(playlistText(playlist));
  return text.includes('base de dados') || text.includes('sql') || text.includes('database');
}

function isCalculusOnePlaylist(playlist: PlaylistAssignmentPlaylist): boolean {
  const text = normalizeText(playlistText(playlist));
  return text.includes('analise matematica i') || text.includes('calculo i') || text.includes('calculo 1');
}

function isArtHistoryPlaylist(playlist: PlaylistAssignmentPlaylist): boolean {
  const text = normalizeText(playlistText(playlist));
  return text.includes('historia da arte') || text.includes('artes visuais');
}

function isRecipePlaylist(playlist: PlaylistAssignmentPlaylist): boolean {
  const text = normalizeText(playlistText(playlist));
  return (
    text.includes('receita') ||
    text.includes('culinaria') ||
    text.includes('cozinha') ||
    text.includes('gastronomia')
  );
}

function hasArtHistorySignals(sourceText: string): boolean {
  const text = normalizeText(sourceText);
  const tokens = new Set(tokenize(sourceText));
  const artPhrases = [
    'historia da arte',
    'artes visuais',
    'historia da pintura',
    'teoria da arte',
  ];
  const artMovements = [
    'renascimento',
    'barroco',
    'maneirismo',
    'gotico',
    'gotica',
    'bizantina',
    'rupestre',
    'paleocrista',
    'romanica',
    'arte grega',
    'arte romana',
    'arte egipcia',
  ];

  const phraseMatches = artPhrases.some((keyword) => containsKeyword(text, keyword));
  const movementMatches = artMovements.filter((keyword) => containsKeyword(text, keyword)).length;
  const artTermMatches = ['arte', 'artes', 'pintura', 'escultura', 'arquitetura']
    .filter((keyword) => tokens.has(keyword)).length;

  return phraseMatches || movementMatches >= 2 || (movementMatches >= 1 && artTermMatches >= 1);
}

function hasCalculusOneSignals(sourceText: string): boolean {
  const text = normalizeText(sourceText);
  return (
    text.includes('calculo 1') ||
    text.includes('calculo i') ||
    text.includes('derivada') ||
    text.includes('derivadas') ||
    text.includes('equacao') ||
    text.includes('equacoes') ||
    text.includes('logaritm') ||
    text.includes('trigonometr') ||
    text.includes('limite') ||
    text.includes('limites') ||
    text.includes('funcoes') ||
    text.includes('funcao')
  );
}

function hasRecipeSignals(sourceText: string): boolean {
  const text = normalizeText(sourceText);
  const signals = [
    'receita',
    'receitas',
    'culinaria',
    'cozinha',
    'gastronomia',
    'sopa',
    'cebola',
    'ingrediente',
    'chef',
    'forno',
    'assado',
    'sobremesa',
    'molho',
  ];

  return signals.some((keyword) => containsKeyword(text, keyword));
}

function hasProbabilitySignals(sourceText: string): boolean {
  const text = normalizeText(sourceText);
  const signals = [
    'probabilidade',
    'combinatoria',
    'combinatorias',
    'permutacao',
    'arranjo',
    'binomial',
    'distribuicao',
    'bayes',
    'variavel aleatoria',
  ];

  return signals.some((keyword) => containsKeyword(text, keyword));
}

function isMathDominantContext(
  signals: Record<SubjectSignal, number>,
  sourceText: string,
): boolean {
  const hasMathAnchors = hasCalculusOneSignals(sourceText) || hasProbabilitySignals(sourceText) || signals.math >= 2;
  return hasMathAnchors && signals.math >= signals.humanities + 1;
}

function playlistSubjectScore(playlist: PlaylistAssignmentPlaylist, subject: SubjectSignal): number {
  return subjectSignalScore(playlistText(playlist), subject);
}

function hasStrongSubjectConflict(
  playlist: PlaylistAssignmentPlaylist,
  signals: Record<SubjectSignal, number>,
): boolean {
  const strongestSubject = (Object.entries(signals) as Array<[SubjectSignal, number]>)
    .sort((left, right) => right[1] - left[1])[0];

  if (!strongestSubject || strongestSubject[1] < 2) {
    return false;
  }

  return playlistSubjectScore(playlist, strongestSubject[0]) === 0;
}

function scorePlaylist(params: {
  playlist: PlaylistAssignmentPlaylist;
  analysis: PlaylistAssignmentAnalysis;
  sourceText: string;
  signals: Record<SubjectSignal, number>;
}): number {
  const { playlist, analysis, sourceText, signals } = params;
  const text = playlistText(playlist);
  const mathDominant = isMathDominantContext(signals, sourceText);
  let score = 0;

  score += Math.min(7, tokenOverlapScore(sourceText, text));
  score += Math.min(5, tokenOverlapScore(meaningfulSemanticTags(analysis.semanticTags).join(' '), text));
  score += Math.min(6, tokenOverlapScore(analysis.suggestedPlaylistQuery, text));

  for (const subject of Object.keys(signals) as SubjectSignal[]) {
    if (signals[subject] > 0) {
      score += Math.min(12, signals[subject] * playlistSubjectScore(playlist, subject) * 2);
    }
  }

  if (signals.database >= 2) {
    if (isDatabasePlaylist(playlist)) {
      score += 8;
    } else if (normalizeText(playlistText(playlist)).includes('algoritmos')) {
      score -= 4;
    }
  }

  if (hasRecipeSignals(sourceText)) {
    if (isRecipePlaylist(playlist)) {
      score += 10;
    } else if (playlistSubjectScore(playlist, 'programming') > 0 || isDatabasePlaylist(playlist)) {
      score -= 5;
    }
  }

  if (hasArtHistorySignals(sourceText) && !mathDominant) {
    if (isArtHistoryPlaylist(playlist)) {
      score += 10;
    } else if (playlistSubjectScore(playlist, 'programming') > 0 || isDatabasePlaylist(playlist)) {
      score -= 4;
    }
  }

  if (mathDominant && isArtHistoryPlaylist(playlist)) {
    score -= 12;
  }

  if (analysis.suggestedPlaylistId === playlist.id) {
    score += 4;
  }

  if (normalizeText(playlist.language) === normalizeText(analysis.language)) {
    score += 1;
  }

  if (playlist.course_code || playlist.unit_code) {
    score += 1;
  }

  if (isGeneralEducationPlaylist(playlist)) {
    score -= 6;
  }

  return score;
}

function normalizeConfidence(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }

  return Math.min(1, Math.max(0, value));
}

function openAiAcceptedReason(playlistName: string): string {
  return `OpenAI suggested "${playlistName}" and deterministic adherence checks confirmed the match.`;
}

export function assignPlaylist(params: {
  playlists: PlaylistAssignmentPlaylist[];
  analysis: PlaylistAssignmentAnalysis;
  topCandidateLimit?: number;
}): PlaylistAssignmentResult {
  const { playlists, analysis, topCandidateLimit = 5 } = params;
  const sourceText = analysisText(analysis);
  const signals = getSubjectSignals(sourceText);
  const providerConfidence = normalizeConfidence(analysis.classificationConfidence);

  // Culture-first: a casual video is complete without a curricular assignment.
  if (['memes-iconicos','musica','cultura'].includes(analysis.categorySlug ?? '')) {
    return { algorithmVersion: PLAYLIST_ASSIGNMENT_ALGORITHM_VERSION, assignedPlaylistId: null, score: 0,
      reliability: 'low', reason: 'Collection selection is optional for cultural and entertainment videos.',
      topCandidates: [], rejectedPlaylistId: null, providerConfidence, decisionSource: 'none', signals };
  }

  const scoredCandidates = playlists
    .map((playlist) => {
      const score = scorePlaylist({
        playlist,
        analysis,
        sourceText,
        signals,
      });
      const compatible = score >= MIN_PLAYLIST_ASSIGNMENT_SCORE && !hasStrongSubjectConflict(playlist, signals);
      const isAiSuggested = playlist.id === analysis.suggestedPlaylistId;

      return {
        playlistId: playlist.id,
        name: playlist.name,
        score,
        compatible,
        isAiSuggested,
      };
    })
    .sort((left, right) => right.score - left.score);

  const topCandidates = scoredCandidates.slice(0, topCandidateLimit);
  const suggestedCandidate = analysis.suggestedPlaylistId
    ? scoredCandidates.find((candidate) => candidate.playlistId === analysis.suggestedPlaylistId) ?? null
    : null;

  let assignedPlaylistId: string | null = null;
  let score = 0;
  let rejectedPlaylistId: string | null = null;
  let reason = 'No playlist met the direct content adherence threshold.';
  let decisionSource: PlaylistAssignmentResult['decisionSource'] = 'none';

  if (suggestedCandidate) {
    if (providerConfidence !== null && providerConfidence < MIN_PLAYLIST_ASSIGNMENT_CONFIDENCE) {
      rejectedPlaylistId = suggestedCandidate.playlistId;
      reason = 'OpenAI playlist suggestion rejected because classification confidence is below threshold.';
    } else if (!suggestedCandidate.compatible) {
      rejectedPlaylistId = suggestedCandidate.playlistId;
      reason = 'OpenAI playlist suggestion rejected by deterministic adherence checks.';
    } else {
      assignedPlaylistId = suggestedCandidate.playlistId;
      score = suggestedCandidate.score;
      reason = openAiAcceptedReason(suggestedCandidate.name);
      decisionSource = 'openai';
    }
  }

  const best = scoredCandidates[0] ?? null;
  const runnerUp = scoredCandidates[1] ?? null;
  if (!assignedPlaylistId && !suggestedCandidate && best?.compatible) {
    const bestPlaylist = playlists.find((playlist) => playlist.id === best.playlistId) ?? null;
    const margin = best.score - (runnerUp?.score ?? 0);
    const mathDominant = isMathDominantContext(signals, sourceText);
    const strongDatabaseMatch =
      signals.database >= 2 &&
      !!bestPlaylist &&
      isDatabasePlaylist(bestPlaylist) &&
      best.score >= MIN_DATABASE_DETERMINISTIC_SCORE;
    const strongArtHistoryMatch =
      !mathDominant &&
      hasArtHistorySignals(sourceText) &&
      !!bestPlaylist &&
      isArtHistoryPlaylist(bestPlaylist) &&
      best.score >= MIN_ART_HISTORY_DETERMINISTIC_SCORE &&
      margin >= MIN_ART_HISTORY_MARGIN;
    const calculusOneCandidate = scoredCandidates.find((candidate) => {
      const playlist = playlists.find((item) => item.id === candidate.playlistId);
      return !!playlist && isCalculusOnePlaylist(playlist);
    }) ?? null;
    const strongCalculusOneMatch =
      mathDominant &&
      hasCalculusOneSignals(sourceText) &&
      !!calculusOneCandidate &&
      calculusOneCandidate.score >= MIN_MATH_DETERMINISTIC_SCORE;
    const mathCandidate = scoredCandidates.find((candidate) => {
      const playlist = playlists.find((item) => item.id === candidate.playlistId);
      return !!playlist && playlistSubjectScore(playlist, 'math') > 0 && !isArtHistoryPlaylist(playlist);
    }) ?? null;
    const strongMathMatch =
      mathDominant &&
      !!mathCandidate &&
      mathCandidate.score >= MIN_MATH_DETERMINISTIC_SCORE;
    const recipeCandidate = scoredCandidates.find((candidate) => {
      const playlist = playlists.find((item) => item.id === candidate.playlistId);
      return !!playlist && isRecipePlaylist(playlist);
    }) ?? null;
    const strongRecipeMatch =
      signals.culinary >= 1 &&
      hasRecipeSignals(sourceText) &&
      !!recipeCandidate &&
      recipeCandidate.score >= 6;

    if (strongRecipeMatch) {
      assignedPlaylistId = recipeCandidate.playlistId;
      score = recipeCandidate.score;
      reason = 'Deterministic scoring selected recipe playlist for culinary signals.';
      decisionSource = 'deterministic';
    } else if (strongCalculusOneMatch) {
      assignedPlaylistId = calculusOneCandidate.playlistId;
      score = calculusOneCandidate.score;
      reason = 'Deterministic scoring selected Análise Matemática I for Cálculo 1 signals.';
      decisionSource = 'deterministic';
    } else if (strongMathMatch) {
      assignedPlaylistId = mathCandidate.playlistId;
      score = mathCandidate.score;
      reason = hasProbabilitySignals(sourceText)
        ? 'Deterministic scoring selected math playlist for probability/combinatorics signals.'
        : 'Deterministic scoring selected math playlist for dominant math signals.';
      decisionSource = 'deterministic';
    } else if (strongArtHistoryMatch) {
      assignedPlaylistId = best.playlistId;
      score = best.score;
      reason = 'Deterministic scoring selected História da Arte for art-history signals.';
      decisionSource = 'deterministic';
    } else if (strongDatabaseMatch || (best.score >= MIN_DETERMINISTIC_PLAYLIST_SCORE && margin >= 4 && !(mathDominant && !!bestPlaylist && isArtHistoryPlaylist(bestPlaylist)))) {
      assignedPlaylistId = best.playlistId;
      score = best.score;
      reason = strongDatabaseMatch
        ? 'Deterministic scoring selected a strong database playlist match.'
        : 'Deterministic scoring selected a strong curricular playlist match.';
      decisionSource = 'deterministic';
    }
  }

  return {
    algorithmVersion: PLAYLIST_ASSIGNMENT_ALGORITHM_VERSION,
    assignedPlaylistId,
    score,
    reliability: assignedPlaylistId ? 'high' : 'low',
    reason,
    topCandidates,
    rejectedPlaylistId,
    providerConfidence,
    decisionSource,
    signals,
  };
}
