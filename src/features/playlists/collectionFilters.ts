import type { Playlist } from '@/entities/playlist/playlist.types';

export const collectionThemes = ['humor','nostalgia','cinema','tvTube','music','culture','curiosity'] as const;
export type CollectionTheme = typeof collectionThemes[number];
type FilterKey = 'query'|'scope'|'course'|'semester'|'language'|'type'|'videos'|'theme';
export type CollectionFilterPatch = Partial<Record<FilterKey,string>>;
const allowed = <T extends string>(value: string | null, choices: readonly T[], fallback: T): T =>
  choices.includes(value as T) ? value as T : fallback;
const themeValue = (value: string | null) => allowed<CollectionTheme|''>(value, [...collectionThemes,''], '');
export function readCollectionFilters(params: URLSearchParams) {
  const rawType = allowed(params.get('type'), ['all','learningPath','collection'] as const, 'all');
  const theme = rawType === 'learningPath' ? '' : themeValue(params.get('theme'));
  const selectedPlaylistType = theme ? 'collection' : rawType;
  return {
    searchQuery: params.get('query') ?? '',
    filter: allowed(params.get('scope'), ['all','my','collaborating','following'] as const, 'all'),
    selectedPlaylistType,
    selectedCourseCode: selectedPlaylistType === 'collection' ? '' : params.get('course') ?? '',
    selectedSemester: selectedPlaylistType === 'collection' ? '' : params.get('semester') ?? '',
    selectedLanguage: params.get('language') ?? '',
    selectedVideoRange: allowed(params.get('videos'), ['all','empty','withVideos','1to9','10plus'] as const, 'all'),
    theme,
  };
}

export function writeCollectionFilters(params: URLSearchParams, patch: CollectionFilterPatch) {
  const next = new URLSearchParams(params);
  for (const [key,value] of Object.entries(patch)) {
    if (!value || (['type','scope','videos'].includes(key) && value==='all')) next.delete(key);
    else next.set(key,value);
  }
  if (next.get('type') === 'learningPath') next.delete('theme');
  if (themeValue(next.get('theme'))) next.set('type','collection');
  if (next.get('type') === 'collection') { next.delete('course'); next.delete('semester'); }
  return next;
}

export function clearCollectionFilters(params: URLSearchParams, keepCollection = false) {
  return writeCollectionFilters(params,{query:'',scope:'',course:'',semester:'',language:'',type:keepCollection?'collection':'',videos:'',theme:''});
}

export function collectionThemeRoute(theme: CollectionTheme) {
  return '/playlists?' + writeCollectionFilters(new URLSearchParams(),{theme,type:'collection'}).toString();
}

// Editorial discovery uses existing metadata, not inferred user interests or new database labels.
const vocabulary: Record<CollectionTheme,string[]> = {
  humor:['humor','humour','comedia','comedy','comedie','sitcom','memes','improviso','stand up','panico','vai que cola','quinta categoria','lady night','trolala'],
  nostalgia:['nostalgia','nostalgie','retro','classicos','classics','classiques','mtv','anos 90','anos 2000','anos 2010','orkut'],
  tvTube:['tv-tube'],
  cinema:['cinema','cine','film','filme','filmes','curta','curtas','curta metragem','short film','short films','documentario','documentary','documentaire'],
  music:['musica','music','musique','concert','concerto','musical','musicais','tiny desk','hip hop','rap','rock'],
  culture:['cultura','culture','cinema','arte','art','design','lgbt','lgbtqia','televisao','tv','literatura','pop culture'],
  curiosity:['curiosidade','curiosidades','curiosity','curiosities','curiosidad','curiosidades','curiosites','descobertas','discoveries','decouvertes','fatos','facts'],
};
function normalize(value:string) {
  return ' '+value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
}
export function matchesCollectionTheme(playlist: Pick<Playlist,'name'|'description'|'tags'|'is_ordered'|'course_code'|'unit_code'>,theme:CollectionTheme) {
  if (playlist.is_ordered || playlist.course_code || playlist.unit_code) return false;
  const text = normalize([playlist.name,playlist.description,...(playlist.tags??[])].filter(Boolean).join(' '));
  return vocabulary[theme].some(word=>text.includes(normalize(word)));
}
