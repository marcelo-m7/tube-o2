import {describe,expect,it} from 'vitest';
import {getCreatedAutomaticAssignment,prioritizeCollections} from './collectionSuggestions';
describe('optional collection curation',()=>{
  it('never offers removal of pre-existing or unproven assignments',()=>{
    expect(getCreatedAutomaticAssignment({assignedPlaylistId:'p',persisted:{id:'old',created:false}})).toBeUndefined();
    expect(getCreatedAutomaticAssignment({assignedPlaylistId:'p'})).toBeUndefined();
    expect(getCreatedAutomaticAssignment({assignedPlaylistId:'p',persisted:{id:'new',created:true}})).toEqual({id:'new',playlistId:'p'});
  });
  it('uses suggestions only from editable collections and keeps all other choices',()=>{
    expect(prioritizeCollections([{id:'m',name:'Memes'},{id:'s',name:'Study'}],['other','s']).map(p=>p.id)).toEqual(['s','m']);
  });
});