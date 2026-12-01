import { describe, expect, it } from 'vitest';
import { readCollectionFilters, writeCollectionFilters, clearCollectionFilters, collectionThemeRoute, matchesCollectionTheme } from './collectionFilters';
const collection = {name:'Comédia MTV',description:null,tags:['Humor','Nostalgia'],is_ordered:false,course_code:null,unit_code:null};
describe('collection discovery',()=>{
  it('matches accent-insensitive editorial themes without matching study paths',()=>{
    expect(matchesCollectionTheme(collection,'humor')).toBe(true);
    expect(matchesCollectionTheme(collection,'nostalgia')).toBe(true);
    expect(matchesCollectionTheme(collection,'music')).toBe(false);
    expect(matchesCollectionTheme({...collection,is_ordered:true},'humor')).toBe(false);
  });
  it('matches explicitly curated TV Tube collections without including study paths',()=>{
    const tv={...collection,name:'MasterChef Brasil',tags:['tv-tube']};
    expect(matchesCollectionTheme(tv,'tvTube')).toBe(true);
    expect(matchesCollectionTheme(collection,'tvTube')).toBe(false);
    expect(matchesCollectionTheme({...tv,course_code:'LESTI'},'tvTube')).toBe(false);
    expect(collectionThemeRoute('tvTube')).toBe('/playlists?theme=tvTube&type=collection');
  });
  it('reads shareable theme links and excludes conflicting academic filters',()=>{
    const filters=readCollectionFilters(new URLSearchParams('theme=cinema&course=LESTI&semester=1&query=curtas'));
    expect(filters).toMatchObject({theme:'cinema',selectedPlaylistType:'collection',selectedCourseCode:'',selectedSemester:'',searchQuery:'curtas'});
    expect(readCollectionFilters(new URLSearchParams('type=learningPath&theme=cinema')).theme).toBe('');
    expect(readCollectionFilters(new URLSearchParams('scope=wrong&theme=unknown')).filter).toBe('all');
  });
  it('preserves unrelated params and clears incompatible filters atomically',()=>{
    const params=writeCollectionFilters(new URLSearchParams('course=LESTI&semester=2&ref=home'),{theme:'humor'});
    expect(params.toString()).toBe('ref=home&theme=humor&type=collection');
    expect(clearCollectionFilters(params,true).toString()).toBe('ref=home&type=collection');
    expect(collectionThemeRoute('cinema')).toBe('/playlists?theme=cinema&type=collection');
  });
});
