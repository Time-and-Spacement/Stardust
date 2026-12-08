// Portable policy for syncing music metadata without uploading ordinary song audio.
export function getMusicSyncDecision(item = {}, hasBlob = false, previousEntry = null) {
  const source = typeof item.source === 'string' ? item.source : '';
  const isFocusRecording = source === 'focus-loop';
  const legacyPath = typeof previousEntry?.path === 'string' && previousEntry.path
    ? previousEntry.path
    : null;

  return {
    uploadBlob: Boolean(hasBlob && isFocusRecording),
    includeMetadata: true,
    // Preserve old cloud objects for compatibility, but never create new ordinary-song uploads.
    legacyPath,
  };
}

// The visible song playlist excludes Focus-loop recordings, which must survive playlist cleanup.
export function getMusicPlaylistClearIds(items = []) {
  return items
    .filter(item => item && item.id != null && item.source !== 'focus-loop')
    .map(item => item.id);
}

// Cloud tombstones make playlist deletions survive merges and stale-device restores.
export function mergeDeletedMusicIds(...groups) {
  return [...new Set(groups.flat().filter(id => id != null && String(id) !== '').map(String))];
}

export function filterDeletedMusicEntries(items = [], deletedIds = []) {
  const deleted = new Set(mergeDeletedMusicIds(deletedIds));
  return items.filter(item => item && (item.kind !== 'music' || !deleted.has(String(item.id))));
}


// Per-track deletion state lets an explicit re-import override legacy cloud tombstones.
// The newest state wins across devices; ties prefer deletion to avoid accidental resurrection.
function mergeMusicDeletionStates(...groups){
 const out={};
 for(const group of groups){
  if(!group||typeof group!=='object'||Array.isArray(group))continue;
  for(const [id,value] of Object.entries(group)){
   if(!value||typeof value!=='object')continue;
   const next={deleted:Boolean(value.deleted),updatedAt:Number(value.updatedAt)||0};
   const previous=out[id];
   if(!previous||next.updatedAt>previous.updatedAt||(next.updatedAt===previous.updatedAt&&next.deleted&&!previous.deleted))out[id]=next;
  }
 }
 return out;
}
function effectiveDeletedMusicIds(legacyIds=[],state={}){
 const deleted=new Set((legacyIds||[]).filter(id=>id!=null&&String(id)!=='').map(String));
 for(const [id,value] of Object.entries(state||{})){
  if(!value||typeof value!=='object'||!(Number(value.updatedAt)>0))continue;
  if(value.deleted)deleted.add(String(id));else deleted.delete(String(id));
 }
 return [...deleted];
}
function setMusicDeletionState(ids,deleted){
 const state={...(snapshot.musicDeletionState||{})};
 for(const rawId of ids||[]){
  if(rawId==null||String(rawId)==='')continue;
  const id=String(rawId),previous=state[id];
  state[id]={deleted:Boolean(deleted),updatedAt:Math.max(Date.now(),(Number(previous?.updatedAt)||0)+1)};
 }
 snapshot.musicDeletionState=state;
 const selected=new Set((ids||[]).filter(id=>id!=null).map(String));
 const legacy=(snapshot.deletedMusicIds||[]).filter(id=>!selected.has(String(id)));
 snapshot.deletedMusicIds=deleted?[...new Set([...legacy,...selected])]:legacy;
}
export function effectiveDeletedMusicIdsForTest(legacyIds = [], state = {}) {
  const deleted = new Set((legacyIds || []).filter(id => id != null && String(id) !== '').map(String));
  for (const [id, value] of Object.entries(state || {})) {
    if (!value || typeof value !== 'object' || !(Number(value.updatedAt) > 0)) continue;
    if (value.deleted) deleted.add(String(id)); else deleted.delete(String(id));
  }
  return [...deleted];
}
